import Image from 'next/image';
import type { Media } from '@/lib/content';

/**
 * A clapperboard logo used as the folder title (Reel theme). The same image is drawn twice: the arm
 * (its top slice) snaps shut once the curtain has opened, and again when pointed at. See .clap in globals.css.
 */
export default function ClapLogo({ logo, name }: { logo: Media; name: string }) {
  const img = { src: logo.src, width: logo.w, height: logo.h, sizes: '300px', priority: true };
  return (
    <span className="clap">
      <Image {...img} alt={name} className="clap-body" />
      <Image {...img} alt="" className="clap-arm" />
    </span>
  );
}
