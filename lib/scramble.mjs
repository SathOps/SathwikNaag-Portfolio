/**
 * XORs bytes with a fixed stream; running it twice gives the original back.
 * Keeps a video from sitting in the repo or on the site as a playable file. It is a deterrent,
 * not encryption: the player needs the same recipe, so a determined developer can undo it.
 * @param {Uint8Array} b
 * @returns {Uint8Array}
 */
export function scramble(b) {
  let x = 0x5d1ee1;
  for (let i = 0; i < b.length; i++) {
    if (!(i & 3)) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
    }
    b[i] ^= x >>> ((i & 3) * 8);
  }
  return b;
}
