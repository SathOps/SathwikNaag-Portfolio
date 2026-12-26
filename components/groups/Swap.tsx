'use client';
import Image from 'next/image';
import { useRef, useState } from 'react';
import type { Media } from '@/lib/content';

/**
 * Slides that share one frame and change in place (e.g. a tie that loosens slide by slide).
 * Tap or swipe for the next one; the bars jump to any slide. After the last it starts again.
 */
export default function Swap({ items }: { items: Media[] }) {
  const [at, setAt] = useState(0);
  const from = useRef<number | null>(null);
  const swiped = useRef(false);
  const n = items.length;
  const go = (d: number) => setAt((v) => (v + d + n) % n);
  return (
    <div>
      <button
        type="button"
        className="f-piece relative block w-full touch-pan-y select-none overflow-hidden"
        style={{ aspectRatio: `${items[0].w} / ${items[0].h}` }}
        onPointerDown={(e) => {
          from.current = e.clientX;
          swiped.current = false;
        }}
        onPointerUp={(e) => {
          const d = from.current === null ? 0 : e.clientX - from.current;
          from.current = null;
          if (Math.abs(d) < 30) return;
          swiped.current = true;
          go(d < 0 ? 1 : -1);
        }}
        onClick={() => (swiped.current ? (swiped.current = false) : go(1))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(1);
          if (e.key === 'ArrowLeft') go(-1);
        }}
        aria-label={`Slide ${at + 1} of ${n}: ${items[at].caption}. ${at === n - 1 ? 'Start again' : 'Next slide'}`}
        data-cursor
      >
        {/* each slide fades in over the one before, so the shared picture never dims */}
        {items.map((m, k) => (
          <Image
            key={m.src}
            src={m.src}
            alt=""
            fill
            draggable={false}
            loading={k <= at + 1 ? 'eager' : 'lazy'}
            sizes="(max-width: 1024px) 92vw, 520px"
            className="object-cover transition-opacity duration-300 motion-reduce:transition-none"
            style={{ opacity: k <= at ? 1 : 0 }}
          />
        ))}
      </button>
      <div className="mt-3 flex gap-1.5">
        {items.map((m, k) => (
          <button key={m.src} type="button" onClick={() => setAt(k)} aria-label={`Slide ${k + 1}: ${m.caption}`} aria-current={k === at || undefined} className="flex-1 py-2.5">
            <span className="block h-1 rounded-full transition-colors" style={{ background: k <= at ? 'var(--accent)' : 'color-mix(in oklab, var(--ink) 20%, transparent)' }} />
          </button>
        ))}
      </div>
    </div>
  );
}
