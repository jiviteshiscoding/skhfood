import React, { useState, useEffect } from 'react';
import { Batch, AppUser } from '../../types';
import { WorkspaceHeader, average } from './WorkspaceHeader';
import { traceService } from '../../services/traceService';
import { toast } from '../../lib/toast';
import { CameraEvidenceCaptureModal } from '../operations/CameraEvidenceCaptureModal';
import { TransferBatchModal } from '../operations/TransferBatchModal';
import { HandoffFeedbackModal } from '../operations/HandoffFeedbackModal';
import { StatusBadge } from '../common/StatusBadge';
import {
  Truck,
  MapPin,
  Thermometer,
  ShieldCheck,
  Camera,
  ArrowRight,
  CheckCircle2,
  Navigation,
  Clock,
  Sparkles,
} from 'lucide-react';

interface TransporterDashboardViewProps {
  user: AppUser;
  onSelectBatch: (batchId: string) => void;
}

export const TransporterDashboardView: React.FC<TransporterDashboardViewProps> = ({
  user,
  onSelectBatch,
}) => {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);

  const [evidenceModalBatch, setEvidenceModalBatch] = useState<Batch | null>(null);
  const [transferBatch, setTransferBatch] = useState<Batch | null>(null);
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
      const data = await traceService.getBatchesForUser('TRANSPORTER', user.name, user.organizationName);
      setBatches(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleLogTransitCheckpoint = async (batch: Batch) => {
    try {
      await traceService.receiveBatch(
        batch.batchId,
        user.name,
        'TRANSPORTER',
        user.organizationName,
        'Nashik-Pune Expressway Transit Corridor (KM 42 Checkpoint)',
        'Checkpoint logged in transit.'
      );
      toast.success(`Checkpoint logged for ${batch.batchId}.`);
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
          { label: 'Loads on board', value: batches.length },
          { label: 'Average load temperature', value: average(batches.flatMap((b) => b.currentStorage?.temperature ?? [])), suffix: '°C' },
        ]}
      />

      {/* Batches in Transit */}
      <div className="ft-surface rounded-[1.75rem] p-4 sm:p-6 lg:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-normal">On the road</h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {batches.map((batch) => (
            <div
              key={batch.batchId}
              id={`transporter-card-${batch.batchId}`}
              className="p-5 rounded-2xl bg-white border border-slate-200/90 hover:border-amber-500 hover:shadow-md transition-all flex flex-col justify-between space-y-4 group"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[13px] font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded">
                    {batch.batchId}
                  </span>
                  <span className="text-[13px] font-extrabold text-slate-900 font-mono">
                    {batch.scoreBreakdown.totalScore}/100
                  </span>
                </div>

                <h3
                  onClick={() => onSelectBatch(batch.batchId)}
                  className="font-medium text-slate-900 text-base group-hover:text-amber-700 cursor-pointer transition-colors"
                >
                  {batch.productName}
                </h3>

                <div className="p-3 bg-amber-50/50 border border-amber-100 rounded-xl text-[13px] space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Origin:</span>
                    <span className="font-bold text-slate-800">{batch.origin}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Current Location:</span>
                    <span className="font-medium text-slate-800 truncate max-w-[140px]">
                      {batch.currentLocation}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Status:</span>
                    <StatusBadge status={batch.status} size="sm" />
                  </div>
                </div>
              </div>

              {/* Transit Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => handleLogTransitCheckpoint(batch)}
                  className="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-[13px] flex items-center justify-center gap-1"
                >
                  <Navigation className="w-3.5 h-3.5 text-amber-700" />
                  <span>Log Checkpoint</span>
                </button>

                <button
                  onClick={() => setEvidenceModalBatch(batch)}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl"
                  title="Capture live proof"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => setTransferBatch(batch)}
                  className="flex-1 py-1.5 bg-amber-700 hover:bg-amber-800 text-white font-bold rounded-xl text-[13px] flex items-center justify-center gap-1 shadow-2xs"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>Deliver</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modals */}
      {evidenceModalBatch && (
        <CameraEvidenceCaptureModal
          isOpen={!!evidenceModalBatch}
          onClose={() => setEvidenceModalBatch(null)}
          onCaptureComplete={async (ev) => {
            try {
              await traceService.addEvidenceToBatch(evidenceModalBatch.batchId, {
                previewUrl: ev.previewUrl,
                captureType: ev.captureType,
                capturedBy: user.name,
                captureLocation: 'Reefer Van Transit Checkpoint',
              });
              toast.success('Photo proof attached.');
              loadData();
            } catch (e) {
              toast.error(e);
            }
          }}
          batchContextTitle={evidenceModalBatch.batchId}
          stageName="In-Transit Reefer Verification"
        />
      )}

      {transferBatch && (
        <TransferBatchModal
          isOpen={!!transferBatch}
          onClose={() => setTransferBatch(null)}
          batch={transferBatch}
          currentRole="TRANSPORTER"
          currentUserName={user.name}
          onTransferComplete={loadData}
        />
      )}
    </div>
  );
};
