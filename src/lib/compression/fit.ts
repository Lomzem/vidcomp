import { Effect } from 'effect';
import { plan, type Encoding, type Media } from './plan';

export type Job = { file: File; limit: number; progress: (fraction: number) => void };
export const tooLong = 'Clip too long';

export function fit(
  { file, limit }: Job,
  media: Media | null,
  convert: (config: Encoding) => Effect.Effect<ArrayBuffer | null, string>,
  direct = false
) {
  return Effect.gen(function* () {
    let overshoot: number | undefined;
    const stem = file.name.replace(/\.[^.]+$/, '');
    for (let attempt = 0; attempt < 2; attempt++) {
      const config = plan(media, file.size, limit, overshoot);
      if (config.kind === 'invalid') return yield* Effect.fail('Unreadable video');
      if (config.kind === 'tooLong')
        return yield* Effect.fail(overshoot ? 'Compression failed' : tooLong);
      if (config.kind === 'copy' && direct) {
        if (file.type === 'video/mp4' && file.name.endsWith('.mp4')) return file;
        return new File([file], stem + '.mp4', { type: 'video/mp4' });
      }
      const data = yield* convert(config);
      if (!data?.byteLength) return yield* Effect.fail('Compression failed');
      if (data.byteLength < limit) {
        return new File([data], stem + '-compressed.mp4', { type: 'video/mp4' });
      }
      overshoot = data.byteLength;
    }
    return yield* Effect.fail('Compression failed');
  });
}
