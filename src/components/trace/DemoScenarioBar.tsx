import React from 'react';

const SAMPLES = [
  { batchId: 'BIS-2026-092', label: 'Biscuits' },
  { batchId: 'WHT-MH-2026-001', label: 'Wheat' },
  { batchId: 'MAIDA-MH-2026-014', label: 'Flour' },
  { batchId: 'ORG-APL-2026-044', label: 'Apples' },
  { batchId: 'ONION-NSK-401', label: 'Onions' },
  { batchId: 'MILK-PUN-2026-809', label: 'Milk' },
  { batchId: 'APL-KSH-109', label: 'Recalled apples' },
];

export const DemoScenarioBar: React.FC<{ currentBatchId: string; onSelectBatch: (batchId: string) => void }> = ({ currentBatchId, onSelectBatch }) => (
  <nav aria-label="Other sample batches" className="flex flex-col gap-3 px-1 pt-2 sm:flex-row sm:items-center sm:px-3">
    <span className="shrink-0 text-sm text-slate-600">Try another</span>
    <div className="ft-rail flex gap-2">
      {SAMPLES.filter((s) => s.batchId !== currentBatchId).map(({ batchId, label }) => (
        <button key={batchId} onClick={() => onSelectBatch(batchId)} className="h-11 shrink-0 rounded-full bg-white px-5 text-sm transition-colors hover:bg-sun-400">
          {label}
        </button>
      ))}
    </div>
  </nav>
);
