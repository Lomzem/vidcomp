import { Effect, Result } from 'effect';
import { test, expect } from 'vitest';
import { fit, tooLong } from './fit';

const file = new File(['video'], 'clip.bin');
const job = { file, limit: 1000, progress: () => {} };

test('offers an already fitting MP4 as a video download without changing its bytes', async () => {
  const result = await Effect.runPromise(
    fit(
      job,
      { duration: 1, audio: false, compatible: true },
      () => Effect.fail('Conversion not needed'),
      true
    )
  );
  expect(result.name).toMatch(/\.mp4$/);
  expect(result.type).toBe('video/mp4');
  expect(await result.text()).toBe('video');
});

test.each([1000, 5000])(
  'permits another encoder after an oversized %i-byte result',
  async (size) => {
    const conversion = fit(job, { duration: 0.01, audio: false, compatible: false }, () =>
      Effect.succeed(new ArrayBuffer(size))
    );
    const result = await Effect.runPromise(Effect.result(conversion));
    expect.assert(Result.isFailure(result));
    expect(result.failure).not.toBe(tooLong);
  }
);
