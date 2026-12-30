import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Award, CheckCircle2, ShieldCheck, Sparkles, Star } from 'lucide-react';
import type { FarmerBadge } from '../../types';
import { reputationService } from '../../services/reputationService';
import { sentence, shortDate } from '../../lib/journey';
import { ModalOverlay } from '../common/ModalOverlay';

const ICONS: Record<string, typeof Award> = { ShieldCheck, Sparkles, Award, Star };

export const FarmerReputationHub: React.FC<{ farmerId: string; farmerName: string }> = ({ farmerId, farmerName }) => {
  const metrics = reputationService.getFarmerReputation(farmerId, farmerName);
  const [badge, setBadge] = useState<FarmerBadge | null>(null);

  return (
    <section id="farmer-reputation-hub" className="ft-surface rounded-[1.75rem] p-5 sm:p-8">
      <h2 className="text-2xl font-normal">Your reputation</h2>
      <p className="mt-1 text-sm text-slate-600">Sample figures: badges and trends aren't calculated from the database yet.</p>

      <ul className="mt-5 flex flex-wrap gap-2">
        {metrics.badges.map((b) => {
          const Icon = ICONS[b.iconName] ?? CheckCircle2;
          return (
            <li key={b.id}>
              <button onClick={() => setBadge(b)} className="flex h-12 items-center gap-2.5 rounded-full bg-sun-100 pl-4 pr-5 text-sm font-medium transition-colors hover:bg-sun-400">
                <Icon className="size-4 text-emerald-700" />
                {b.title}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:gap-14">
        <div>
          <h3 className="font-medium">Trace score by month</h3>
          <div className="mt-4 flex h-40 items-end gap-3">
            {metrics.traceabilityScoreTrend.map((point, i) => (
              <div key={point.month} className="flex h-full flex-1 flex-col justify-end text-center">
                <span className="text-sm tabular-nums">{point.score}</span>
                <motion.span
                  className={`mt-1 block origin-bottom rounded-t-2xl ${i === metrics.traceabilityScoreTrend.length - 1 ? 'bg-sun-400' : 'bg-emerald-200'}`}
                  style={{ height: `${Math.max(8, (point.score - 60) * 2.2)}%` }}
                  initial={{ scaleY: 0 }}
                  whileInView={{ scaleY: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.07, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                />
                <span className="border-t border-slate-300 pt-1.5 text-sm text-slate-600">{point.month}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3 className="font-medium">How to raise it</h3>
          <ul className="mt-3 divide-y divide-slate-200">
            {metrics.improvementSuggestions.slice(0, 3).map((tip) => (
              <li key={tip} className="py-3 text-sm leading-relaxed text-slate-700">
                {tip}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {badge && (
        <ModalOverlay onClose={() => setBadge(null)} dismissOnBackdrop aria-label={badge.title}>
          <div className="max-w-md rounded-[1.75rem] bg-white p-7 text-center">
            <div className="mx-auto grid size-16 place-items-center rounded-full bg-sun-400 text-slate-900">
              <Award className="size-7" />
            </div>
            <h3 className="mt-4 text-2xl font-normal">{badge.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{badge.description}</p>
            <p className="mt-3 text-sm text-slate-600">
              {sentence(badge.tier)}, earned {shortDate(badge.earnedDate)}
            </p>
            <button onClick={() => setBadge(null)} className="mt-6 h-12 w-full rounded-full bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-700">
              Close
            </button>
          </div>
        </ModalOverlay>
      )}
    </section>
  );
};
