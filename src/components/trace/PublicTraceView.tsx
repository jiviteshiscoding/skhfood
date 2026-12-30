import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, FileBadge, Gauge, LayoutGrid, Map, MessageSquare, QrCode, Route, ShieldAlert, Sparkles, ThermometerSun, Workflow } from 'lucide-react';
import type { Batch, LineageLink, LineageNode } from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';
import { traceService } from '../../services/traceService';
import { SupplyChainRouteMap } from '../../lib/views';
import { shortDate, verdict } from '../../lib/journey';
import { AIInsightsPanel } from '../ai/AIInsightsPanel';
import { CountUp } from '../common/CountUp';
import { PillTabs } from '../common/PillTabs';
import { ScoreRing } from '../common/ScoreRing';
import { BatchQRModal } from '../operations/BatchQRModal';
import { BatchDetailDrawer } from './BatchDetailDrawer';
import { DemoScenarioBar } from './DemoScenarioBar';
import { JourneySteps } from './JourneySteps';
import { LineageDAGGraph } from './LineageDAGGraph';
import { OverviewPanel } from './OverviewPanel';
import { ProofPanel } from './ProofPanel';
import { StoragePanel } from './StoragePanel';

export type TraceTab = 'overview' | 'journey' | 'map' | 'ingredients' | 'storage' | 'score' | 'ai' | 'certificates' | 'reviews';

/** Tab names used by links and QR codes from earlier versions. */
const OLD_NAMES: Record<string, TraceTab> = { timeline: 'journey', lineage: 'ingredients', graph: 'ingredients', proof: 'certificates', feedback: 'reviews' };
const TABS: TraceTab[] = ['overview', 'journey', 'map', 'ingredients', 'storage', 'score', 'ai', 'certificates', 'reviews'];

const readTab = (): TraceTab => {
  const name = window.location.hash.split('/')[2] ?? '';
  return OLD_NAMES[name] ?? TABS.find((id) => id === name) ?? 'overview';
};

const TONES = {
  good: { box: 'bg-emerald-700 text-white', icon: CheckCircle2 },
  warn: { box: 'bg-sun-400 text-slate-900', icon: AlertTriangle },
  bad: { box: 'bg-rose-700 text-white', icon: ShieldAlert },
};

interface PublicTraceViewProps {
  batch: Batch;
  onSelectBatch: (batchId: string) => void;
}

export const PublicTraceView: React.FC<PublicTraceViewProps> = ({ batch: initialBatch, onSelectBatch }) => {
  const { t } = useLanguage();
  const [batch, setBatch] = useState(initialBatch);
  const [tab, setTab] = useState(readTab);
  const [graph, setGraph] = useState<{ nodes: LineageNode[]; links: LineageLink[] } | null>(null);
  const [parents, setParents] = useState<Batch[]>([]);
  const [selectedNode, setSelectedNode] = useState<LineageNode | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  useEffect(() => {
    const onHashChange = () => window.location.hash.startsWith('#trace/') && setTab(readTab());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const refresh = useCallback(async () => {
    const latest = await traceService.getBatchById(initialBatch.batchId);
    if (latest) setBatch(latest);
  }, [initialBatch.batchId]);

  // Someone else's handoff shows up here without a reload.
  useEffect(() => traceService.subscribe(() => void refresh()), [refresh]);

  useEffect(() => {
    if (batch.parentBatchIds.length === 0) return setParents([]);
    let stale = false;
    traceService.getAllBatches().then((all) => !stale && setParents(all.filter((b) => batch.parentBatchIds.includes(b.batchId))));
    return () => {
      stale = true;
    };
  }, [batch.parentBatchIds.join()]);

  useEffect(() => {
    if (tab !== 'ingredients' || graph) return;
    traceService.getBatchLineageGraph(batch.batchId).then(setGraph);
  }, [tab, graph, batch.batchId]);

  const show = (next: TraceTab) => {
    setTab(next);
    window.history.replaceState(null, '', `#trace/${encodeURIComponent(batch.batchId)}/${next}`);
  };

  const answer = verdict(batch);
  const { box, icon: VerdictIcon } = TONES[answer.tone];
  const facts = [
    { label: 'Grown by', value: batch.originFarmerName, detail: batch.origin },
    { label: 'Now with', value: batch.currentOwner, detail: batch.currentLocation },
    { label: 'Best before', value: shortDate(batch.expiryDate), detail: `${batch.quantity} ${batch.unit.toLowerCase()} in this batch` },
  ];

  return (
    <div className="space-y-5">
      <header id="product-trace-header-card" className="ft-sky rounded-[1.75rem] p-5 sm:p-9">
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-sm">{batch.batchId}</p>
            <h1 className="mt-2 max-w-[18ch] text-4xl font-normal leading-[1.04] tracking-[-0.035em] sm:text-6xl">{batch.productName}</h1>
          </div>
          <button onClick={() => show('score')} className="shrink-0 text-right" aria-label={`Trace score ${batch.scoreBreakdown.totalScore} of 100. See how it adds up`}>
            <CountUp value={batch.scoreBreakdown.totalScore} className="block text-6xl font-light leading-none tracking-[-0.06em] sm:text-8xl" />
            <span className="mt-1 block text-sm underline decoration-slate-900/30 underline-offset-4">out of 100</span>
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className={`mt-7 flex items-start gap-3.5 rounded-3xl p-4 sm:mt-10 sm:items-center sm:p-5 ${box}`}
        >
          <VerdictIcon className="size-7 shrink-0" />
          <div className="flex-1">
            <p className="text-lg font-medium leading-snug">{answer.title}</p>
            <p className="text-sm leading-snug opacity-90">{answer.detail}</p>
          </div>
          <button onClick={() => setQrOpen(true)} className="hidden h-11 shrink-0 items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-slate-900 sm:flex">
            <QrCode className="size-4" />
            QR label
          </button>
        </motion.div>

        <dl className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-3">
          {facts.map(({ label, value, detail }) => (
            <div key={label}>
              <dt className="text-sm text-slate-700">{label}</dt>
              <dd className="mt-0.5 text-lg leading-snug">{value}</dd>
              <dd className="text-sm text-slate-700">{detail}</dd>
            </div>
          ))}
        </dl>
        <button onClick={() => setQrOpen(true)} className="mt-5 flex h-11 items-center gap-2 rounded-full bg-white/80 px-5 text-sm font-medium sm:hidden">
          <QrCode className="size-4" />
          QR label
        </button>
      </header>

      <section className="ft-surface rounded-[1.75rem] p-4 sm:p-8">
        <PillTabs
          label="Batch records"
          value={tab}
          onChange={(next) => show(next)}
          tabs={[
            { id: 'overview', label: 'Overview', icon: LayoutGrid },
            { id: 'journey', label: `Journey (${batch.events.length})`, icon: Route },
            { id: 'map', label: 'Route map', icon: Map },
            { id: 'ingredients', label: 'Ingredient graph', icon: Workflow },
            { id: 'storage', label: 'Cold storage', icon: ThermometerSun },
            { id: 'score', label: 'Score', icon: Gauge },
            { id: 'ai', label: 'AI checks', icon: Sparkles },
            { id: 'certificates', label: `Certificates (${batch.certificates.length})`, icon: FileBadge },
            { id: 'reviews', label: `Reviews (${batch.feedbacks.length})`, icon: MessageSquare },
          ]}
        />

        <motion.div key={tab} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} className="pt-7">
          {tab === 'overview' && <OverviewPanel batch={batch} parents={parents} onOpen={show} onSelectBatch={onSelectBatch} />}

          {tab === 'journey' && (
            <>
              <h2 className="mb-5 text-2xl font-normal">{t.whereBeenTitle}</h2>
              <JourneySteps batch={batch} />
            </>
          )}

          {tab === 'map' && (
            <Suspense fallback={<div role="status" aria-label="Loading map" className="h-[30rem] animate-pulse rounded-3xl bg-slate-100" />}>
              <SupplyChainRouteMap batch={batch} />
            </Suspense>
          )}

          {tab === 'ingredients' &&
            (graph ? (
              <LineageDAGGraph
                batch={batch}
                customNodes={graph.nodes}
                customLinks={graph.links}
                selectedNodeId={selectedNode?.id}
                onSelectNode={(nodeId) => {
                  setSelectedNode(graph.nodes.find((n) => n.id === nodeId) ?? null);
                  setDrawerOpen(true);
                }}
                onSelectBatch={onSelectBatch}
              />
            ) : (
              <div role="status" aria-label="Loading ingredients" className="h-80 animate-pulse rounded-3xl bg-slate-100" />
            ))}

          {tab === 'storage' && <StoragePanel batch={batch} />}
          {tab === 'score' && <ScoreRing scoreBreakdown={batch.scoreBreakdown} />}
          {tab === 'ai' && <AIInsightsPanel batchId={batch.batchId} />}
          {(tab === 'certificates' || tab === 'reviews') && <ProofPanel batch={batch} show={tab} onReviewSaved={refresh} />}
        </motion.div>
      </section>

      <DemoScenarioBar currentBatchId={batch.batchId} onSelectBatch={onSelectBatch} />

      <BatchDetailDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} batch={batch} selectedNode={selectedNode} onSelectBatch={onSelectBatch} />
      <BatchQRModal isOpen={qrOpen} onClose={() => setQrOpen(false)} batch={batch} onInspectBatch={onSelectBatch} />
    </div>
  );
};
