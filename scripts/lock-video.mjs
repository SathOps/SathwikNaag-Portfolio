// Scrambles an mp4 so it can be played on the site but not opened or downloaded as a video.
// npm run lock-video -- ~/Desktop/edit.mp4 public/work/<folder>/<name>.bin
import { readFileSync, writeFileSync } from 'node:fs';
import { scramble } from '../lib/scramble.mjs';

const [from, to] = process.argv.slice(2);
if (!from || !to?.endsWith('.bin')) {
  console.error('Usage: npm run lock-video -- <video.mp4> <public/work/.../name.bin>');
  process.exit(1);
}
writeFileSync(to, scramble(new Uint8Array(readFileSync(from))));
console.log(`Locked ${to}`);
