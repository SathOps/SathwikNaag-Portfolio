'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Media } from '@/lib/content';
import { scramble } from '@/lib/scramble.mjs';

const split = (c: string) => {
  const i = c.indexOf(':');
  return i < 0 ? { title: c, sub: '' } : { title: c.slice(0, i).trim(), sub: c.slice(i + 1).trim() };
};
const clock = (s: number) => `0:${String(Math.max(0, Math.floor(s))).padStart(2, '0')}`;
const noMenu = (e: React.SyntheticEvent) => e.preventDefault();
type Which = 'crowd' | 'edit';

/**
 * [0] is the crowd watching an edit, [1] is the edit itself.
 * The crowd plays by itself once the curtain has opened; when it ends, a pop-up offers the edit.
 * An edit stored as `.bin` (npm run lock-video) is unscrambled in memory, so no playable file is
 * ever served. That stops casual downloads, not screen recording: no web page can stop that.
 */
export default function Reaction({ items }: { items: Media[] }) {
  const [crowd, edit] = items;
  const root = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLVideoElement>(null);
  const ev = useRef<HTMLVideoElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const loading = useRef<Promise<void> | null>(null);
  const blob = useRef('');
  const resume = useRef(false); // paused by scrolling away, not by the viewer
  const on = useRef<Which>('crowd');
  const [which, setWhich] = useState<Which>('crowd');
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [quiet, setQuiet] = useState(false); // the browser refused to start with sound
  const [wait, setWait] = useState(false);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState({ at: 0, of: 0 });

  const active = () => (on.current === 'crowd' ? cv.current : ev.current);

  const loadEdit = useCallback(() => {
    const src = edit?.video;
    if (!src) return Promise.resolve();
    loading.current ??= (async () => {
      if (!src.endsWith('.bin')) {
        if (ev.current) ev.current.src = src;
        return;
      }
      const r = await fetch(src);
      if (!r.ok) throw new Error(String(r.status));
      const bytes = scramble(new Uint8Array(await r.arrayBuffer()));
      if (!ev.current) return;
      blob.current = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'video/mp4' }));
      ev.current.src = blob.current;
    })().catch((e) => {
      loading.current = null;
      throw e;
    });
    return loading.current;
  }, [edit?.video]);

  const play = useCallback(async () => {
    const v = active();
    if (!v) return;
    try {
      await v.play();
    } catch (e) {
      // no click on the page yet: browsers only allow silent autoplay
      if ((e as Error).name !== 'NotAllowedError' || v.muted) return;
      v.muted = true;
      setMuted(true);
      setQuiet(true);
      v.play().catch(() => {});
    }
  }, []);

  const show = async (w: Which) => {
    active()?.pause();
    on.current = w;
    setWhich(w);
    setEnded(false);
    setFailed(false);
    setTime({ at: 0, of: active()?.duration || 0 });
    if (fill.current) fill.current.style.transform = 'scaleX(0)';
    if (w === 'edit') {
      setWait(true);
      try {
        await loadEdit();
      } catch {
        setWait(false);
        setFailed(true);
        return;
      }
      setWait(false);
      if (on.current !== 'edit') return;
    }
    const v = active();
    if (!v) return;
    if (v.currentTime) v.currentTime = 0;
    play();
  };

  const sound = (m: boolean) => {
    setMuted(m);
    setQuiet(false);
    for (const v of [cv.current, ev.current]) if (v) v.muted = m;
  };

  // start when the curtain is open and the screen is in view; pause when it is scrolled away
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const folder = el.closest<HTMLElement>('.folder');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let seen = false;
    let begun = false;
    const go = () => {
      const open = !folder?.querySelector('.hall-curtain') || folder.dataset.show;
      if (begun || calm || !seen || !open || document.hidden) return;
      begun = true;
      if (active()?.paused && !active()?.currentTime) play();
    };
    const away = () => {
      const v = active();
      if (!v || v.paused) return;
      resume.current = true;
      v.pause();
    };
    const back = () => {
      go();
      if (resume.current) play();
      resume.current = false;
    };
    const io = new IntersectionObserver(
      ([e]) => {
        seen = e.intersectionRatio >= 0.25;
        if (seen) back();
        else if (e.intersectionRatio < 0.05) away();
      },
      { threshold: [0, 0.05, 0.25] }
    );
    io.observe(el.querySelector('.cut-stage')!);
    const vis = () => (document.hidden ? away() : seen && back());
    document.addEventListener('visibilitychange', vis);
    folder?.addEventListener('curtainopen', go);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', vis);
      folder?.removeEventListener('curtainopen', go);
      if (blob.current) URL.revokeObjectURL(blob.current);
      blob.current = '';
      loading.current = null;
    };
  }, [play]);

  // have the edit ready before the crowd finishes
  useEffect(() => {
    if (started) loadEdit().catch(() => {});
  }, [started, loadEdit]);

  // the house lights go down while it plays
  useEffect(() => {
    const f = root.current?.closest<HTMLElement>('.folder');
    if (!f) return;
    if (playing) f.dataset.dim = '1';
    else delete f.dataset.dim;
  }, [playing]);

  // smooth progress bar
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const loop = () => {
      const v = active();
      if (v?.duration && fill.current) fill.current.style.transform = `scaleX(${v.currentTime / v.duration})`;
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const seek = (t: number) => {
    const v = active();
    if (!v?.duration) return;
    v.currentTime = Math.max(0, Math.min(v.duration - 0.05, t));
    if (fill.current) fill.current.style.transform = `scaleX(${v.currentTime / v.duration})`;
    if (ended) {
      setEnded(false);
      play();
    }
  };
  const scrub = (e: React.PointerEvent) => {
    const r = bar.current!.getBoundingClientRect();
    seek(((e.clientX - r.left) / r.width) * (active()?.duration || 0));
  };
  const toggle = () => {
    const v = active();
    if (quiet) return sound(false);
    if (!v) return;
    resume.current = false;
    if (ended) show(on.current);
    else if (v.paused) play();
    else v.pause();
  };

  if (!crowd?.video || !edit?.video) return null;
  const now = split((which === 'crowd' ? crowd : edit).caption);
  const video = (w: Which) => ({
    playsInline: true,
    controls: false,
    disablePictureInPicture: true,
    disableRemotePlayback: true,
    controlsList: 'nodownload nofullscreen noremoteplayback',
    draggable: false,
    'data-on': which === w || undefined,
    onPlay: () => {
      if (on.current !== w) return;
      setStarted(true);
      setPlaying(true);
      setEnded(false);
    },
    onPause: () => on.current === w && setPlaying(false),
    onEnded: () => {
      if (on.current !== w) return;
      setPlaying(false);
      setEnded(true);
    },
    onLoadedMetadata: (e: React.SyntheticEvent<HTMLVideoElement>) => {
      const of = e.currentTarget.duration;
      if (on.current === w) setTime((t) => ({ ...t, of }));
    },
    onTimeUpdate: (e: React.SyntheticEvent<HTMLVideoElement>) => {
      const { currentTime: at, duration: of } = e.currentTarget;
      if (on.current === w) setTime({ at, of: of || 0 });
    },
  });

  return (
    <div ref={root} className="cut" onContextMenu={noMenu} onDragStart={noMenu}>
      <div className="cut-stage">
        <video ref={cv} src={crowd.video} poster={crowd.src} preload="auto" aria-label={split(crowd.caption).title} {...video('crowd')} />
        <video ref={ev} poster={edit.src} aria-label={split(edit.caption).title} {...video('edit')} />
        {which === 'edit' && (
          <span className="cut-mark" aria-hidden>
            © Sathwik Naag
          </span>
        )}
        <button type="button" className="cut-hit" onClick={toggle} aria-label={quiet ? 'Turn the sound on' : playing ? 'Pause' : 'Play'} data-cursor>
          {wait ? (
            <span>Loading the edit</span>
          ) : quiet && playing ? (
            <span className="cut-sound">Tap for sound</span>
          ) : (
            !playing && !ended && !failed && <span>{started ? 'Resume' : 'Play the reaction'}</span>
          )}
        </button>
        {(ended || failed) && (
          <div className="cut-pop" role="group" aria-label="What to watch next">
            <div>
              <p className="cut-pop-title">{failed ? 'The edit didn’t load' : which === 'crowd' ? 'Now watch the actual edit' : 'That was the edit'}</p>
              <p className="cut-pop-sub">{failed ? 'Check your connection and try again.' : which === 'crowd' ? 'The same cut, without the audience.' : 'See it again, or go back to the crowd.'}</p>
              <div className="cut-pop-go">
                <button type="button" className="cut-btn" data-main onClick={() => show('edit')}>
                  {failed ? 'Try again' : which === 'crowd' ? 'Watch the edit' : 'Watch again'}
                </button>
                <button type="button" className="cut-btn" onClick={() => show('crowd')}>
                  {which === 'crowd' ? 'Replay the reaction' : 'Audience reaction'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="cut-line">
        <button type="button" className="cut-btn" onClick={() => (quiet ? sound(false) : sound(!muted))} aria-pressed={muted}>
          {muted ? 'Sound on' : 'Mute'}
        </button>
        <span className="text-sm tabular-nums opacity-75">
          {clock(time.at)} / {clock(time.of)}
        </span>
        <div
          ref={bar}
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
            seek((active()?.currentTime ?? 0) + d);
          }}
        >
          <span ref={fill} />
        </div>
      </div>

      <div className="cut-under">
        <button key={`${which}${started}`} type="button" className="cut-next" data-gone={ended || failed || undefined} onClick={() => show(which === 'crowd' ? 'edit' : 'crowd')} data-cursor>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={which === 'crowd' ? edit.src : crowd.src} alt="" draggable={false} />
          <span>
            <small>{which === 'crowd' ? 'Want it without the audience?' : 'Want the crowd back?'}</small>
            <b>{which === 'crowd' ? 'Watch the actual edit' : 'Watch the reaction'}</b>
          </span>
        </button>
        <p className="max-w-[52ch] leading-relaxed" aria-live="polite">
          <b>{now.title}.</b> <span className="opacity-80">{now.sub}</span>
        </p>
      </div>
    </div>
  );
}
