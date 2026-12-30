import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, ArrowUpRight, Award, CheckCircle2, MapPin, MessageSquare, Thermometer } from 'lucide-react';
import type { AIAnalysisRecord, Batch } from '../../types';
import { aiService } from '../../services/aiService';
import { useLanguage } from '../../i18n/LanguageContext';
import { describeStep, safeRange, shortDate } from '../../lib/journey';
import type { TraceTab } from './PublicTraceView';

interface OverviewPanelProps {
  batch: Batch;
  parents: Batch[];
  onOpen: (tab: TraceTab) => void;
  onSelectBatch: (batchId: string) => void;
}

const Tile: React.FC<{ title: string; onOpen: () => void; className?: string; children: React.ReactNode }> = ({ title, onOpen, className = 'bg-slate-100/80', children }) => (
  <button onClick={onOpen} className={`group flex min-w-0 flex-col rounded-3xl p-5 text-left transition-transform duration-500 ease-glide hover:-translate-y-1 sm:p-6 ${className}`}>
    <span className="mb-4 flex w-full items-center justify-between gap-3">
      <span className="font-medium">{title}</span>
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-slate-900 transition-transform duration-300 group-hover:rotate-45">
        <ArrowUpRight className="size-4" />
      </span>
    </span>
    {children}
  </button>
);

/** Every record this batch has, each one a live preview that opens its own tab. */
export const OverviewPanel: React.FC<OverviewPanelProps> = ({ batch, parents, onOpen, onSelectBatch }) => {
  const { t } = useLanguage();
  const [check, setCheck] = useState<AIAnalysisRecord | null>(null);

  useEffect(() => {
    let stale = false;
    setCheck(null);
    aiService.getAIAnalysisForBatch(batch.batchId).then(([first]) => !stale && setCheck(first ?? null));
    return () => {
      stale = true;
    };
  }, [batch.batchId]);

  const s = batch.scoreBreakdown;
  const bars = [
    ['Handoffs', s.handoffScore, s.handoffMax],
    ['Completeness', s.completenessScore, s.completenessMax],
    ['Verification', s.verificationScore, s.verificationMax],
    ['Quality', s.qualityScore, s.qualityMax],
    ['Evidence', s.evidenceScore, s.evidenceMax],
    ['Feedback', s.feedbackScore, s.feedbackMax],
    ['Freshness', s.freshnessScore, s.freshnessMax],
  ] as const;
  const reading = batch.currentStorage;
  const [min, max] = safeRange(batch.category);
  const stops = [...new Set(batch.events.map((e) => e.location?.split(/[,(]/)[0].trim()).filter(Boolean))].slice(0, 5);
  const latest = [...batch.events].reverse().slice(0, 4);
  const review = batch.feedbacks[0];

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-12">
      <Tile title="Latest steps" onOpen={() => onOpen('journey')} className="bg-slate-100/80 lg:col-span-5">
        <ol className="w-full space-y-3.5">
          {latest.map((event) => {
            const { verb, icon: Icon } = describeStep(event);
            return (
              <li key={event.eventId} className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-emerald-700">
                  <Icon className="size-[1.1rem]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block leading-tight">{verb}</span>
                  <span className="block truncate text-sm text-slate-600">{event.organization || event.location}</span>
                </span>
                <span className="shrink-0 text-sm text-slate-600">{shortDate(event.timestamp)}</span>
              </li>
            );
          })}
          {latest.length === 0 && <li className="text-sm text-slate-600">Nothing logged yet.</li>}
        </ol>
      </Tile>

      <Tile title={`Score, ${s.totalScore} of 100`} onOpen={() => onOpen('score')} className="bg-sun-100 lg:col-span-4">
        <span className="w-full space-y-2.5">
          {bars.map(([name, value, of], i) => (
            <span key={name} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3 text-sm">
              <span>{name}</span>
              <span className="h-2 overflow-hidden rounded-full bg-white">
                <motion.span
                  className="block h-full origin-left rounded-full bg-sun-500"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: of ? Math.min(1, value / of) : 0 }}
                  transition={{ delay: 0.1 + i * 0.05, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                />
              </span>
              <span className="tabular-nums">
                {value}/{of}
              </span>
            </span>
          ))}
        </span>
      </Tile>

      <Tile title="Cold storage" onOpen={() => onOpen('storage')} className="bg-sky-100 lg:col-span-3">
        <Thermometer className="size-6 text-sky-700" />
        <span className="mt-auto block pt-6">
          <span className="block text-5xl font-light tracking-[-0.05em]">{reading?.temperature != null ? `${reading.temperature}°C` : 'No reading'}</span>
          <span className="mt-2 block text-sm text-slate-700">
            {reading?.temperature != null ? reading.storageUnitName : 'None logged for this batch.'} Safe from {min} to {max}°C.
          </span>
        </span>
      </Tile>

      <Tile title="Route map" onOpen={() => onOpen('map')} className="bg-slate-900 text-white md:col-span-2 lg:col-span-7">
        <span className="ft-rail flex w-full items-start pt-3">
          {stops.map((stop, i) => (
            <span key={stop} className="relative flex min-w-[6.5rem] flex-1 flex-col pr-3">
              {i < stops.length - 1 && <span aria-hidden="true" className="absolute left-4 right-0 top-[0.9rem] border-t-2 border-dashed border-sun-400/70" />}
              <span className="relative grid size-8 place-items-center rounded-full bg-sun-400 text-sm font-medium text-slate-900">{i + 1}</span>
              <span className="mt-3 text-sm leading-snug">{stop}</span>
            </span>
          ))}
          {stops.length === 0 && (
            <span className="flex items-center gap-2 text-sm">
              <MapPin className="size-4" /> No stops recorded.
            </span>
          )}
        </span>
      </Tile>

      <Tile title="AI risk check" onOpen={() => onOpen('ai')} className="bg-slate-100/80 md:col-span-2 lg:col-span-5">
        {check ? (
          <span className="flex gap-3">
            {check.severity === 'LOW' ? <CheckCircle2 className="size-6 shrink-0 text-emerald-600" /> : <AlertTriangle className="size-6 shrink-0 text-rose-600" />}
            <span>
              <span className="block text-lg leading-snug">{check.result}</span>
              <span className="mt-1.5 line-clamp-2 text-sm text-slate-600">{check.explanation}</span>
            </span>
          </span>
        ) : (
          <span className="text-sm text-slate-600">No check has run on this batch yet.</span>
        )}
      </Tile>

      <Tile title="Certificates" onOpen={() => onOpen('certificates')} className="bg-slate-100/80 lg:col-span-6">
        <span className="w-full space-y-2.5">
          {batch.certificates.slice(0, 3).map((cert) => (
            <span key={cert.certificateId} className="flex items-center gap-3 text-sm">
              <Award className="size-4 shrink-0 text-sun-500" />
              <span className="truncate">{cert.title}</span>
            </span>
          ))}
          {batch.certificates.length === 0 && <span className="text-sm text-slate-600">None attached.</span>}
        </span>
      </Tile>

      <Tile title={`${t.tabFeedback} (${batch.feedbacks.length})`} onOpen={() => onOpen('reviews')} className="bg-slate-100/80 lg:col-span-6">
        {review ? (
          <span>
            <span className="line-clamp-2 leading-relaxed">{review.comment}</span>
            <span className="mt-1.5 block text-sm text-slate-600">
              {review.submittedBy}, {review.score} of 100
            </span>
          </span>
        ) : (
          <span className="flex items-center gap-2 text-sm text-slate-600">
            <MessageSquare className="size-4" /> Be the first to review it.
          </span>
        )}
      </Tile>

      {parents.length > 0 && (
        <div className="rounded-3xl bg-slate-100/80 p-5 sm:p-6 md:col-span-2 lg:col-span-12">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="font-medium">Made from</h3>
            <button onClick={() => onOpen('ingredients')} className="h-10 rounded-full bg-white px-4 text-sm hover:bg-sun-300">
              See the ingredient graph
            </button>
          </div>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {parents.map((parent) => (
              <li key={parent.batchId} className="min-w-0">
                <button onClick={() => onSelectBatch(parent.batchId)} className="flex w-full items-center gap-4 rounded-2xl bg-white p-4 text-left hover:bg-sun-100">
                  <span className="text-3xl font-light tracking-tight">{parent.scoreBreakdown.totalScore}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{parent.productName}</span>
                    <span className="block truncate text-sm text-slate-600">{parent.originFarmerName}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
