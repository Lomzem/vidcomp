export type Media = { duration: number; audio: boolean; compatible: boolean };
export type Encoding = Extract<ReturnType<typeof plan>, { kind: 'copy' | 'encode' }>;
function quality(kbps: number) {
  if (kbps >= 8000) return { height: 1080, fps: 60 };
  if (kbps >= 4000) return { height: 720, fps: 60 };
  if (kbps >= 2000) return { height: 720, fps: 30 };
  if (kbps >= 1000) return { height: 540, fps: 30 };
  return { height: 360, fps: 30 };
}

export function plan(media: Media | null, sourceBytes: number, limit: number, overshoot?: number) {
  if (!media || !Number.isFinite(media.duration) || media.duration <= 0)
    return { kind: 'invalid' } as const;
  const { duration, audio } = media;
  if (!overshoot && sourceBytes < limit && media.compatible) return { kind: 'copy' } as const;

  const budget = overshoot ? limit * (limit / overshoot) * 0.85 : limit;
  const payloadKbps = (bytes: number) => Math.floor((bytes * 8 * 0.93) / (duration * 1000));
  const totalKbps = Math.min(payloadKbps(budget), Math.max(320, payloadKbps(sourceBytes)));
  const audioKbps = audio ? Math.min(128, Math.max(64, Math.floor(totalKbps / 10))) : 0;
  const videoKbps = Math.min(16000, totalKbps - audioKbps);
  if (videoKbps < 180) return { kind: 'tooLong' } as const;
  return { kind: 'encode', videoKbps, audioKbps, ...quality(videoKbps) } as const;
}
