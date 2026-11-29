'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Icon } from './Icons';

type R = { slug: string; title: string; subtitle: string; file: string | null; preview: string | null };

export default function Resumes({ items, variant }: { items: R[]; variant: 'comic' | 'tech' }) {
  const [open, setOpen] = useState<R | null>(null);
  const [canEmbed, setCanEmbed] = useState(true);
  useEffect(() => {
    setCanEmbed(window.matchMedia('(min-width: 900px) and (hover: hover)').matches);
  }, []);
  useEffect(() => {
    if (!open) return;
    const l = (window as any).__lenis;
    l?.stop();
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    addEventListener('keydown', k);
    return () => {
      l?.start();
      removeEventListener('keydown', k);
    };
  }, [open]);

  const comic = variant === 'comic';
  return (
    <>
      {comic ? (
        <div className="flex flex-wrap items-end justify-center gap-x-10 gap-y-16 pt-10">
          {items.map((r, i) => (
            <FolderCard key={r.slug} r={r} i={i} onOpen={() => setOpen(r)} />
          ))}
        </div>
      ) : (
        <div className={`grid gap-6 ${items.length === 1 ? 'mx-auto max-w-3xl' : 'lg:grid-cols-2'}`}>
          {items.map((r, i) => (
            <TechCard key={r.slug} r={r} i={i} onOpen={() => setOpen(r)} />
          ))}
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[160] flex flex-col bg-black/85 p-3 backdrop-blur sm:p-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div
              className={`mx-auto flex h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl ${comic ? 'border-[3px] border-black bg-white' : 'border border-white/15 bg-[#0a0d16]'}`}
              initial={{ y: 40, scale: 0.97 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={`flex items-center justify-between gap-3 px-4 py-3 ${comic ? 'border-b-[3px] border-black bg-[#ffd23f] text-black' : 'border-b border-white/10 text-white'}`}>
                <div className={comic ? 'font-comic text-2xl tracking-wide' : 'font-mono text-sm'}>{open.title}</div>
                <div className="flex items-center gap-2">
                  {open.file && (
                    <>
                      <a href={open.file} target="_blank" rel="noreferrer" className={`hidden items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold sm:inline-flex ${comic ? 'border-2 border-black bg-white' : 'border border-white/15 hover:border-[#3b82f6]'}`}>
                        <Icon name="external" className="h-4 w-4" /> Open
                      </a>
                      <a href={open.file} download className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold ${comic ? 'border-2 border-black bg-[#2e86de] text-white' : 'bg-[#3b82f6] text-white'}`}>
                        <Icon name="download" className="h-4 w-4" /> Download
                      </a>
                    </>
                  )}
                  <button aria-label="Close" onClick={() => setOpen(null)} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-black/10">
                    <Icon name="close" className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-auto bg-neutral-200" data-lenis-prevent>
                {canEmbed && open.file ? (
                  <iframe src={`${open.file}#view=FitH&toolbar=0`} title={`${open.title} resume`} className="h-full w-full" />
                ) : (
                  open.preview && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={open.preview} alt={`${open.title} resume`} className="mx-auto w-full max-w-3xl" />
                  )
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ---------- tech world: a wide "file" card, page preview on the left, details + actions on the right ---------- */
function TechCard({ r, i, onOpen }: { r: R; i: number; onOpen: () => void }) {
  const tags = r.subtitle.split(/\s*[·,+]\s*/).filter(Boolean);
  const fileName = r.file?.split('/').pop();
  const num = String(i + 1).padStart(2, '0');
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ delay: i * 0.1, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] via-white/[0.02] to-transparent transition-colors duration-500 hover:border-[#3b82f6]/50"
    >
      {/* glow + oversized index, both brighten on hover */}
      <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#3b82f6]/10 blur-3xl transition-colors duration-500 group-hover:bg-[#3b82f6]/25" />
      <span aria-hidden className="pointer-events-none absolute -bottom-6 right-4 select-none font-mono text-[7rem] font-bold leading-none text-white/[0.03] transition-colors duration-500 group-hover:text-[#3b82f6]/[0.08] sm:text-[9rem]">
        {num}
      </span>

      <div className="relative grid grid-cols-[104px_1fr] gap-5 p-5 sm:grid-cols-[168px_1fr] sm:gap-7 sm:p-7">
        <button
          onClick={onOpen}
          className="relative block aspect-[1/1.294] w-full self-start overflow-hidden rounded-md bg-white shadow-[0_18px_40px_-12px_rgba(59,130,246,.35)] ring-1 ring-white/20 transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:-translate-y-1 group-hover:-rotate-2"
          aria-label={`Preview ${r.title} resume`}
          data-cursor
        >
          {r.preview && <Image src={r.preview} alt={`${r.title} resume, first page`} fill sizes="(max-width:640px) 104px, 168px" className="object-cover object-top" />}
          <span className="absolute inset-0 grid place-items-center bg-[#05060a]/70 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            <Icon name="eye" className="h-6 w-6 text-white" />
          </span>
        </button>

        <div className="flex min-w-0 flex-col">
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#7cc4ff]/80">{num} / resume</div>
          <h3 className="mt-2 font-sans text-xl font-semibold leading-tight text-white sm:text-3xl">{r.title}</h3>
          {tags.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <li key={t} className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-white/70 sm:text-[11px]">
                  {t}
                </li>
              ))}
            </ul>
          )}
          {fileName && (
            <div className="mt-4 hidden truncate font-mono text-[11px] text-white/35 sm:block">
              <span className="text-[#3b82f6]">$</span> {fileName}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2 sm:mt-auto sm:pt-5">
            <button
              onClick={onOpen}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 font-mono text-xs text-white transition-colors hover:border-[#3b82f6] hover:text-[#9fc6ff]"
            >
              <Icon name="eye" className="h-4 w-4" /> Preview
            </button>
            {r.file && (
              <a
                href={r.file}
                download
                aria-label={`Download ${r.title} resume`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3b82f6] px-3.5 py-2 font-mono text-xs font-semibold text-white transition-colors hover:bg-[#2f6fe0]"
              >
                <Icon name="download" className="h-4 w-4" /> Download PDF
              </a>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/* ---------- design world: each resume is a sheet sticking out of a comic file folder ---------- */
const FOLDER = [
  { back: '#2e86de', front: '#ffd23f', tab: '#ef3e36' },
  { back: '#ef3e36', front: '#19c3b1', tab: '#ffd23f' },
  { back: '#19c3b1', front: '#ffffff', tab: '#2e86de' },
  { back: '#ffd23f', front: '#2e86de', tab: '#ff5fa2' },
];

function FolderCard({ r, i, onOpen }: { r: R; i: number; onOpen: () => void }) {
  const c = FOLDER[i % FOLDER.length];
  const tilt = [-3, 3, -2, 2][i % 4];
  return (
    <motion.div
      className="group relative w-[min(88vw,380px)]"
      initial={{ opacity: 0, y: 80, rotate: tilt * 4 }}
      whileInView={{ opacity: 1, y: 0, rotate: tilt }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ type: 'spring', stiffness: 140, damping: 14, delay: i * 0.15 }}
      whileHover={{ rotate: 0, y: -6 }}
    >
      {/* FREE! sticker */}
      <motion.span
        className="absolute -right-5 -top-8 z-30 grid h-20 w-20 place-items-center"
        initial={{ scale: 0, rotate: -60 }}
        whileInView={{ scale: 1, rotate: 14 }}
        viewport={{ once: true }}
        transition={{ type: 'spring', stiffness: 260, damping: 10, delay: 0.45 + i * 0.15 }}
        aria-hidden
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
          <path d="M50 2 L58 22 L78 10 L76 32 L98 34 L82 50 L98 66 L76 68 L78 90 L58 78 L50 98 L42 78 L22 90 L24 68 L2 66 L18 50 L2 34 L24 32 L22 10 L42 22 Z" fill="#fff" stroke="#111" strokeWidth="4" />
        </svg>
        <span className="relative font-comic text-xl leading-none text-[#ef3e36]">FREE!</span>
      </motion.span>

      <button onClick={onOpen} className="relative block h-[430px] w-full text-left" aria-label={`Preview ${r.title} resume`} data-cursor>
        {/* folder back + tab */}
        <span className="absolute inset-x-0 bottom-0 top-6 rounded-2xl rounded-tl-none border-[3px] border-black shadow-[7px_7px_0_#111]" style={{ background: c.back }} />
        <span className="absolute left-0 top-0 h-8 w-[42%] rounded-t-xl border-[3px] border-b-0 border-black" style={{ background: c.back }} />
        <span className="absolute left-3 top-1.5 font-comic text-sm tracking-widest text-white">FILE No.{String(i + 1).padStart(2, '0')}</span>

        {/* the resume sheet: slides up when you reach for it */}
        <motion.span
          className="absolute left-[8%] top-[13%] block h-[74%] w-[84%] overflow-hidden border-[3px] border-black bg-white shadow-[4px_4px_0_rgba(0,0,0,.35)] transition-transform duration-500 ease-[cubic-bezier(.2,1.4,.4,1)] group-hover:-translate-y-16 group-hover:-rotate-3"
        >
          {r.preview && <Image src={r.preview} alt={`${r.title} resume, first page`} fill sizes="340px" className="object-cover object-top" />}
          <span className="absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent_0_3px,rgba(0,0,0,.025)_3px_4px)]" />
        </motion.span>

        {/* folder front pocket */}
        <span
          className="absolute inset-x-0 bottom-0 z-10 flex h-[46%] flex-col justify-between rounded-2xl border-[3px] border-black p-5"
          style={{ background: c.front, clipPath: 'polygon(0 14%, 62% 14%, 70% 0, 100% 0, 100% 100%, 0 100%)' }}
        >
          <span className="halftone pointer-events-none absolute inset-0 rounded-2xl text-black/10" />
          <span className="relative mt-6 block">
            <span className="block font-comic text-[2.1rem] leading-[0.95] tracking-wide text-black">{r.title}</span>
            <span className="mt-1 block font-grotesk text-sm font-bold text-black/75">{r.subtitle}</span>
          </span>
          <span className="relative flex items-center justify-between">
            <span className="rotate-[-6deg] rounded border-[3px] px-2 py-0.5 font-comic text-lg tracking-widest" style={{ borderColor: '#ef3e36', color: '#ef3e36', background: 'rgba(255,255,255,.8)' }}>
              RESUME
            </span>
            <span className="inline-flex items-center gap-1.5 font-comic text-lg tracking-wide text-black">
              <Icon name="eye" className="h-5 w-5" /> PEEK
            </span>
          </span>
        </span>
      </button>

      {r.file && (
        <a
          href={r.file}
          download
          className="comic-btn relative z-20 mx-auto -mt-4 flex w-fit items-center gap-2 rounded-xl bg-black px-5 py-2.5 font-comic text-xl tracking-wide text-[#ffd23f]"
        >
          <Icon name="download" className="h-5 w-5" /> DOWNLOAD
        </a>
      )}
    </motion.div>
  );
}
