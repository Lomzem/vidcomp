import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';

function makeClip(path: string) {
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=1280x720:rate=60:duration=6',
    '-f',
    'lavfi',
    '-i',
    'sine=duration=6',
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-crf',
    '5',
    '-c:a',
    'aac',
    path
  ]);
  expect(statSync(path).size).toBeGreaterThan(20_000_000);
}

function verifyClip(path: string) {
  expect(statSync(path).size).toBeLessThan(20_000_000);
  const streams = execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_name,duration:format=format_name',
      '-of',
      'csv=p=0',
      path
    ],
    { encoding: 'utf8' }
  );
  expect(streams).toContain('mp4');
  const durations = new Map(
    streams
      .trim()
      .split('\n')
      .map((line) => {
        const [codec, seconds] = line.split(',');
        return [codec, Number(seconds)];
      })
  );
  expect(durations.get('h264')).toBeCloseTo(6, 1);
  expect(durations.get('aac')).toBeCloseTo(6, 1);
}

async function selectClip(page: Page, input: string) {
  makeClip(input);
  const unexpected: string[] = [];
  const origin = new URL(page.url()).origin;
  page.context().on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol === 'blob:') return;
    if (
      url.origin !== origin ||
      request.method() !== 'GET' ||
      url.search ||
      request.postDataBuffer()
    ) {
      unexpected.push(`${request.method()} ${url.href}`);
    }
  });
  page.on('websocket', (socket) => unexpected.push(socket.url()));
  await page.locator('input[type=file]').setInputFiles(input);
  return unexpected;
}

async function download(page: Page) {
  const [output] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: /download/i }).click()
  ]);
  expect(output.suggestedFilename()).toMatch(/\.mp4$/i);
  return output.path();
}

test('compresses on selection and downloads a full-length MP4 locally', async ({ page }, info) => {
  await page.goto('./');
  const brand = await page.getByRole('heading', { level: 1 }).innerText();
  const action = await page.getByRole('button').innerText();
  await expect(page.getByRole('main')).toHaveText(`${brand} ${action}`, { useInnerText: true });

  const unexpected = await selectClip(page, info.outputPath('input.mp4'));
  verifyClip(await download(page));
  expect(unexpected).toEqual([]);
});

test('cancels, retries and switches to 10 MB during compression', async ({ page }, info) => {
  await page.goto('./');
  const unexpected = await selectClip(page, info.outputPath('input.mp4'));
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('link', { name: /download/i })).toHaveCount(0);
  await page.getByRole('button', { name: /compress/i }).click();
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', /^[1-9]/, {
    timeout: 30000
  });
  const smaller = page.getByRole('radio', { name: '10 MB' });
  await smaller.click();

  const output = await download(page);
  await expect(smaller).toBeChecked();
  expect(statSync(output).size).toBeLessThan(10_000_000);
  expect(unexpected).toEqual([]);
});
