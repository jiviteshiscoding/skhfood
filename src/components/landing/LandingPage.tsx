import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowRight, ArrowUpRight, ChevronRight, FileBadge, Gauge, Map as MapIcon, QrCode, Search, ShieldAlert, Sparkles, WifiOff, Workflow } from 'lucide-react';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { ROLES } from '../../lib/roles';
import { traceService } from '../../services/traceService';
import { useBackendState } from '../../lib/backendState';
import { CountUp } from '../common/CountUp';
import { WheatCanvas } from './WheatCanvas';

interface LandingPageProps {
  onSelectBatch: (batchId: string) => void;
  onViewAllBatches: () => void;
  onOpenOffline: () => void;
}

const FEATURED = [
  {
    batchId: 'BIS-2026-092',
    name: 'Whole wheat farm biscuits',
    origin: 'Kopargaon and Pravara farms, Maharashtra',
    score: 92,
    description: 'Sharbati wheat, organic cane sugar and dairy fats, merged from three farms and traceable to each one.',
  },
  {
    batchId: 'WHT-MH-2026-001',
    name: 'Organic Sharbati wheat',
    origin: 'Kopargaon Organic Growers FPO, Ahmednagar',
    score: 98,
    description: 'A single harvest lot, held in solar storage unit #04 on the Shirdi highway.',
  },
  {
    batchId: 'ORG-APL-2026-044',
    name: 'Himachal royal apples',
    origin: 'High-altitude orchards, Himachal Pradesh',
    score: 97,
    description: 'From orchard to a solar cold vault in Shimla, with every handoff signed.',
  },
];

/** Live scores by batch ID; the figures above stand in until the database answers. */
type Scores = Record<string, number>;

const WORDMARK = 'FARMTRACER'.split('');

const HeroHeadline: React.FC = () => {
  const { language, t } = useLanguage();
  if (language !== 'en') {
    return <h1 className="text-[1.75rem] font-normal leading-snug sm:text-3xl">{t.heroHeadline}</h1>;
  }
  return (
    <h1 className="text-[clamp(2.3rem,3.7vw,3.3rem)] font-normal leading-[1.02] tracking-[-0.04em]">
      <span className="block">From harvest</span>
      <span className="block whitespace-nowrap pl-[0.9em]">to your hands</span>
    </h1>
  );
};

const Hero: React.FC<LandingPageProps & { scores: Scores }> = ({ onSelectBatch, onViewAllBatches, scores }) => {
  const live = useBackendState() === 'live';
  const count = Object.keys(scores).length;
  const { setScannerOpen, setLoginModalOpen } = useAuthRole();
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const wordmarkY = useTransform(scrollYProgress, [0, 1], ['0%', '55%']);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = query.trim().toUpperCase();
    if (!id) {
      setError(true);
      inputRef.current?.focus();
      return;
    }
    onSelectBatch(id);
  };

  return (
    <section
      ref={heroRef}
      className="ft-hero relative isolate -mt-[4.75rem] flex flex-col overflow-hidden rounded-[1.75rem] border border-white/60 sm:rounded-[2.25rem] lg:h-[max(41rem,min(calc(100svh-1.5rem),54rem))]"
    >
      <motion.div
        aria-hidden="true"
        style={{ y: wordmarkY }}
        className="pointer-events-none absolute inset-x-0 top-[5.5rem] -z-10 flex justify-center px-[1.5%] lg:top-[15%]"
      >
        {WORDMARK.map((letter, i) => (
          <span key={i} className="ft-hero-letter ft-ghost text-[14.6cqw]" style={{ animationDelay: `${120 + i * 55}ms` }}>
            {letter}
          </span>
        ))}
      </motion.div>

      <WheatCanvas className="absolute inset-x-0 top-0 -z-10 h-[27rem] w-full max-lg:[mask-image:linear-gradient(#000_76%,transparent)] sm:h-[31rem] lg:h-full" />

      <div className="flex flex-1 flex-col justify-end gap-6 px-4 pb-4 pt-[23.5rem] sm:px-7 sm:pb-7 sm:pt-[27rem] lg:flex-row lg:items-end lg:justify-between lg:gap-8 lg:pt-24">
        <div className="ft-rise w-full max-w-[27rem] lg:max-w-[25rem]" style={{ animationDelay: '260ms' }}>
          <HeroHeadline />
          <p className="mt-4 max-w-[38ch] text-[0.95rem] leading-relaxed text-slate-800">{t.heroSubheadline}</p>

          <form onSubmit={submit} className="mt-6" noValidate>
            <div className="flex items-center rounded-full bg-white p-1.5 pl-5 shadow-md transition-shadow focus-within:ring-4 focus-within:ring-emerald-500/25">
              <Search className="size-4 shrink-0 text-slate-500" />
              <input
                id="hero-batch-search-input"
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setError(false);
                }}
                aria-label="Batch ID"
                aria-invalid={error}
                aria-describedby={error ? 'hero-search-error' : undefined}
                placeholder={t.heroSearchPlaceholder}
                autoCapitalize="characters"
                autoComplete="off"
                enterKeyHint="search"
                className="h-11 min-w-0 flex-1 bg-transparent px-3 text-sm uppercase placeholder:normal-case placeholder:text-slate-500 focus:outline-none"
              />
              <button
                id="hero-trace-btn"
                className="group flex h-11 shrink-0 items-center gap-3 rounded-full bg-emerald-600 pl-5 pr-1.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
              >
                {t.dockTrace}
                <span className="grid size-8 place-items-center rounded-full bg-sun-400 text-slate-900 transition-transform duration-300 group-hover:translate-x-0.5">
                  <ArrowRight className="size-4" />
                </span>
              </button>
            </div>
            {error && (
              <p id="hero-search-error" role="alert" className="mt-2 pl-5 text-sm text-rose-800">
                Enter the batch ID printed under the QR code, or scan it.
              </p>
            )}
          </form>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              id="hero-scan-camera-btn"
              onClick={() => setScannerOpen(true)}
              className="flex h-11 items-center gap-2 rounded-full bg-white/75 px-5 text-sm font-medium transition-colors hover:bg-white"
            >
              <QrCode className="size-4" />
              {t.navScan}
            </button>
            <button
              onClick={() => onSelectBatch('BIS-2026-092')}
              className="h-11 rounded-full px-4 text-sm underline decoration-slate-900/30 underline-offset-4 transition-colors hover:decoration-slate-900"
            >
              Try a sample
            </button>
          </div>
        </div>

        {/* Cards */}
        <div className="flex min-w-0 flex-col items-end gap-4 lg:gap-6">
          <button
            onClick={() => setLoginModalOpen(true)}
            className="ft-rise ft-glass hidden items-center gap-3 rounded-full py-1.5 pl-1.5 pr-5 text-sm lg:flex"
            style={{ animationDelay: '620ms' }}
          >
            <span className="flex -space-x-2.5">
              {ROLES.slice(0, 5).map(({ role, icon: Icon }) => (
                <span key={role} className="grid size-9 place-items-center rounded-full border-2 border-[#eef3ec] bg-white text-emerald-700">
                  <Icon className="size-4" />
                </span>
              ))}
            </span>
            Eight roles, one ledger
          </button>

          <div className="ft-rail -mx-4 flex max-w-[calc(100%+2rem)] snap-x snap-mandatory items-end gap-3 self-stretch px-4 pt-1 sm:-mx-7 sm:max-w-[calc(100%+3.5rem)] sm:px-7 lg:mx-0 lg:max-w-none lg:self-auto lg:overflow-visible lg:px-0">
            <button
              onClick={() => onSelectBatch('APL-KSH-109')}
              className="ft-rise ft-glass ft-hero-card group h-40 w-60 shrink-0 snap-center rounded-[1.6rem] p-4 text-left lg:w-56 lg:backdrop-blur-md xl:w-64"
              style={{ animationDelay: '460ms' }}
            >
              <CardArrow />
              <span className="absolute bottom-4 left-4 right-5">
                <span className="mb-2 inline-block rounded-full border border-white/90 px-2.5 py-0.5 text-xs">Recall alert</span>
                <span className="block text-lg leading-snug">See what a flagged lot looks like</span>
              </span>
            </button>

            <button
              onClick={onViewAllBatches}
              className="ft-rise ft-hero-card group h-52 w-52 shrink-0 snap-center text-left xl:w-56"
              style={{ animationDelay: '540ms' }}
            >
              <NotchedCard />
              <span className="absolute left-4 top-4 size-11 rounded-full bg-[radial-gradient(circle_at_32%_28%,#fffbe0_0%,#fcd34d_38%,#d99a0b_74%,#6aa83a_120%)]" />
              <span className="absolute right-3 top-[4.1rem] grid size-10 place-items-center rounded-full bg-slate-50 text-emerald-700 transition-transform duration-300 group-hover:rotate-45">
                <ArrowUpRight className="size-4" />
              </span>
              <span className="absolute inset-x-4 bottom-4">
                <span className="block text-3xl font-normal tracking-tight">
                  <CountUp value={count || 8} />
                </span>
                <span className="mt-1 block text-sm leading-snug text-slate-600">{live ? 'batches live on the ledger' : 'sample batches to explore'}</span>
              </span>
            </button>

            <button
              onClick={() => onSelectBatch('BIS-2026-092')}
              className="ft-rise ft-glass ft-hero-card group h-40 w-60 shrink-0 snap-center rounded-[1.6rem] p-4 text-left lg:w-52 lg:backdrop-blur-md xl:w-60"
              style={{ animationDelay: '620ms' }}
            >
              <CardArrow />
              <span className="absolute bottom-4 left-4 right-4">
                <span className="block text-6xl font-light tracking-[-0.06em]">
                  <CountUp value={scores['BIS-2026-092'] ?? 92} />
                  <span className="text-2xl tracking-normal">/100</span>
                </span>
                <span className="mt-1.5 block text-sm leading-snug">Trace score for these biscuits</span>
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

const CardArrow: React.FC = () => (
  <span className="absolute right-3 top-3 grid size-9 place-items-center rounded-full border border-white/80 transition-[background-color,rotate] duration-300 group-hover:rotate-45 group-hover:bg-white">
    <ArrowUpRight className="size-4" />
  </span>
);

/** Folder-tab silhouette from the reference: a card with its top-right corner stepped down. */
const NotchedCard: React.FC = () => (
  <svg viewBox="0 0 208 208" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full drop-shadow-[0_18px_24px_rgb(70_56_24/0.22)]">
    <path
      d="M26 0H92c14 0 21 8 24 20l4 14c3 12 10 18 24 18h38c16 0 26 10 26 26v104c0 16-10 26-26 26H26c-16 0-26-10-26-26V26C0 10 10 0 26 0Z"
      fill="white"
      fillOpacity="0.95"
    />
  </svg>
);

const Featured: React.FC<LandingPageProps & { scores: Scores }> = ({ onSelectBatch, onViewAllBatches, scores }) => (
  <section aria-labelledby="featured-heading">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 px-1 sm:px-3">
      <h2 id="featured-heading" className="text-3xl font-normal sm:text-4xl">
        Pick a product, follow it home
      </h2>
      <button onClick={onViewAllBatches} className="flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-medium transition-colors hover:bg-emerald-600 hover:text-white">
        All sample batches
        <ArrowRight className="size-4" />
      </button>
    </div>
    <ul className="ft-surface overflow-hidden rounded-[1.75rem]">
      {FEATURED.map((product) => (
        <li key={product.batchId} className="border-b border-slate-200 last:border-0">
          <button
            onClick={() => onSelectBatch(product.batchId)}
            className="ft-ledger-row group grid w-full grid-cols-[1fr_auto] items-center gap-x-5 gap-y-2 px-5 py-6 text-left sm:px-8 lg:grid-cols-[1.15fr_1.3fr_auto_auto] lg:gap-x-10 lg:py-8"
          >
            <span>
              <span className="block text-xl tracking-[-0.02em] transition-transform duration-500 ease-glide group-hover:translate-x-1.5 sm:text-2xl">
                {product.name}
              </span>
              <span className="mt-1 block text-sm opacity-75">{product.batchId}</span>
            </span>
            <span className="col-span-2 row-start-2 text-sm leading-relaxed opacity-85 lg:col-span-1 lg:row-start-auto">
              {product.description}
              <span className="mt-1 block opacity-80">{product.origin}</span>
            </span>
            <span className="text-right text-4xl font-light tracking-[-0.05em] sm:text-5xl">
              <CountUp value={scores[product.batchId] ?? product.score} />
              <span className="text-base tracking-normal opacity-70">/100</span>
            </span>
            <span className="hidden size-12 place-items-center rounded-full bg-slate-100 text-emerald-700 transition-transform duration-500 ease-glide group-hover:rotate-45 lg:grid">
              <ArrowUpRight className="size-5" />
            </span>
          </button>
        </li>
      ))}
    </ul>
  </section>
);

/** Three proofs, each shown as the thing it measures. */
const Proofs: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.35 });
  return (
    <section ref={ref} data-seen={seen} className="ft-proofs grid gap-3 lg:grid-cols-[1.25fr_1fr_1fr]" aria-label="What gets measured">
      <article className="ft-sky flex min-h-80 flex-col justify-between rounded-[1.75rem] p-6 sm:p-8">
        <div>
          <h3 className="text-2xl font-normal sm:text-3xl">Storage that runs on sun and still stays in range</h3>
          <p className="mt-3 max-w-[44ch] text-sm leading-relaxed text-slate-800">
            Solar vaults report temperature, humidity and battery reserve. The safe band is set per crop, so a reading means something.
          </p>
        </div>
        <div className="mt-8" aria-hidden="true">
          <div className="relative h-12 rounded-full bg-white/50">
            <span className="ft-proof-band absolute inset-y-0 left-[42%] w-[24%] rounded-full bg-emerald-600" />
            <span className="ft-proof-marker absolute top-1/2 h-16 w-1.5 -translate-y-1/2 rounded-full bg-slate-900" />
          </div>
          <div className="mt-4 flex justify-between text-sm">
            <span>0°C</span>
            <span>Safe for wheat, 15 to 23°C</span>
            <span>35°C</span>
          </div>
        </div>
      </article>

      <article className="ft-surface flex min-h-80 flex-col justify-between rounded-[1.75rem] p-6 sm:p-8">
        <div>
          <h3 className="text-2xl font-normal">No gap between trucks</h3>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Each reefer leg is logged against the last. A break in the cold chain raises an alert, not a footnote.
          </p>
        </div>
        <svg viewBox="0 0 280 110" className="mt-6 w-full overflow-visible" aria-hidden="true">
          <path d="M8 88C60 88 50 22 104 22s40 58 92 58 30-52 76-52" fill="none" stroke="var(--color-slate-200)" strokeWidth="6" strokeLinecap="round" />
          <path
            className="ft-proof-route"
            pathLength={1}
            d="M8 88C60 88 50 22 104 22s40 58 92 58 30-52 76-52"
            fill="none"
            stroke="var(--color-emerald-600)"
            strokeWidth="6"
            strokeLinecap="round"
          />
          {[
            [8, 88],
            [104, 22],
            [196, 80],
            [272, 28],
          ].map(([cx, cy]) => (
            <circle key={cx} cx={cx} cy={cy} r="8" fill="white" stroke="var(--color-emerald-600)" strokeWidth="4" />
          ))}
        </svg>
      </article>

      <article className="flex min-h-80 flex-col justify-between rounded-[1.75rem] bg-sun-400 p-6 sm:p-8">
        <div>
          <h3 className="text-2xl font-normal">A score that shows its working</h3>
          <p className="mt-3 text-sm leading-relaxed">
            Handoffs, evidence, quality and freshness add up. Contamination and expiry take away.
          </p>
        </div>
        <div className="mt-6 flex h-28 items-end gap-2" aria-hidden="true">
          {[96, 88, 92, 84, 100, 78, 94].map((height, i) => (
            <span
              key={i}
              className="ft-proof-bar flex-1 rounded-full bg-slate-900"
              style={{ height: `${height}%`, transitionDelay: `${i * 70}ms`, opacity: 0.45 + i * 0.09 }}
            />
          ))}
          <span className="ft-proof-bar flex-1 rounded-full bg-rose-600" style={{ height: '22%', transitionDelay: '520ms' }} />
        </div>
      </article>
    </section>
  );
};

/** The chain of custody, drawn as you scroll past it. */
const FEATURES = [
  { title: 'Ingredient graph', text: 'Follow biscuits back to the wheat, sugar and dairy lots inside them.', icon: Workflow, to: 'ingredients' },
  { title: 'Route map', text: 'Every handoff on a map, with the distance between stops.', icon: MapIcon, to: 'map' },
  { title: 'AI risk checks', text: 'Storage, expiry and contamination, checked and explained.', icon: Sparkles, to: 'ai' },
  { title: '100-point score', text: 'Seven checks you can open and add up yourself.', icon: Gauge, to: 'score' },
  { title: 'Certificates', text: 'Lab tests and origin papers, attached to the batch.', icon: FileBadge, to: 'certificates' },
  { title: 'Scan a QR code', text: 'Camera, photo or typed ID. No account needed.', icon: QrCode, to: 'scan' },
  { title: 'Works offline', text: 'Record in the field without signal. It syncs later.', icon: WifiOff, to: 'offline' },
  { title: 'Recalls and alerts', text: 'See what a withdrawn lot looks like to a shopper.', icon: ShieldAlert, to: 'recall' },
] as const;

/** Everything the platform does. Each tile opens the real thing. */
const Features: React.FC<LandingPageProps> = ({ onSelectBatch, onOpenOffline }) => {
  const { setScannerOpen } = useAuthRole();
  const open = (to: (typeof FEATURES)[number]['to']) => {
    if (to === 'scan') setScannerOpen(true);
    else if (to === 'offline') onOpenOffline();
    else if (to === 'recall') onSelectBatch('APL-KSH-109');
    else window.location.hash = `#trace/BIS-2026-092/${to}`;
  };
  return (
    <section aria-labelledby="features-heading">
      <h2 id="features-heading" className="mb-5 px-1 text-3xl font-normal sm:px-3 sm:text-4xl">
        Open any of it
      </h2>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {FEATURES.map(({ title, text, icon: Icon, to }, i) => (
          <li key={title}>
            <button
              onClick={() => open(to)}
              className={`group flex h-full min-h-48 w-full flex-col rounded-[1.75rem] p-5 text-left transition-[translate,background-color] duration-500 ease-glide hover:-translate-y-1 sm:p-6 ${
                i === 0 ? 'bg-sun-400' : i === 5 ? 'bg-slate-900 text-white' : i === 2 || i === 7 ? 'bg-sky-100' : 'bg-white'
              }`}
            >
              <Icon className="size-7 transition-transform duration-500 ease-glide group-hover:-rotate-6 group-hover:scale-110" />
              <span className="mt-auto block pt-8 text-lg font-medium leading-tight">{title}</span>
              <span className="mt-1.5 block text-sm leading-snug opacity-80">{text}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

const Chain: React.FC = () => {
  const { setLoginModalOpen, setRegisterModalOpen } = useAuthRole();
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 60%'] });
  const drawn = useSpring(scrollYProgress, { stiffness: 120, damping: 28, restDelta: 0.001 });
  const holders = ROLES.slice(0, 6);
  const overseers = ROLES.slice(6);

  return (
    <section className="ft-surface rounded-[1.75rem] p-5 sm:p-8 lg:p-10" aria-labelledby="chain-heading">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 id="chain-heading" className="text-3xl font-normal sm:text-4xl">
            Six pairs of hands, one unbroken line
          </h2>
          <p className="mt-3 max-w-[58ch] text-sm leading-relaxed text-slate-600">
            Everyone who touches the food signs for it. Pick your place in the chain to open that workspace. Tracing a product never
            needs an account.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            id="landing-stakeholder-login-btn"
            onClick={() => setLoginModalOpen(true)}
            className="h-12 rounded-full bg-emerald-600 px-6 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
          >
            Stakeholder login
          </button>
          <button
            id="landing-stakeholder-register-btn"
            onClick={() => setRegisterModalOpen(true)}
            className="h-12 rounded-full bg-slate-100 px-6 text-sm font-medium transition-colors hover:bg-slate-200"
          >
            Register organisation
          </button>
        </div>
      </div>

      <ol ref={ref} className="relative mt-9 grid gap-1 lg:grid-cols-6 lg:gap-0">
        <span aria-hidden="true" className="absolute bottom-10 left-6 top-6 w-0.5 bg-slate-200 lg:bottom-auto lg:left-6 lg:right-[calc(16.66%-1.5rem)] lg:top-6 lg:h-0.5 lg:w-auto" />
        <motion.span
          aria-hidden="true"
          style={{ scaleY: drawn }}
          className="absolute bottom-10 left-6 top-6 w-0.5 origin-top bg-emerald-600 lg:hidden"
        />
        <motion.span
          aria-hidden="true"
          style={{ scaleX: drawn }}
          className="absolute left-6 right-[calc(16.66%-1.5rem)] top-6 hidden h-0.5 origin-left bg-emerald-600 lg:block"
        />
        {holders.map(({ role, title, purpose, icon: Icon }) => (
          <li key={role}>
            <button
              onClick={() => setLoginModalOpen(true)}
              className="group relative flex w-full items-start gap-4 rounded-3xl py-2 text-left lg:flex-col lg:py-0 lg:pr-5"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-emerald-600 bg-white text-emerald-700 transition-colors duration-300 group-hover:bg-emerald-600 group-hover:text-white">
                <Icon className="size-5" />
              </span>
              <span className="pt-0.5 lg:pt-0">
                <span className="block font-medium">{title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-slate-600">{purpose}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-7 grid gap-3 sm:grid-cols-2">
        {overseers.map(({ role, title, purpose, icon: Icon }) => (
          <button
            key={role}
            onClick={() => setLoginModalOpen(true)}
            className="group flex items-center gap-4 rounded-3xl bg-slate-100/80 p-4 text-left transition-colors hover:bg-emerald-50 sm:px-5"
          >
            <Icon className="size-5 shrink-0 text-emerald-700" />
            <span className="flex-1">
              <span className="block font-medium">{title}</span>
              <span className="block text-sm text-slate-600">{purpose}</span>
            </span>
            <ChevronRight className="size-5 text-slate-500 transition-transform group-hover:translate-x-1" />
          </button>
        ))}
      </div>
    </section>
  );
};

export const LandingPage: React.FC<LandingPageProps> = (props) => {
  const [scores, setScores] = useState<Scores>({});

  useEffect(() => {
    let stale = false;
    traceService.getAllBatches().then((all) => {
      if (!stale) setScores(Object.fromEntries(all.map((b) => [b.batchId, b.scoreBreakdown.totalScore])));
    });
    return () => {
      stale = true;
    };
  }, []);

  return (
    <div className="space-y-10 sm:space-y-14">
      <Hero {...props} scores={scores} />
      <Featured {...props} scores={scores} />
      <Features {...props} />
      <Proofs />
      <Chain />
    </div>
  );
};
