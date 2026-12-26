'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { Media } from '@/lib/content';
import { Icon } from '@/components/ui/Icons';
import { useLightbox } from './Lightbox';

/**
 * A carousel drawn as one continuous artwork: the slides join edge to edge in a single long print
 * that runs across the whole screen. Swipe, drag or use the arrows; a tap opens a slide full size.
 */
export default function Panorama({ items }: { items: Media[] }) {
  const { open } = useLightbox();
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [edge, setEdge] = useState<'start' | 'end' | null>('start');

  const onScroll = () => {
    const t = track.current;
    if (!t) return;
    const max = t.scrollWidth - t.clientWidth;
    const p = max > 0 ? t.scrollLeft / max : 1;
    // the bar starts one slide long and fills up as the print moves
    if (bar.current) bar.current.style.transform = `scaleX(${1 / items.length + p * (1 - 1 / items.length)})`;
    setEdge(t.scrollLeft < 8 ? 'start' : t.scrollLeft > max - 8 ? 'end' : null);
  };

  const step = (d: number) => {
    const t = track.current;
    const w = t?.querySelector('button')?.offsetWidth;
    if (!t || !w) return;
    const n = Math.max(1, Math.floor(t.clientWidth / w) - 1);
    t.scrollTo({ left: (Math.round(t.scrollLeft / w) + d * n) * w, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  // drag with a mouse; touch screens scroll natively
  useEffect(() => {
    const t = track.current;
    if (!t) return;
    let from: { x: number; left: number } | null = null;
    let moved = false;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      from = { x: e.clientX, left: t.scrollLeft };
      moved = false;
    };
    const move = (e: PointerEvent) => {
      if (!from) return;
      if (Math.abs(e.clientX - from.x) > 6) moved = true;
      if (moved) t.scrollLeft = from.left - (e.clientX - from.x);
    };
    const up = () => (from = null);
    const click = (e: MouseEvent) => {
      if (!moved) return;
      moved = false;
      e.stopPropagation();
      e.preventDefault();
    };
    t.addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    t.addEventListener('click', click, true);
    onScroll();
    return () => {
      t.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      t.removeEventListener('click', click, true);
    };
  }, []);

  const arrow = 'f-chip grid h-11 w-11 place-items-center rounded-full transition-opacity disabled:opacity-30';
  return (
    <div>
      <div
        ref={track}
        onScroll={onScroll}
        className="no-scrollbar mx-[calc(50%-50vw)] -mb-10 -mt-3 cursor-grab select-none snap-x overflow-x-auto scroll-px-[calc(50vw-50%)] px-[calc(50vw-50%)] pb-14 pt-3 active:cursor-grabbing"
        data-lenis-prevent-horizontal
      >
        <div className="f-piece flex w-max">
          {items.map((m, k) => (
            // whole-pixel widths, so no hairline shows between two slides
            <button
              key={m.src}
              type="button"
              onClick={() => open(items, k)}
              aria-label={`Open slide ${k + 1} of ${items.length}: ${m.caption}`}
              className="relative h-[375px] w-[300px] shrink-0 pointer-coarse:snap-start sm:h-[460px] sm:w-[368px] lg:h-[560px] lg:w-[448px]"
              data-cursor
            >
              <Image src={m.src} alt={m.caption} fill draggable={false} sizes="(max-width: 639px) 300px, (max-width: 1023px) 368px, 448px" className="object-cover" />
            </button>
          ))}
        </div>
      </div>
      <div className="relative flex items-center gap-5">
        <span className="h-[3px] flex-1 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--ink)_18%,transparent)]">
          <span ref={bar} className="block h-full origin-left rounded-full bg-[var(--accent)]" style={{ transform: `scaleX(${1 / items.length})` }} />
        </span>
        <div className="flex gap-2">
          <button type="button" aria-label="Earlier slides" disabled={edge === 'start'} onClick={() => step(-1)} className={arrow}>
            <Icon name="chevronLeft" className="h-5 w-5" />
          </button>
          <button type="button" aria-label="More slides" disabled={edge === 'end'} onClick={() => step(1)} className={arrow}>
            <Icon name="chevronRight" className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
