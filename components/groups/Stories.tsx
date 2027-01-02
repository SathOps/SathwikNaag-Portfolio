'use client';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Media } from '@/lib/content';
import { Icon } from '@/components/ui/Icons';
import { useLightbox } from './Lightbox';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Animated slides played like a "Wrapped": one large slide in the centre runs from its first frame,
 * then the next one takes its place. Swipe, drag, arrows or the bars move through them in a circle.
 */
export default function Stories({ items }: { items: Media[] }) {
  const { open } = useLightbox();
  const n = items.length;
  const [at, setAt] = useState(0);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [running, setRunning] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
  const dragged = useRef(false);

  const step = useCallback((d: number) => setAt((i) => (i + d + n) % n), [n]);
  /** how many places a slide is from the centre, the short way round */
  const place = (i: number) => {
    const d = (i - at + n) % n;
    return d > n / 2 ? d - n : d;
  };

  useEffect(() => {
    if (calm()) setPaused(true);
    const el = stage.current!;
    const a = new IntersectionObserver(([e]) => e.isIntersecting && (setNear(true), a.disconnect()), { rootMargin: '600px 0px' });
    const b = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.45 });
    a.observe(el);
    b.observe(el);
    return () => {
      a.disconnect();
      b.disconnect();
    };
  }, []);

  // a slide always starts from its first frame when it reaches the centre
  useEffect(() => {
    const v = vids.current[at];
    if (v) v.currentTime = 0;
    if (fill.current) fill.current.style.transform = 'scaleX(0)';
    return () => vids.current[at]?.pause();
  }, [at]);

  useEffect(() => {
    const v = vids.current[at];
    if (!v || !near) return;
    if (seen && !paused) v.play().catch(() => {}); // the finished slide stays up if the browser says no
    else v.pause();
  }, [at, near, seen, paused]);

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const loop = () => {
      const v = vids.current[at];
      if (v?.duration && fill.current) fill.current.style.transform = `scaleX(${v.currentTime / v.duration})`;
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [running, at]);

  // swipe and drag, plus two-finger swipes on a trackpad; up and down always scrolls the page
  useEffect(() => {
    const el = stage.current!;
    let from: number | null = null;
    let sum = 0;
    let last = 0;
    let done = false;
    const pull = (px: number) => el.style.setProperty('--pull', `${px}px`);
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      from = e.clientX;
      dragged.current = false;
    };
    const move = (e: PointerEvent) => {
      if (from === null || !e.isPrimary) return;
      const d = e.clientX - from;
      if (!dragged.current && Math.abs(d) > 8) {
        dragged.current = true;
        el.dataset.drag = '';
      }
      if (dragged.current) pull(d);
    };
    const up = (e: PointerEvent) => {
      if (from === null || !e.isPrimary) return;
      const d = e.clientX - from;
      from = null;
      delete el.dataset.drag;
      pull(0);
      if (dragged.current && e.type === 'pointerup' && Math.abs(d) > 45) step(d < 0 ? 1 : -1);
    };
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      // one slide per swipe, however long the trackpad keeps coasting
      if (e.timeStamp - last > 160) {
        sum = 0;
        done = false;
      }
      last = e.timeStamp;
      sum += e.deltaX;
      if (!done && Math.abs(sum) > 40) {
        done = true;
        step(sum > 0 ? 1 : -1);
      }
    };
    el.addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
    };
  }, [step]);

  const arrow = 'f-chip grid h-11 w-11 place-items-center rounded-full';
  return (
    <div className="st" role="group" aria-roledescription="carousel">
      <div ref={stage} className="st-stage" data-lenis-prevent-horizontal onDragStart={(e) => e.preventDefault()}>
        {/* the slide's own colours spill into the room */}
        <div className="st-glow" aria-hidden>
          {items.map((m, i) => (
            <Image key={m.src} src={m.src} alt="" width={64} height={80} data-on={i === at || undefined} />
          ))}
        </div>
        {items.map((m, i) => {
          const p = place(i);
          const d = Math.abs(p);
          return (
            <button
              key={m.src}
              type="button"
              className="st-slide"
              style={{ ['--p' as string]: p, ['--s' as string]: Math.sign(p), zIndex: 9 - d }}
              data-far={d > 2 || undefined}
              data-on={!p || undefined}
              data-side={d || undefined}
              tabIndex={p ? -1 : 0}
              aria-hidden={p ? true : undefined}
              aria-label={`Open slide ${i + 1} of ${n}: ${m.caption}`}
              onClick={() => {
                if (dragged.current) return;
                if (p) return setAt(i);
                setPaused(true);
                open(items, i);
              }}
              data-cursor
            >
              <span className="f-piece st-face">
                <Image src={m.src} alt="" fill draggable={false} sizes="(max-width: 639px) 76vw, 500px" />
                {m.video && near && (
                  <video
                    ref={(v) => void (vids.current[i] = v)}
                    src={d < 2 ? m.video : undefined}
                    muted
                    playsInline
                    disablePictureInPicture
                    preload={d < 2 ? 'auto' : 'none'}
                    aria-hidden
                    tabIndex={-1}
                    onPlaying={() => i === at && setRunning(true)}
                    onPause={() => i === at && setRunning(false)}
                    onEnded={() => i === at && !paused && step(1)}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="st-bars">
        {items.map((m, i) => (
          <button key={m.src} type="button" onClick={() => setAt(i)} aria-label={`Slide ${i + 1}: ${m.caption}`} aria-current={i === at || undefined} data-done={i < at || undefined}>
            <i>{i === at && <span ref={fill} />}</i>
          </button>
        ))}
      </div>
      <div className="st-foot">
        <p>
          <b>{items[at].caption}</b>
          <span>
            {at + 1} of {n}
          </span>
        </p>
        <div className="flex gap-2">
          <button type="button" className={arrow} onClick={() => step(-1)} aria-label="Previous slide">
            <Icon name="chevronLeft" className="h-5 w-5" />
          </button>
          <button type="button" className={arrow} onClick={() => setPaused(!paused)} aria-label={paused ? 'Play the slides' : 'Pause the slides'}>
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
              <path d={paused ? 'M8 5v14l11-7z' : 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z'} />
            </svg>
          </button>
          <button type="button" className={arrow} onClick={() => step(1)} aria-label="Next slide">
            <Icon name="chevronRight" className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
