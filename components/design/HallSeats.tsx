'use client';
import { useEffect, useRef } from 'react';

/**
 * The auditorium at the foot of the Reel theme: rows of seats with a crowd, drawn in 3D (hallScene.ts).
 * three.js loads only when the rows are about to be seen; the crowd cheers once on arrival.
 */
export default function HallSeats() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    let gone = false, seen = false, loading = false, cheered = false;
    let hall: ReturnType<typeof import('./hallScene').createHallScene> | undefined;
    const canvas = document.createElement('canvas');
    const update = (ratio: number) => {
      seen = ratio > 0;
      if (!hall) return;
      if (seen) hall.play();
      else hall.stop();
      if (ratio > 0.6 && !cheered) {
        cheered = true;
        hall.cheer();
      }
    };
    let ratio = 0;
    const load = async () => {
      loading = true;
      const { createHallScene } = await import('./hallScene');
      if (gone) return;
      box.append(canvas);
      try {
        hall = createHallScene(canvas, matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch {
        canvas.remove(); // no WebGL: the hall just stays dark
        return;
      }
      canvas.dataset.on = '';
      update(ratio);
    };
    const near = new IntersectionObserver(([e]) => e.isIntersecting && !loading && load(), { rootMargin: '800px 0px' });
    const view = new IntersectionObserver(([e]) => update((ratio = e.intersectionRatio)), { threshold: [0, 0.01, 0.65] });
    near.observe(box);
    view.observe(box);
    return () => {
      gone = true;
      near.disconnect();
      view.disconnect();
      hall?.dispose();
      canvas.remove();
    };
  }, []);
  return <div ref={ref} className="hall-seats" />;
}
