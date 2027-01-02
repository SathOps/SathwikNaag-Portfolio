import { scramble } from './scramble.mjs';

/**
 * A URL a <video> can play. Files locked with `npm run lock-video` (.bin) are unscrambled in memory,
 * so no playable file is ever served; release the blob with URL.revokeObjectURL when done.
 */
export async function videoUrl(src: string): Promise<string> {
  if (!src.endsWith('.bin')) return src;
  const r = await fetch(src);
  if (!r.ok) throw new Error(String(r.status));
  const bytes = scramble(new Uint8Array(await r.arrayBuffer()));
  return URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'video/mp4' }));
}
