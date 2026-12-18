'use client';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { Media } from '@/lib/content';
import { useLightbox } from './Lightbox';

/**
 * Tall passes in one stack. Click and they deal out side by side (two by two on phones).
 * Then a tap turns one over to its wide back (one at a time, the backs overlap); passes without a back open full size.
 */
export function PassStack({ items }: { items: Media[] }) {
  const { open } = useLightbox();
  const calm = useReducedMotion();
  const [out, setOut] = useState(false);
  const [turned, setTurned] = useState<number | null>(null);
  const mid = (items.length - 1) / 2;
  const t = calm ? { duration: 0 } : { type: 'spring' as const, stiffness: 130, damping: 20 };
  const spread = (v: boolean) => {
    setTurned(null);
    setOut(v);
  };
  return (
    <div>
      <div className="passes" data-out={out || undefined}>
        {items.map((m, i) => {
          const back = out && turned === i ? m.back : null;
          return (
            <motion.figure
              key={m.src}
              layout
              initial={false}
              animate={{ rotate: out ? 0 : (i - mid) * 7, x: out ? '0%' : `${(i - mid) * 17}%`, y: out ? 0 : Math.abs(i - mid) * 12 }}
              transition={{ ...t, delay: calm ? 0 : i * 0.05 }}
              style={{ zIndex: back ? 20 : i }}
              data-on={back ? true : undefined}
            >
              <button
                type="button"
                onClick={() => {
                  if (!out) spread(true);
                  else if (m.back) setTurned(back ? null : i);
                  else open(items, i);
                }}
                tabIndex={out || i === items.length - 1 ? 0 : -1}
                aria-label={!out ? `Spread out all ${items.length} passes` : m.back ? `${(back ?? m).caption}. Turn the pass over` : `Open ${m.caption}`}
                style={{ aspectRatio: `${m.w} / ${m.h}`, ['--r' as any]: m.h / m.w }}
                data-cursor
              >
                <span className="pass-in">
                  <Image src={m.src} alt={m.caption} fill sizes="(max-width: 768px) 60vw, 300px" className="object-cover" />
                  {m.back && (
                    <span className="pass-back">
                      <Image src={m.back.src} alt="" fill sizes="(max-width: 768px) 92vw, 700px" className="object-cover" />
                    </span>
                  )}
                </span>
              </button>
              {out && <figcaption>{m.caption}</figcaption>}
            </motion.figure>
          );
        })}
      </div>
      <p className="mt-8 text-center">
        <button type="button" className="cut-btn" onClick={() => spread(!out)} aria-expanded={out}>
          {out ? 'Stack them again' : `Spread out all ${items.length}`}
        </button>
      </p>
    </div>
  );
}

/**
 * Two-sided passes: items come in pairs (front, back). The backs are printed sideways, so a card
 * flips and turns to be read. Pointing at it turns it over; on touch or keyboard it is a tap.
 */
export function FlipPasses({ items }: { items: Media[] }) {
  const pairs: Media[][] = [];
  for (let i = 0; i < items.length; i += 2) pairs.push(items.slice(i, i + 2));
  const [on, setOn] = useState<Record<number, boolean>>({});
  const touch = useRef(false);
  const turn = (i: number, v?: boolean) => setOn((s) => ({ ...s, [i]: v ?? !s[i] }));
  return (
    <div className="flip">
      {pairs.map(([f, b], i) => (
        <div key={f.src} className="flip-cell">
          <button
            type="button"
            className="flip-card"
            data-on={(b && on[i]) || undefined}
            onPointerEnter={(e) => e.pointerType === 'mouse' && turn(i, true)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && turn(i, false)}
            onPointerDown={(e) => {
              touch.current = e.pointerType !== 'mouse';
            }}
            // detail 0 = keyboard; a mouse already turned it by pointing
            onClick={(e) => (touch.current || e.detail === 0) && turn(i)}
            aria-label={`${on[i] && b ? b.caption : f.caption}. Turn the pass over`}
            data-cursor
          >
            <span className="flip-in" style={{ aspectRatio: `${f.w} / ${f.h}` }}>
              <Image src={f.src} alt={f.caption} fill sizes="300px" className="object-cover" />
              {b && <Image src={b.src} alt={b.caption} fill sizes="(max-width: 768px) 300px, 600px" className="flip-back object-cover" />}
            </span>
          </button>
          <p className="mt-4 text-center text-sm opacity-80">{on[i] && b ? b.caption : f.caption}</p>
        </div>
      ))}
    </div>
  );
}
