import React, { useEffect, useState } from 'react';
import { QrCode } from 'lucide-react';
import type { AppUser, Batch } from '../../types';
import { useAuthRole } from '../../context/AuthRoleContext';
import { traceService } from '../../services/traceService';
import { recentTraces } from '../../lib/recentTraces';
import { BatchCard } from '../batches/BatchCard';
import { WorkspaceHeader, average, headerButton } from './WorkspaceHeader';

export const ConsumerDashboardView: React.FC<{ user: AppUser; onSelectBatch: (batchId: string) => void }> = ({ user, onSelectBatch }) => {
  const { setScannerOpen } = useAuthRole();
  const [batches, setBatches] = useState<Batch[]>([]);

  useEffect(() => {
    let stale = false;
    traceService.getAllBatches().then((all) => !stale && setBatches(all));
    return () => {
      stale = true;
    };
  }, []);

  const recent = recentTraces().flatMap((id) => batches.find((b) => b.batchId === id) ?? []);
  const list = recent.length ? recent : batches.slice(0, 6);

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        title={`Hello, ${user.name}`}
        subtitle="Scan a product to see where it has been."
        stats={[
          { label: 'Products you traced', value: recent.length },
          { label: 'Their average score', value: average(recent.map((b) => b.scoreBreakdown.totalScore)), suffix: '/100' },
        ]}
      >
        <button onClick={() => setScannerOpen(true)} className={headerButton}>
          <QrCode className="size-4" />
          Scan a product
        </button>
      </WorkspaceHeader>
      <section>
        <h2 className="mb-4 px-1 text-2xl font-normal sm:px-3">{recent.length ? 'Traced recently' : 'Try one of these'}</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((batch) => (
            <li key={batch.batchId}>
              <BatchCard batch={batch} onOpen={onSelectBatch} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
