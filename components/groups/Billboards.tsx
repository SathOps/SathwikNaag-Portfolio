'use client';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Group, Media } from '@/lib/content';
import { Icon } from '@/components/ui/Icons';
import { videoUrl } from '@/lib/lockedVideo';

type Board = Media & { tag: string; tone: number };
const GAP = 44; // between two boards in one column
const PLATE = 62; // the name plate under each board
const SPACE = 46; // between columns

const split = (c: string) => {
  const i = c.indexOf(':');
  return i < 0 ? { title: c, sub: '' } : { title: c.slice(0, i).trim(), sub: c.slice(i + 1).trim() };
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const noMenu = (e: React.SyntheticEvent) => e.preventDefault();
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** wide boards share a column in pairs; a tall board gets one of its own */
function columns(boards: Board[]) {
  const wide = boards.filter((b) => b.w >= b.h);
  const cols: Board[][] = [];
  for (let i = 0; i < wide.length; i += 2) cols.push(wide.slice(i, i + 2));
  cols.push(...boards.filter((b) => b.w < b.h).map((b) => [b]));
  const streets: Board[][][] = [];
  for (let i = 0; i < cols.length; i += 3) streets.push(cols.slice(i, i + 3));
  return streets;
}

/** Column widths that give every column in a row the same height, whatever the videos' shapes. */
function measure(cols: Board[][]) {
  const c = cols.map((col) => ({ s: col.reduce((n, b) => n + b.h / b.w, 0), c: col.length * PLATE + (col.length - 1) * GAP }));
  const inv = c.reduce((n, x) => n + 1 / x.s, 0);
  const off = c.reduce((n, x) => n + x.c / x.s, 0) - (cols.length - 1) * SPACE;
  return c.map((x) => `calc(((var(--street) + ${off.toFixed(1)}px) / ${inv.toFixed(4)} - ${x.c}px) / ${x.s.toFixed(4)})`);
}

/**
 * Video edits on lit billboards at a premiere. Each board plays a short silent loop (`teaser`);
 * a tap brings the board forward and plays the full edit with sound.
 * Every group is one kind of edit, and its title is the neon tag on its boards.
 */
export default function Billboards({ groups }: { groups: Group[] }) {
  const boards: Board[] = groups.flatMap((g, tone) => g.items.map((m) => ({ ...m, tag: g.title, tone })));
  const streets = columns(boards);
  const order = streets.flat(2);
  const root = useRef<HTMLDivElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const [near, setNear] = useState(false);
  const [lit, setLit] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const a = new IntersectionObserver(([e]) => e.isIntersecting && (setNear(true), a.disconnect()), { rootMargin: '700px 0px' });
    const b = new IntersectionObserver(([e]) => e.isIntersecting && (setLit(true), b.disconnect()), { rootMargin: '0px 0px -25% 0px' });
    a.observe(el);
    b.observe(el);
    return () => {
      a.disconnect();
      b.disconnect();
    };
  }, []);

  return (
    <div ref={root} className="bb" data-lit={lit || undefined} onContextMenu={noMenu} onDragStart={noMenu}>
      <p className="bb-hint">
        <b>
          <span className="bb-mouse">Click</span>
          <span className="bb-touch">Tap</span> any board
        </b>{' '}
        to watch the full edit with sound and see its technical specs.
      </p>
      {streets.map((cols, s) => {
        const widths = measure(cols);
        return (
          <div key={s} className="bb-street" data-last={s === streets.length - 1 || undefined}>
            {cols.map((col, c) => (
              <div key={col[0].src} className="bb-col" data-tall={col[0].h > col[0].w || undefined} style={{ ['--w' as string]: widths[c] }}>
                {col.map((b) => {
                  const i = order.indexOf(b);
                  return <Sign key={b.src} b={b} i={i} near={near} still={open !== null} onOpen={(el) => ((from.current = el), setOpen(i))} />;
                })}
              </div>
            ))}
          </div>
        );
      })}
      {open !== null && <Player list={order} at={open} go={setOpen} from={from} />}
    </div>
  );
}

function Sign({ b, i, near, still, onOpen }: { b: Board; i: number; near: boolean; still: boolean; onOpen: (el: HTMLElement) => void }) {
  const v = useRef<HTMLVideoElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  const { title } = split(b.caption);

  // fetch the silent loop once the boards are close
  useEffect(() => {
    const el = v.current;
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!near || !el || !b.teaser || saving || calm()) return;
    let url = '';
    let gone = false;
    videoUrl(b.teaser)
      .then((u) => {
        url = u;
        if (gone) return u.startsWith('blob:') && URL.revokeObjectURL(u);
        el.src = u;
      })
      .catch(() => {}); // the poster stays up
    return () => {
      gone = true;
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    };
  }, [near, b.teaser]);

  // Chrome halves the page's frame rate when five videos play at the same time, so each loop is painted
  // onto a canvas and the video itself stays hidden. Older browsers just show the video.
  useEffect(() => {
    const el = v.current;
    const c = cv.current;
    const g = c?.getContext('2d');
    if (!el || !c || !g || !el.requestVideoFrameCallback) return;
    let id = 0;
    const paint = () => {
      if (c.width !== el.videoWidth) {
        c.width = el.videoWidth;
        c.height = el.videoHeight;
      }
      g.drawImage(el, 0, 0);
      el.dataset.painted = '';
      id = el.requestVideoFrameCallback(paint);
    };
    id = el.requestVideoFrameCallback(paint);
    return () => el.cancelVideoFrameCallback(id);
  }, []);

  // play only while it can be seen and nothing is open in front of it
  useEffect(() => {
    const el = v.current;
    if (!el || !near) return;
    let seen = false;
    const sync = () => {
      if (seen && !still) el.play().catch(() => {});
      else el.pause();
    };
    const io = new IntersectionObserver(([e]) => ((seen = e.isIntersecting), sync()), { threshold: 0.1 });
    io.observe(el);
    el.addEventListener('loadeddata', sync);
    return () => {
      io.disconnect();
      el.removeEventListener('loadeddata', sync);
    };
  }, [near, still]);

  return (
    <button type="button" className="bb-sign" data-tone={b.tone % 2} style={{ ['--i' as string]: i }} onClick={(e) => onOpen(e.currentTarget.querySelector<HTMLElement>('.bb-screen')!)} aria-label={`Watch ${title} with sound (${b.tag})`} data-cursor>
      <span className="bb-screen" style={{ aspectRatio: `${b.w} / ${b.h}` }}>
        <Image className="bb-halo" src={b.src} alt="" width={200} height={Math.round((200 * b.h) / b.w)} />
        <span className="bb-face">
          <Image src={b.src} alt="" fill sizes="(max-width: 1023px) 92vw, 520px" draggable={false} />
          <video ref={v} muted loop playsInline disablePictureInPicture disableRemotePlayback data-on={on || undefined} onPlaying={() => setOn(true)} aria-hidden tabIndex={-1} />
          <canvas ref={cv} width={0} height={0} aria-hidden />
        </span>
        <span className="bb-play" aria-hidden>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
            <path d="M7 4.5v15l12-7.5z" />
          </svg>
          Watch
        </span>
      </span>
      <span className="bb-plate">
        <b>{title}</b>
        <em>{b.tag}</em>
      </span>
    </button>
  );
}

function Player({ list, at, go, from }: { list: Board[]; at: number; go: (i: number | null) => void; from: React.RefObject<HTMLElement | null> }) {
  const b = list[at];
  const box = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const v = useRef<HTMLVideoElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const [state, setState] = useState<'wait' | 'ready' | 'failed'>('wait');
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState({ at: 0, of: 0 });
  const [retry, setRetry] = useState(0);
  const { title, sub } = split(b.caption);

  // a native dialog: focus stays inside, Escape closes, nothing can sit on top of it
  useEffect(() => {
    const d = box.current!;
    const s = stage.current!;
    const lenis = (window as unknown as { __lenis?: { stop(): void; start(): void } }).__lenis;
    const back = document.body.style.overflow;
    d.showModal();
    lenis?.stop();
    document.body.style.overflow = 'hidden';
    const a = from.current?.getBoundingClientRect();
    if (a?.width && !calm()) {
      // the board itself comes forward
      const z = s.getBoundingClientRect();
      const x = a.left + a.width / 2 - z.left - z.width / 2;
      const y = a.top + a.height / 2 - z.top - z.height / 2;
      s.animate([{ transform: `translate(${x}px, ${y}px) scale(${a.width / z.width})` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
    return () => {
      lenis?.start();
      document.body.style.overflow = back;
      from.current?.closest('button')?.focus({ preventScroll: true });
    };
  }, [from]);

  useEffect(() => {
    const el = v.current!;
    let url = '';
    let gone = false;
    setState('wait');
    setTime({ at: 0, of: 0 });
    if (fill.current) fill.current.style.transform = 'scaleX(0)';
    videoUrl(b.video!)
      .then((u) => {
        url = u;
        if (gone) return u.startsWith('blob:') && URL.revokeObjectURL(u);
        el.src = u;
        setState('ready');
        el.play().catch((e: Error) => {
          // the click's permission for sound can run out on a slow connection
          if (e.name !== 'NotAllowedError' || gone) return;
          el.muted = true;
          setMuted(true);
          el.play().catch(() => {});
        });
      })
      .catch(() => !gone && setState('failed'));
    return () => {
      gone = true;
      el.pause();
      el.removeAttribute('src');
      el.load();
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    };
  }, [b.video, retry]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const loop = () => {
      const el = v.current;
      if (el?.duration && fill.current) fill.current.style.transform = `scaleX(${el.currentTime / el.duration})`;
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const toggle = useCallback(() => {
    const el = v.current;
    if (!el?.src) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  }, []);
  const seek = (t: number) => {
    const el = v.current;
    if (!el?.duration) return;
    el.currentTime = Math.max(0, Math.min(el.duration - 0.05, t));
    if (fill.current) fill.current.style.transform = `scaleX(${el.currentTime / el.duration})`;
  };
  const scrub = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    seek(((e.clientX - r.left) / r.width) * (v.current?.duration || 0));
  };
  const step = (d: number) => go((at + d + list.length) % list.length);

  return (
    <dialog ref={box} className="bb-player" data-lenis-prevent aria-label={title} onClose={() => go(null)} onClick={(e) => e.target === e.currentTarget && box.current?.close()} onContextMenu={noMenu}>
      <div className="bb-wrap" data-tall={b.h > b.w || undefined} style={{ ['--ar' as string]: b.w / b.h }}>
        <div className="bb-top">
          <p>
            <b>{title}</b>
            <em data-tone={b.tone % 2}>{b.tag}</em>
          </p>
          <button type="button" className="cut-btn" onClick={() => box.current?.close()}>
            Close
          </button>
        </div>
        <div ref={stage} className="bb-stage">
          <video
            ref={v}
            poster={b.src}
            playsInline
            disablePictureInPicture
            disableRemotePlayback
            controlsList="nodownload nofullscreen noremoteplayback"
            aria-label={title}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onLoadedMetadata={(e) => setTime({ at: 0, of: e.currentTarget.duration })}
            onTimeUpdate={(e) => setTime({ at: e.currentTarget.currentTime, of: e.currentTarget.duration || 0 })}
          />
          <span className="cut-mark" aria-hidden>
            © Sathwik Naag
          </span>
          <button type="button" autoFocus className="cut-hit" onClick={state === 'failed' ? () => setRetry((n) => n + 1) : toggle} aria-label={state === 'failed' ? 'Try again' : playing ? 'Pause' : 'Play'}>
            {state === 'wait' ? <span>Loading the edit</span> : state === 'failed' ? <span>It didn’t load. Try again</span> : !playing && <span>{time.of && time.at >= time.of - 0.2 ? 'Watch again' : 'Play'}</span>}
          </button>
        </div>
        <div className="cut-line">
          <button
            type="button"
            className="cut-btn"
            aria-pressed={muted}
            onClick={() => {
              if (v.current) v.current.muted = !muted;
              setMuted(!muted);
            }}
          >
            {muted ? 'Sound on' : 'Mute'}
          </button>
          <span className="text-sm tabular-nums opacity-75">
            {clock(time.at)} / {clock(time.of)}
          </span>
          <div
            className="cut-bar"
            role="slider"
            tabIndex={0}
            aria-label="Position"
            aria-valuemin={0}
            aria-valuemax={Math.round(time.of)}
            aria-valuenow={Math.floor(time.at)}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              scrub(e);
            }}
            onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && scrub(e)}
            onKeyDown={(e) => {
              const d = e.key === 'ArrowRight' ? 2 : e.key === 'ArrowLeft' ? -2 : 0;
              if (!d) return;
              e.preventDefault();
              seek((v.current?.currentTime ?? 0) + d);
            }}
          >
            <span ref={fill} />
          </div>
          <button type="button" className="cut-btn bb-step" onClick={() => step(-1)} aria-label="Previous edit">
            <Icon name="chevronLeft" className="h-5 w-5" />
          </button>
          <button type="button" className="cut-btn bb-step" onClick={() => step(1)} aria-label="Next edit">
            <Icon name="chevronRight" className="h-5 w-5" />
          </button>
        </div>
        <div className="bb-info">
          {sub && <p className="bb-sub">{sub}</p>}
          {!!b.specs?.length && (
            <dl className="bb-specs" aria-label="Technical specs">
              {b.specs.map((s) => (
                <div key={s.label}>
                  <dt>{s.label}</dt>
                  <dd>{s.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </dialog>
  );
}
