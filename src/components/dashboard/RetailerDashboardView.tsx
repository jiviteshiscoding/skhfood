import React, { useState, useEffect } from 'react';
import { Batch, AppUser } from '../../types';
import { WorkspaceHeader, average } from './WorkspaceHeader';
import { traceService } from '../../services/traceService';
import { toast } from '../../lib/toast';
import { BatchQRModal } from '../operations/BatchQRModal';
import { HandoffFeedbackModal } from '../operations/HandoffFeedbackModal';
import { StatusBadge } from '../common/StatusBadge';
import {
  Store,
  QrCode,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  Clock,
  Sparkles,
  ShoppingBag,
} from 'lucide-react';

interface RetailerDashboardViewProps {
  user: AppUser;
  onSelectBatch: (batchId: string) => void;
}

export const RetailerDashboardView: React.FC<RetailerDashboardViewProps> = ({
  user,
  onSelectBatch,
}) => {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [incomingBatches, setIncomingBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);

  const [qrBatch, setQrBatch] = useState<Batch | null>(null);
  const [feedbackBatch, setFeedbackBatch] = useState<Batch | null>(null);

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
      const myBatches = await traceService.getBatchesForUser('RETAILER', user.name, user.organizationName);
      const incoming = await traceService.getIncomingBatches('RETAILER', user.organizationName);
      setBatches(myBatches);
      setIncomingBatches(incoming);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleReceiveStock = async (batch: Batch) => {
    try {
      await traceService.receiveBatch(
        batch.batchId,
        user.name,
        'RETAILER',
        user.organizationName,
        `${user.location} Retail Shelf Display Bay`,
        'Received at the store and put on the shelf.'
      );
      toast.success(`${batch.batchId} is on the shelf.`);
      setFeedbackBatch(batch);
      loadData();
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <div className="space-y-5 pb-6 animate-fadeIn">
      <WorkspaceHeader
        title={user.organizationName}
        subtitle={[user.name, user.location].filter(Boolean).join(', ')}
        stats={[
          { label: 'On the shelf', value: batches.length },
          { label: 'Arriving', value: incomingBatches.length },
          { label: 'Average trace score', value: average(batches.map((b) => b.scoreBreakdown.totalScore)), suffix: '/100' },
        ]}
      />

      {/* Incoming Goods */}
      {incomingBatches.length > 0 && (
        <div className="bg-gradient-to-br from-rose-50 via-white to-amber-50 rounded-3xl border border-rose-200 p-4 sm:p-6 lg:p-7 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-rose-600 text-white rounded-lg">
                <Clock className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-2xl font-normal">Arriving</h2>
                <p className="text-[13px] text-slate-600">Check these, then put them on the shelf.</p>
              </div>
            </div>
            <span className="px-3 py-1 bg-rose-200 text-rose-900 rounded-full text-[13px] font-bold font-mono">
              {incomingBatches.length} Incoming
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {incomingBatches.map((batch) => (
              <div
                key={batch.batchId}
                className="p-5 rounded-2xl bg-white border border-rose-200 shadow-xs space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[13px] font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded">
                      {batch.batchId}
                    </span>
                    <span className="text-[13px] font-bold text-slate-700 font-mono">
                      Score: {batch.scoreBreakdown.totalScore}/100
                    </span>
                  </div>

                  <h3 className="font-medium text-slate-900 text-base">{batch.productName}</h3>

                  <div className="p-2.5 bg-slate-50 rounded-xl text-[13px] text-slate-600 space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Supplier:</span>
                      <span className="font-semibold text-slate-800">{batch.currentOwner}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Quantity:</span>
                      <span className="font-semibold text-slate-800">
                        {batch.quantity} {batch.unit}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  id={`retailer-receive-btn-${batch.batchId}`}
                  onClick={() => handleReceiveStock(batch)}
                  className="w-full py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-[13px] flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Receive & Put on Shelf</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Shelf Stock Cards */}
      <div className="ft-surface rounded-[1.75rem] p-4 sm:p-6 lg:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-normal">On the shelf</h2>
          </div>
          <span className="text-[13px] text-slate-500">{batches.length} Products Stocked</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {batches.map((batch) => (
            <div
              key={batch.batchId}
              id={`retail-shelf-card-${batch.batchId}`}
              className="p-5 rounded-2xl bg-white border border-slate-200/90 hover:border-rose-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4 group"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[13px] font-bold text-rose-800 bg-rose-100/80 px-2 py-0.5 rounded">
                    {batch.batchId}
                  </span>
                  <span className="text-[13px] font-extrabold text-slate-900 font-mono">
                    {batch.scoreBreakdown.totalScore}/100
                  </span>
                </div>

                <h3
                  onClick={() => onSelectBatch(batch.batchId)}
                  className="font-medium text-slate-900 text-base group-hover:text-rose-700 cursor-pointer transition-colors"
                >
                  {batch.productName}
                </h3>

                <div className="p-3 bg-slate-50 rounded-xl text-[13px] text-slate-600 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Farm Origin:</span>
                    <span className="font-semibold text-slate-800">{batch.origin}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Shelf Stock:</span>
                    <span className="font-semibold text-slate-800">
                      {batch.quantity} {batch.unit}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Status:</span>
                    <StatusBadge status={batch.status} size="sm" />
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => setQrBatch(batch)}
                  className="flex-1 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-[13px] flex items-center justify-center gap-1 shadow-2xs"
                >
                  <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Shelf QR Card</span>
                </button>

                <button
                  onClick={() => onSelectBatch(batch.batchId)}
                  className="flex-1 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-900 font-bold rounded-xl text-[13px] flex items-center justify-center gap-1 border border-rose-200"
                >
                  <span>Consumer Trace</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modals */}
      {qrBatch && (
        <BatchQRModal
          isOpen={!!qrBatch}
          onClose={() => setQrBatch(null)}
          batch={qrBatch}
          onInspectBatch={onSelectBatch}
        />
      )}

      {feedbackBatch && (
        <HandoffFeedbackModal
          isOpen={!!feedbackBatch}
          onClose={() => setFeedbackBatch(null)}
          batchId={feedbackBatch.batchId}
          fromRole="RETAILER"
          toRole="PROCESSOR"
          submittedBy={user.name}
          onFeedbackSubmitted={loadData}
        />
      )}
    </div>
  );
};
