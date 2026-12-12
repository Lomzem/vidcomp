export const targets = [20, 10] as const;

export function compress(
  file: File,
  target: (typeof targets)[number],
  signal: AbortSignal,
  onProgress: (fraction: number) => void
): Promise<{ ok: true; file: File } | { ok: false; message: string }> {
  return import('./encoder').then(
    ({ encode }) => encode(file, target * 1_000_000, signal, onProgress),
    () => ({ ok: false, message: 'Compressor unavailable' })
  );
}
