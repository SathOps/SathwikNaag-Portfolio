import type { Folder } from '@/lib/content';
import GroupView from '@/components/groups/GroupView';
import Piece from '@/components/groups/Piece';
import Reveal from '@/components/ui/Reveal';
import Decor from './Decor';

type Group = Folder['groups'][number];
const Label = ({ g }: { g: Group }) => (
  <>
    <h3 className="text-base font-bold leading-snug sm:text-lg">{g.title}</h3>
    {g.note && <p className="mt-0.5 text-sm opacity-85">{g.note}</p>}
  </>
);

/** An unnumbered section after the last issue: small pieces beside the title, long prints across the full width below. */
export default function ExtraStrip({ f }: { f: Folder }) {
  const groups = f.groups
    .filter((g) => g.showIn !== 'full')
    .map((g) => ({ ...g, items: g.items.filter((m) => m.preview !== false) }))
    .filter((g) => g.items.length > 0);
  const tiles = groups.filter((g) => g.kind !== 'panorama');
  const wide = groups.filter((g) => g.kind === 'panorama');
  return (
    <section
      id={f.slug}
      className="folder relative overflow-hidden"
      data-layout={f.layout}
      style={{ ['--bg' as any]: f.palette.bg, ['--ink' as any]: f.palette.ink, ['--accent' as any]: f.palette.accent, ['--accent2' as any]: f.palette.accent2 }}
    >
      <Decor layout={f.layout} />
      <div className="relative mx-auto max-w-[1240px] px-5 pb-32 pt-16 sm:px-12 sm:pt-24">
        <div className="flex flex-col gap-y-12 lg:flex-row lg:items-center lg:gap-x-12">
          <Reveal className="relative z-10 lg:w-[31%] lg:shrink-0">
            <h2 className="f-title text-[clamp(2.6rem,6vw,5.4rem)] leading-[0.95]">{f.name}</h2>
            <p className="mt-5 max-w-xl text-base leading-relaxed opacity-90">{f.description}</p>
          </Reveal>
          <Reveal className="min-w-0 flex-1">
            <div className="flex flex-col gap-y-14 lg:flex-row lg:gap-x-10">
              {tiles.map((g) => {
                const m = g.items[0];
                const deck = g.items.length > 1;
                return (
                  // a single piece sits beside its label on phones, above it on desktop
                  <div key={g.title} className={`min-w-0 lg:basis-0 ${deck ? '' : 'grid grid-cols-[3fr_2fr] items-end gap-5 lg:block'}`} style={{ flexGrow: m.w / m.h }}>
                    <div className="lit">
                      {deck ? <GroupView g={g} layout={f.layout} /> : <Piece m={m} list={g.items} index={0} caption={false} sizes="(max-width: 1024px) 60vw, 320px" />}
                    </div>
                    <div className={deck ? 'mt-1' : 'lg:mt-10'}>
                      <Label g={g} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Reveal>
        </div>
        {wide.map((g) => (
          <Reveal key={g.title} className="mt-16 lg:mt-20">
            <div className="mb-6">
              <Label g={g} />
            </div>
            <div className="lit lit-wide">
              <GroupView g={g} layout={f.layout} />
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
