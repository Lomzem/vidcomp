import { Option, Schema } from 'effect';
import type { Media } from './plan';

const probe = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      format: Schema.Struct({ duration: Schema.NumberFromString }),
      streams: Schema.Array(
        Schema.Struct({
          codec_type: Schema.String,
          codec_name: Schema.optional(Schema.String),
          pix_fmt: Schema.optional(Schema.String)
        })
      )
    })
  )
);

export function readProbe(metadata: unknown): Media | null {
  const parsed = probe(metadata);
  if (Option.isNone(parsed)) return null;
  const {
    format: { duration },
    streams
  } = parsed.value;
  const video = streams.find((s) => s.codec_type === 'video');
  const audio = streams.find((s) => s.codec_type === 'audio');

  if (!video) return null;
  return {
    duration,
    audio: !!audio,
    compatible:
      video.codec_name === 'h264' &&
      video.pix_fmt === 'yuv420p' &&
      (!audio || audio.codec_name === 'aac')
  };
}
