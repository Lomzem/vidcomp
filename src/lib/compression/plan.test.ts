import { readProbe } from './probe';
import { expect, test } from 'vitest';
import { plan } from './plan';

function capture(duration: number, withAudio = true) {
  const streams = [{ codec_type: 'video', codec_name: 'h264', pix_fmt: 'yuv420p' }];
  return readProbe(
    JSON.stringify({
      format: { duration: String(duration) },
      streams: withAudio ? [...streams, { codec_type: 'audio', codec_name: 'aac' }] : streams
    })
  );
}

test.each([
  null,
  '{}',
  '{"streams":[{"codec_type":"audio"}],"format":{"duration":"5"}}',
  JSON.stringify({ format: { duration: '0' }, streams: [{ codec_type: 'video' }] }),
  JSON.stringify({ format: { duration: 'Infinity' }, streams: [{ codec_type: 'video' }] })
])('rejects unusable video metadata %s', (metadata) => {
  expect(plan(readProbe(metadata), 1, 20_000_000).kind).toBe('invalid');
});

test('preserves compatible streams only while the clip fits below the decimal limit', () => {
  expect(plan(capture(20), 19_999_999, 20_000_000).kind).toBe('copy');
  expect(plan(capture(20), 20_000_000, 20_000_000).kind).toBe('encode');
  expect(plan(capture(20), 19_999_999, 20_000_000, 20_000_002).kind).toBe('encode');
});

test.each([
  { limit: 20_000_000, seconds: 15, audio: true, fps: 60 },
  { limit: 10_000_000, seconds: 30, audio: false, fps: 30 },
  { limit: 20_000_000, seconds: 90, audio: true, fps: 30 }
])('budgets the entire $seconds second clip for $limit bytes', ({ limit, seconds, audio, fps }) => {
  const result = plan(capture(seconds, audio), 60_000_000, limit);
  expect.assert(result.kind === 'encode');
  expect(result.fps).toBe(fps);
  expect(result.audioKbps > 0).toBe(audio);
  const payload = ((result.videoKbps + result.audioKbps) * 1000 * seconds) / 8;
  expect(payload).toBeLessThan(limit);
  expect(payload).toBeGreaterThan(limit * 0.8);
});

test('reduces the bitrate enough to compensate for measured overshoot', () => {
  const result = plan(capture(20), 50_000_000, 10_000_000, 12_500_000);
  expect.assert(result.kind === 'encode');
  expect(((result.videoKbps + result.audioKbps) * 1000 * 20) / 8).toBeLessThan(8_000_000);
});

test('requests a shorter clip instead of an unusably low bitrate', () => {
  expect(plan(capture(900), 90_000_000, 10_000_000).kind).toBe('tooLong');
});

test('keeps a smaller incompatible source as the bitrate budget during conversion', () => {
  const source =
    '{"streams":[{"codec_type":"video","codec_name":"vp9"}],"format":{"duration":"20"}}';
  const result = plan(readProbe(source), 5_000_000, 20_000_000);
  expect.assert(result.kind === 'encode');
  expect((result.videoKbps * 1000 * 20) / 8).toBeLessThan(5_000_000);
});
