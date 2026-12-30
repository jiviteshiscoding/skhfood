import React, { useState } from 'react';
import { Award, MessageSquarePlus } from 'lucide-react';
import type { Batch } from '../../types';
import { traceService } from '../../services/traceService';
import { toast } from '../../lib/toast';
import { sentence, shortDate } from '../../lib/journey';
import { StatusBadge } from '../common/StatusBadge';

type Category = 'QUALITY' | 'PACKAGING' | 'HANDLING' | 'OVERALL';

const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'OVERALL', label: 'Overall' },
  { id: 'QUALITY', label: 'Freshness and taste' },
  { id: 'PACKAGING', label: 'Packaging' },
  { id: 'HANDLING', label: 'Handling' },
];

export const ProofPanel: React.FC<{ batch: Batch; show: 'certificates' | 'reviews'; onReviewSaved: () => void }> = ({ batch, show, onReviewSaved }) => {
  const [writing, setWriting] = useState(false);
  const [category, setCategory] = useState<Category>('OVERALL');
  const [score, setScore] = useState(90);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await traceService.submitConsumerFeedback(batch.batchId, { category, score, comment: comment.trim(), submittedBy: 'Shopper' });
      toast.success('Thanks. Your review is saved.');
      setWriting(false);
      setComment('');
      onReviewSaved();
    } catch (error) {
      toast.error(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <section hidden={show !== 'certificates'}>
        <h3 className="text-lg font-medium">Certificates</h3>
        {batch.certificates.length === 0 && <p className="mt-3 text-sm text-slate-600">None attached to this batch.</p>}
        <ul className="mt-2 divide-y divide-slate-200">
          {batch.certificates.map((cert) => (
            <li key={cert.certificateId} className="flex items-start gap-4 py-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sun-100 text-emerald-800">
                <Award className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{cert.title}</span>
                <span className="mt-0.5 block text-sm text-slate-600">{cert.issuer}</span>
                <span className="block text-sm text-slate-600">
                  Valid to {shortDate(cert.expiryDate)}. Ref {cert.documentRef}
                </span>
              </span>
              <StatusBadge status={cert.verificationStatus} size="sm" />
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-slate-500">Prototype records, not official regulatory certificates.</p>
      </section>

      <section hidden={show !== 'reviews'}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-medium">Reviews</h3>
          {!writing && (
            <button onClick={() => setWriting(true)} className="flex h-11 items-center gap-2 rounded-full bg-emerald-600 px-5 text-sm font-medium text-white hover:bg-emerald-700">
              <MessageSquarePlus className="size-4" />
              Write a review
            </button>
          )}
        </div>

        {writing && (
          <form onSubmit={submit} className="mt-4 space-y-4 rounded-3xl bg-slate-100/70 p-5">
            <div className="flex flex-wrap gap-2" role="group" aria-label="What is it about?">
              {CATEGORIES.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={category === id}
                  onClick={() => setCategory(id)}
                  className={`h-10 rounded-full px-4 text-sm ${category === id ? 'bg-emerald-600 text-white' : 'bg-white'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="block text-sm">
              <span className="flex justify-between">
                Score <span className="font-medium">{score} of 100</span>
              </span>
              <input type="range" min="0" max="100" value={score} onChange={(e) => setScore(Number(e.target.value))} className="mt-2 w-full accent-emerald-600" />
            </label>
            <label className="block text-sm">
              Your comment
              <textarea
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white p-3 focus:outline-none focus:ring-4 focus:ring-emerald-500/25"
              />
            </label>
            <div className="flex gap-2">
              <button disabled={saving} className="h-11 rounded-full bg-emerald-600 px-6 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
                {saving ? 'Saving' : 'Save review'}
              </button>
              <button type="button" onClick={() => setWriting(false)} className="h-11 rounded-full px-5 text-sm">
                Cancel
              </button>
            </div>
          </form>
        )}

        {batch.feedbacks.length === 0 && !writing && <p className="mt-3 text-sm text-slate-600">No reviews yet.</p>}
        <ul className="mt-2 divide-y divide-slate-200">
          {batch.feedbacks.map((fb) => (
            <li key={fb.feedbackId} className="flex gap-4 py-4">
              <span className="w-12 shrink-0 text-2xl font-light tracking-tight text-emerald-700">{fb.score}</span>
              <span>
                <span className="block leading-relaxed">{fb.comment || sentence(fb.category)}</span>
                <span className="mt-1 block text-sm text-slate-600">
                  {fb.submittedBy}, {shortDate(fb.createdAt)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
