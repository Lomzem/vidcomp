import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';
import { FFFSType, FFmpeg } from '@ffmpeg/ffmpeg';
import { Effect } from 'effect';
import type { Encoding } from './plan';
import { readProbe } from './probe';
import { fit, type Job } from './fit';

const input = '/source/clip';
const output = 'compressed.mp4';
const invalid = 'Unreadable video';
const failed = 'Compression failed';

function inspect(ffmpeg: FFmpeg, file: File) {
  return Effect.tryPromise({
    try: async () => {
      await ffmpeg.createDir('/source');
      await ffmpeg.mount(FFFSType.WORKERFS, { blobs: [{ name: 'clip', data: file }] }, '/source');
      await ffmpeg.ffprobe([
        '-v',
        'error',
        '-show_entries',
        'format=duration:stream=codec_type,codec_name,pix_fmt',
        '-of',
        'json',
        input,
        '-o',
        'probe.json'
      ]);
      return ffmpeg.readFile('probe.json', 'utf8');
    },
    catch: () => invalid
  });
}

function codecs(config: Encoding) {
  if (config.kind === 'copy') return ['-c', 'copy'];
  const { height, videoKbps, audioKbps, fps } = config;
  const width = (height * 16) / 9;
  const scale = `scale='min(iw,if(gte(iw,ih),${width},${height}))':'min(ih,if(gte(iw,ih),${height},${width}))':force_original_aspect_ratio=decrease:force_divisible_by=2`;
  const rate = `${videoKbps}k`;
  return [
    '-vf',
    scale,
    '-fpsmax',
    String(fps),
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-pix_fmt',
    'yuv420p',
    '-b:v',
    rate,
    '-maxrate',
    rate,
    '-bufsize',
    rate,
    ...(audioKbps ? ['-c:a', 'aac', '-b:a', `${audioKbps}k`, '-ac', '2'] : ['-an'])
  ];
}

function convert(ffmpeg: FFmpeg, config: Encoding) {
  return Effect.tryPromise({
    try: async () => {
      const code = await ffmpeg.exec([
        '-xerror',
        '-abort_on',
        'empty_output_stream',
        '-i',
        input,
        '-map',
        '0:V:0',
        '-map',
        '0:a:0?',
        '-map_metadata',
        '-1',
        ...codecs(config),
        '-movflags',
        '+faststart',
        output
      ]);
      const data = code === 0 ? await ffmpeg.readFile(output) : null;
      return data instanceof Uint8Array ? data.slice().buffer : null;
    },
    catch: () => failed
  });
}

export function fallback(job: Job) {
  return Effect.acquireUseRelease(
    Effect.sync(() => new FFmpeg()),
    (ffmpeg) =>
      Effect.gen(function* () {
        yield* Effect.tryPromise({
          try: () => ffmpeg.load({ coreURL, wasmURL }),
          catch: () => 'Compressor unavailable'
        });
        const metadata = yield* inspect(ffmpeg, job.file);
        ffmpeg.on('progress', ({ progress }) => job.progress(progress));
        return yield* fit(job, readProbe(metadata), (config) => convert(ffmpeg, config));
      }),
    (ffmpeg) => Effect.sync(() => ffmpeg.terminate())
  );
}
