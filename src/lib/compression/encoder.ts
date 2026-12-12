import { Cause, Effect, Exit, Option } from 'effect';
import {
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  MATROSKA,
  MP4,
  Mp4OutputFormat,
  Output,
  Quality,
  QTFF,
  WEBM,
  type InputVideoTrack
} from 'mediabunny';
import { fit, tooLong, type Job } from './fit';
import type { Encoding } from './plan';

async function videoOptions(video: InputVideoTrack, config: Encoding) {
  if (config.kind === 'copy') return {};
  const width = await video.getDisplayWidth();
  const height = await video.getDisplayHeight();
  const scale = Math.min(
    1,
    config.height / Math.min(width, height),
    (config.height * 16) / 9 / Math.max(width, height)
  );
  const metrics = await video.computeFrameRateMetrics();
  return {
    codec: 'avc' as const,
    quality: new Quality({ bitrate: config.videoKbps * 1000, bitrateMode: 'constant' }),
    frameRate: Math.min(metrics.bestGuessFrameRate, config.fps),
    width: 2 * Math.floor((width * scale) / 2),
    height: 2 * Math.floor((height * scale) / 2),
    fit: 'contain' as const
  };
}

function convert(input: Input, config: Encoding, progress: Job['progress']) {
  return Effect.tryPromise({
    try: async (signal) => {
      const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });
      const conversion = await Conversion.init({
        input,
        output,
        tracks: 'primary',
        showWarnings: false,
        video: (track) => videoOptions(track, config),
        audio: async (track) => {
          if (config.kind === 'copy' || (await track.getCodec()) === 'aac') return {};
          return { codec: 'aac', quality: new Quality(config.audioKbps * 1000) };
        }
      });
      if (!conversion.isValid || conversion.discardedTracks.length || signal.aborted) return null;
      signal.onabort = () => conversion.cancel();
      conversion.onProgress = progress;
      await conversion.execute();
      return output.target.buffer;
    },
    catch: () => 'Compression failed'
  });
}

function native(job: Job) {
  return Effect.acquireUseRelease(
    Effect.sync(
      () => new Input({ formats: [MP4, QTFF, WEBM, MATROSKA], source: new BlobSource(job.file) })
    ),
    (input) =>
      Effect.gen(function* () {
        const media = yield* Effect.tryPromise({
          try: async () => {
            const video = await input.getPrimaryVideoTrack();
            if (!video) return null;
            const audio = await input.getPrimaryAudioTrack();
            const codec = await video.getCodecParameterString();
            return {
              duration: await input.computeDuration(),
              audio: !!audio,
              compatible:
                /^avc[13]\.(42|4d|58|64)/i.test(codec ?? '') &&
                (!audio || (await audio.getCodec()) === 'aac'),
              mp4: (await input.getFormat()) === MP4
            };
          },
          catch: () => 'Unreadable video'
        });
        return yield* fit(job, media, (config) => convert(input, config, job.progress), media?.mp4);
      }),
    (input) => Effect.sync(() => input.dispose())
  );
}

export async function encode(
  file: File,
  limit: number,
  signal: AbortSignal,
  onProgress: Job['progress']
) {
  const job = {
    file,
    limit,
    progress: (value: number) => {
      if (Number.isFinite(value)) onProgress(Math.max(0, Math.min(value, 0.99)));
    }
  };
  const program = native(job).pipe(
    Effect.matchEffect({
      onSuccess: Effect.succeed,
      onFailure: (message) =>
        Effect.gen(function* () {
          if (message === tooLong) return yield* Effect.fail(message);
          const { fallback } = yield* Effect.tryPromise({
            try: () => import('./ffmpeg'),
            catch: () => 'Compressor unavailable'
          });
          return yield* fallback(job);
        })
    })
  );
  const exit = await Effect.runPromiseExit(program, { signal });
  if (Exit.isSuccess(exit)) return { ok: true, file: exit.value } as const;
  const message = signal.aborted
    ? 'Compression canceled'
    : Option.getOrElse(Cause.findErrorOption(exit.cause), () => 'Compression failed');
  return { ok: false, message } as const;
}
