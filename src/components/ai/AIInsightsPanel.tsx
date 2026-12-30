import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import type { AIAnalysisRecord } from '../../types';
import { aiService } from '../../services/aiService';
import { toast } from '../../lib/toast';
import { shortDate } from '../../lib/journey';

/** Automatic risk checks: the finding and what to do, with the reasoning folded away. */
export const AIInsightsPanel: React.FC<{ batchId: string }> = ({ batchId }) => {
  const [records, setRecords] = useState<AIAnalysisRecord[] | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    let stale = false;
    const load = () => aiService.getAIAnalysisForBatch(batchId).then((r) => !stale && setRecords(r));
    setRecords(null);
    void load();
    const unsubscribe = aiService.subscribe(load);
    return () => {
      stale = true;
      unsubscribe();
    };
  }, [batchId]);

  const run = async () => {
    setRunning(true);
    try {
      await aiService.runAIDiagnosis(batchId);
      setRecords(await aiService.getAIAnalysisForBatch(batchId));
    } catch (error) {
      toast.error(error);
    } finally {
      setRunning(false);
    }
  };

  return (
    <section id="ai-insights-panel">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-medium">Automatic risk checks</h3>
        <button
          id="run-ai-diagnosis-btn"
          onClick={run}
          disabled={running}
          className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-slate-100 px-5 text-sm font-medium hover:bg-slate-200 disabled:opacity-60"
        >
          <RefreshCw className={`size-4 ${running ? 'animate-spin' : ''}`} />
          {running ? 'Checking' : 'Check again'}
        </button>
      </div>
      <p className="mt-1 text-sm text-slate-600">Rule-based prototype. It reads storage, expiry and lineage records.</p>

      {!records && <div className="mt-4 h-28 animate-pulse rounded-3xl bg-slate-100" role="status" aria-label="Loading checks" />}
      {records?.length === 0 && <p className="mt-4 text-sm text-slate-600">No checks have run on this batch yet.</p>}
      <ul className="mt-2 divide-y divide-slate-200">
        {records?.slice(0, 3).map((record) => {
          const fine = record.severity === 'LOW';
          return (
            <li key={record.id} className="flex gap-4 py-4">
              {fine ? <CheckCircle2 className="size-6 shrink-0 text-emerald-600" /> : <AlertTriangle className={`size-6 shrink-0 ${record.severity === 'CRITICAL' ? 'text-rose-600' : 'text-amber-700'}`} />}
              <div className="min-w-0">
                <p className="font-medium leading-snug">{record.result}</p>
                <details className="group mt-1.5 text-sm">
                  <summary className="cursor-pointer text-emerald-700 underline decoration-emerald-700/30 underline-offset-4">Why, and what to do</summary>
                  <p className="mt-2 max-w-[60ch] leading-relaxed text-slate-700">{record.explanation}</p>
                  <p className="mt-2 max-w-[60ch] leading-relaxed">{record.recommendedAction}</p>
                  <p className="mt-2 text-slate-500">Checked {shortDate(record.timestamp)}</p>
                </details>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
