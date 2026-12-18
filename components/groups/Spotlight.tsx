'use client';
import Image from 'next/image';
import { useEffect, useRef } from 'react';
import type { Media } from '@/lib/content';
import { Icon } from '@/components/ui/Icons';
import { useLightbox } from './Lightbox';

const split = (c: string) => {
  const i = c.indexOf(':');
  return i < 0 ? { title: c, sub: '' } : { title: c.slice(0, i).trim(), sub: c.slice(i + 1).trim() };
};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs `fn` the first time the element is well inside the viewport. */
function useSeen(ref: React.RefObject<HTMLElement | null>, fn: () => void, threshold = 0.6) {
  const cb = useRef(fn);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        cb.current();
      },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold]);
}

/**
 * Posters in full colour, each with one movement taken from its own artwork:
 * collide = two halves slam together, flames = its torches flicker, popcorn = tap and it pops.
 * One poster sits next to its text; two or more stand side by side.
 */
export default function Spotlight({ items }: { items: Media[] }) {
  const { open } = useLightbox();
  return (
    <div className="spot" data-solo={items.length === 1 || undefined}>
      {items.map((m, i) => {
        const t = split(m.caption);
        const Fx = m.effect === 'collide' ? Collide : m.effect === 'flames' ? Flames : m.effect === 'popcorn' ? Popcorn : Plain;
        return (
          <figure key={m.src} className="spot-item">
            <div className="spot-poster" style={{ aspectRatio: `${m.w} / ${m.h}` }}>
              <Fx m={m} title={t.title} />
              <button type="button" className="spot-open" onClick={() => open(items, i)} aria-label={`Open ${t.title} full size`}>
                <Icon name="eye" className="h-5 w-5" />
              </button>
            </div>
            <figcaption>
              <p className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{t.title}</p>
              {t.sub && <p className="mt-3 max-w-[46ch] text-base leading-relaxed opacity-85 sm:text-lg">{t.sub}</p>}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}

type Fx = { m: Media; title: string };
const Img = ({ m, className = '', alt = '' }: { m: Media; className?: string; alt?: string }) => (
  <Image src={m.src} alt={alt} fill sizes="(max-width: 768px) 92vw, 620px" className={`select-none object-cover ${className}`} draggable={false} />
);

function Plain({ m, title }: Fx) {
  return <Img m={m} alt={title} />;
}

function Collide({ m, title }: Fx) {
  const ref = useRef<HTMLButtonElement>(null);
  const hit = () => {
    const el = ref.current;
    if (!el || calm()) return;
    const [l, r] = [...el.querySelectorAll('img')];
    const o = { duration: 900, easing: 'cubic-bezier(.7,0,.9,.4)' };
    l.animate([{ transform: 'translateX(-30%)' }, { transform: 'none' }], o);
    r.animate([{ transform: 'translateX(30%)' }, { transform: 'none' }], o);
    el.querySelector('i')?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.06 }, { opacity: 0 }], { duration: 700, delay: 880 });
    el.animate([{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: 320, delay: 890 });
  };
  useSeen(ref, hit, 0.45);
  return (
    <button ref={ref} type="button" onClick={hit} className="absolute inset-0 block h-full w-full" aria-label={`${title}: crash the two films together again`} data-cursor>
      <Img m={m} className="fx-l" alt={title} />
      <Img m={m} className="fx-r" />
      <i className="fx-seam" />
    </button>
  );
}

function Flames({ m, title }: Fx) {
  return (
    <>
      <Img m={m} alt={title} />
      <i className="fx-flame" style={{ left: '10%', top: '56%' }} />
      <i className="fx-flame" style={{ left: '89%', top: '55%', animationDelay: '-0.9s' }} />
    </>
  );
}

function Popcorn({ m, title }: Fx) {
  const ref = useRef<HTMLButtonElement>(null);
  const pop = (n = 24) => {
    const el = ref.current;
    if (!el || calm()) return;
    const w = el.clientWidth;
    for (let i = 0; i < n; i++) {
      const k = document.createElement('i');
      k.className = 'fx-kernel';
      el.appendChild(k);
      const dx = (Math.random() - 0.5) * w * 1.1;
      const up = w * (0.35 + Math.random() * 0.6);
      const spin = (Math.random() - 0.5) * 900;
      const s = 0.6 + Math.random() * 0.9;
      const at = (x: number, y: number, r: number) => `translate(${x}px, ${y}px) rotate(${r}deg) scale(${s})`;
      k.animate(
        [
          { transform: at(0, 0, 0), easing: 'cubic-bezier(.15,.7,.4,1)' },
          { transform: at(dx * 0.55, -up, spin * 0.5), easing: 'cubic-bezier(.6,0,.9,.5)' },
          { transform: at(dx, w * 0.7, spin) },
        ],
        { duration: 1100 + Math.random() * 700, delay: Math.random() * 260, fill: 'backwards' }
      ).onfinish = () => k.remove();
    }
  };
  useSeen(ref, () => pop(12));
  return (
    <button ref={ref} type="button" className="absolute inset-0 block h-full w-full" onClick={() => pop()} aria-label={`${title}: pop the popcorn`} data-cursor>
      <Img m={m} alt={title} />
    </button>
  );
}
