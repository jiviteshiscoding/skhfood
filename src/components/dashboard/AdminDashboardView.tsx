import React, { useState, useEffect } from 'react';
import { Batch, StorageUnit, AppUser } from '../../types';
import { WorkspaceHeader, average, headerButton, headerButtonQuiet } from './WorkspaceHeader';
import { traceService } from '../../services/traceService';
import { toast } from '../../lib/toast';
import {
  ShieldCheck,
  RotateCcw,
  Sparkles,
  Database,
  Layers,
  Activity,
  AlertTriangle,
  Sun,
  Eye,
  CheckCircle2,
  Zap,
} from 'lucide-react';

interface AdminDashboardViewProps {
  user: AppUser;
  onSelectBatch: (batchId: string) => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({ user, onSelectBatch }) => {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [storageUnits, setStorageUnits] = useState<StorageUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [isResetting, setIsResetting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    loadData();
    const unsubscribe = (traceService as any).subscribe?.(() => {
      loadData();
    });
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const allB = await traceService.getAllBatches();
      const allU = await traceService.getStorageUnits();
      setBatches(allB);
      setStorageUnits(allU);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleResetData = async () => {
    setIsResetting(true);
    try {
      await traceService.resetToDemoData();
      setMessage('Cleared the records saved on this device and reloaded them from the database.');
      setTimeout(() => setMessage(null), 4000);
      loadData();
    } catch (e) {
      console.error(e);
    } finally {
      setIsResetting(false);
    }
  };

  const handleSimulateQuickHarvest = async () => {
    try {
      const b = await traceService.createBatch({
        productName: 'Organic Alphonso Mangoes (Grade A)',
        category: 'Fresh Horticulture & Fruit',
        variety: 'Ratnagiri GI Alphonso',
        quantity: 250,
        unit: 'CRATES',
        origin: 'Ratnagiri Coastal Horticulture Zone',
        originFarmerId: 'FAR-MH-992',
        originFarmerName: 'Ganesh Patil (Ratnagiri Mango FPO)',
        expiryDays: 30,
        notes: 'Simulated real-time harvest lot with pre-cooling test passed.',
      });
      setMessage(`Generated live test batch: ${b.batchId}`);
      setTimeout(() => setMessage(null), 4000);
      loadData();
    } catch (e) {
      toast.error(e);
    }
  };

  const avgNetworkScore =
    batches.length > 0
      ? Math.round(batches.reduce((acc, b) => acc + b.scoreBreakdown.totalScore, 0) / batches.length)
      : 88;

  return (
    <div className="space-y-5 pb-6 animate-fadeIn">
      <WorkspaceHeader
        title="Network"
        subtitle={'Everything on the ledger, across all organisations.'}
        stats={[
          { label: 'Batches', value: batches.length },
          { label: 'Storage units', value: storageUnits.length },
          { label: 'Average score', value: average(batches.map((b) => b.scoreBreakdown.totalScore)), suffix: '/100' },
          { label: 'Photo proofs', value: batches.reduce((sum, b) => sum + b.evidences.length, 0) },
        ]}
      >
        <button onClick={handleSimulateQuickHarvest} className={headerButton}>
          <Sparkles className="size-4" />
          Add a sample harvest
        </button>
        <button onClick={handleResetData} disabled={isResetting} className={headerButtonQuiet}>
          <RotateCcw className={`size-4 ${isResetting ? 'animate-spin' : ''}`} />
          Reload
        </button>
      </WorkspaceHeader>

      {message && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-emerald-100 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="size-4 shrink-0" />
          {message}
        </p>
      )}

      {/* Batches Table */}
      <div className="ft-surface rounded-[1.75rem] p-4 sm:p-6 lg:p-7 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">All batches</h2>
          <span className="text-[13px] text-slate-500">{batches.length} Items</span>
        </div>

        <div className="space-y-2">
          {batches.map((b) => (
            <div
              key={b.batchId}
              onClick={() => onSelectBatch(b.batchId)}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:bg-white hover:border-emerald-500 hover:shadow-xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer group"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[13px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">
                    {b.batchId}
                  </span>
                  <span className="text-[13px] font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                    {b.productName}
                  </span>
                </div>
                <span className="text-[13px] text-slate-500 block">
                  {b.origin} → {b.currentOwner} ({b.currentOwnerRole})
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-[13px] font-bold font-mono text-slate-900">
                  {b.scoreBreakdown.totalScore}/100
                </span>
                <Eye className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-colors" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
