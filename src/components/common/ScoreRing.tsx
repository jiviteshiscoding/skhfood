import React from 'react';
import { motion } from 'motion/react';
import type { TraceScoreBreakdown } from '../../types';
import { CountUp } from './CountUp';

interface ScoreRingProps {
  scoreBreakdown: TraceScoreBreakdown;
}

const theme = (score: number) => {
  if (score >= 85) return { stroke: 'var(--color-emerald-600)', badge: 'bg-emerald-100 text-emerald-800', label: 'High integrity' };
  if (score >= 70) return { stroke: '#d97706', badge: 'bg-amber-100 text-amber-900', label: 'Moderate integrity' };
  return { stroke: '#e11d48', badge: 'bg-rose-100 text-rose-800', label: 'Needs attention' };
};

export const ScoreRing: React.FC<ScoreRingProps> = ({ scoreBreakdown: s }) => {
  const { stroke, badge, label } = theme(s.totalScore);
  const penalties =
    s.penalties.expiryPenalty + s.penalties.contaminationPenalty + s.penalties.anomalyPenalty + s.penalties.missingEvidencePenalty;
  const rows = [
    { name: 'Handoffs', hint: 'Verified custody transfers', value: s.handoffScore, max: s.handoffMax },
    { name: 'Completeness', hint: 'Required event fields', value: s.completenessScore, max: s.completenessMax },
    { name: 'Verification', hint: 'Audited certificates', value: s.verificationScore, max: s.verificationMax },
    { name: 'Quality', hint: 'Moisture and grade tests', value: s.qualityScore, max: s.qualityMax },
    { name: 'Evidence', hint: 'Device-camera proof', value: s.evidenceScore, max: s.evidenceMax },
    { name: 'Feedback', hint: 'Stakeholder reviews', value: s.feedbackScore, max: s.feedbackMax },
    { name: 'Freshness', hint: 'Shelf life remaining', value: s.freshnessScore, max: s.freshnessMax },
  ];

  return (
    <div id="score-ring-card" className="flex flex-col">
      <div className="flex items-center gap-5">
        <div className="relative size-28 shrink-0 sm:size-32">
          <svg className="size-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="44" fill="none" stroke="var(--color-slate-100)" strokeWidth="8" />
            <motion.circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke={stroke}
              strokeWidth="8"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: Math.min(Math.max(s.totalScore, 0), 100) / 100 }}
              transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <CountUp value={s.totalScore} className="text-4xl font-light tracking-[-0.05em]" />
            <span className="text-xs text-slate-500">of 100</span>
          </div>
        </div>
        <div>
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${badge}`}>{label}</span>
          <h3 className="mt-2 text-xl font-medium">Trace and quality score</h3>
          <p className="mt-1 text-sm leading-snug text-slate-600">Seven checks add points. Problems subtract them.</p>
        </div>
      </div>

      <dl id="score-breakdown-panel" className="mt-6 flex flex-1 flex-col justify-between gap-3">
        {rows.map(({ name, hint, value, max }, i) => (
          <div key={name} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-sm">
            <dt>
              {name}
              <span className="ml-2 text-slate-500">{hint}</span>
            </dt>
            <dd className="tabular-nums">
              {value}/{max}
            </dd>
            <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <motion.span
                className="block h-full origin-left rounded-full bg-emerald-600"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: max ? Math.min(1, value / max) : 0 }}
                transition={{ duration: 0.9, delay: 0.15 + i * 0.06, ease: [0.16, 1, 0.3, 1] }}
              />
            </span>
          </div>
        ))}
        <div
          className={`flex justify-between rounded-xl px-3 py-2 text-sm ${penalties > 0 ? 'bg-rose-50 text-rose-800' : 'bg-slate-100/70 text-slate-600'}`}
        >
          <dt>{penalties > 0 ? 'Penalties applied' : 'No penalties'}</dt>
          <dd className="tabular-nums">{penalties > 0 ? `−${penalties}` : '0'}</dd>
        </div>
      </dl>
    </div>
  );
};
