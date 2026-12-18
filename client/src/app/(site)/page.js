import Link from 'next/link';
import Magnetic from '@/components/ui/Magnetic';
import TiltCard from '@/components/ui/TiltCard';

const REPO = 'https://github.com/SmithKadu09/terrapulse';

const FACTS = [
  ['33', 'districts'],
  ['24', 'years of monthly rainfall'],
  ['1,383', 'radar scenes read'],
  ['7', 'years of flood labels'],
];

const PARTS = [
  { href: '/map', title: 'Map', text: 'Any month from 2000 to 2023, for flood or drought, district by district.' },
  { href: '/history', title: 'History', text: 'How one district\u2019s flood scores, rainfall deficit and vegetation changed across the years.' },
  { href: '/analyses', title: 'Analyse', text: 'Run a flood or drought reading for a district and see which inputs drove it.' },
  { href: '/assistant', title: 'Analyst', text: 'Ask in plain language. Facts are looked up from the data first, then a small local model writes the explanation.' },
  { href: '/reports', title: 'Reports', text: 'A PDF for one district with the charts, how to read them, and the limits.' },
];

export default function Home() {
  return (
    <>
      <section className="mx-auto grid max-w-6xl gap-10 px-4 pb-14 pt-10 md:grid-cols-[1.15fr_0.85fr] md:items-center md:pt-16">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-brand">
            Independent project &middot; Assam, 2000-2023
          </p>
          <h1 className="mt-3 font-serif text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Flood and drought signals for Assam&apos;s 33 districts
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-2">
            Radar, rainfall, terrain and vegetation data from free satellite sources, combined into
            district-level indicators you can compare month by month.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Magnetic>
              <Link
                href="/map"
                className="inline-flex rounded-md bg-brand px-6 py-3 text-base font-semibold text-white hover:bg-brand-ink"
              >
                Open the map
              </Link>
            </Magnetic>
            <a
              href={`${REPO}/blob/main/docs/methodology.md`}
              className="text-base font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand"
            >
              How it is built
            </a>
          </div>
        </div>

        <TiltCard className="rounded-lg border border-line bg-surface p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Example reading</p>
          <h2 className="mt-1 font-serif text-2xl font-semibold">Dibrugarh, July 2020</h2>
          <dl className="mt-4 divide-y divide-line text-sm">
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt>Unusual flooding score</dt>
              <dd className="tabular-nums">
                <span className="font-serif text-2xl font-semibold">81</span>
                <span className="text-muted"> of 100, very high</span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt>Structural flood-proneness</dt>
              <dd className="tabular-nums">
                <span className="font-serif text-2xl font-semibold">95</span>
                <span className="text-muted"> of 100</span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt>Rainfall, 3 months (SPI-3)</dt>
              <dd className="tabular-nums">
                <span className="font-serif text-2xl font-semibold">+0.79</span>
                <span className="text-muted"> near normal</span>
              </dd>
            </div>
          </dl>
          <p className="mt-4 rounded bg-warn-bg px-3 py-2 text-xs leading-relaxed text-warn">
            The flood model was trained on this period, so the figure is optimistic. Scores are relative, not
            probabilities.
          </p>
        </TiltCard>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 md:grid-cols-4">
          {FACTS.map(([n, l]) => (
            <div key={l}>
              <p className="font-serif text-4xl font-semibold tabular-nums">{n}</p>
              <p className="mt-1 text-sm text-ink-2">{l}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="font-serif text-3xl font-semibold">What is inside</h2>
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {PARTS.map((p) => (
            <li key={p.href}>
              <Link
                href={p.href}
                className="group flex flex-col gap-1 py-4 hover:bg-surface sm:flex-row sm:items-baseline sm:gap-6"
              >
                <span className="font-semibold sm:w-28 sm:shrink-0">{p.title}</span>
                <span className="flex-1 text-ink-2">{p.text}</span>
                <span aria-hidden="true" className="hidden text-brand transition-transform group-hover:translate-x-1 sm:inline">&rarr;</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-2">
          <div>
            <h2 className="font-serif text-3xl font-semibold">How far to trust it</h2>
            <p className="mt-4 leading-relaxed text-ink-2">
              The flood models were tested by leaving one year out and predicting it from the other six. For
              unusual flooding the ROC-AUC is 0.741, against 0.526 for a baseline that only knows each
              district&apos;s flood history. That is a moderate result from seven years of labels, not a strong one.
            </p>
            <p className="mt-4 leading-relaxed text-ink-2">
              Drought indicators are computed directly from rainfall and vegetation data. They pick out 2021 as the
              driest monsoon on record, which matches the 22% rainfall shortfall reported from IMD data for Assam
              that year.
            </p>
          </div>
          <div>
            <h3 className="font-semibold">Limits you should know about</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-2">
              <li>Flood scores are relative, not calibrated probabilities.</li>
              <li>Results for 2017-2023 are in-sample, and results before 2017 cannot be verified.</li>
              <li>Vegetation data is unavailable in June-August because of monsoon cloud.</li>
              <li>This is a record of past conditions. It does not forecast floods or droughts.</li>
            </ul>
            <p className="mt-5">
              <a
                href={`${REPO}/blob/main/docs/methodology.md`}
                className="font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand"
              >
                Read the full method and limitations
              </a>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}