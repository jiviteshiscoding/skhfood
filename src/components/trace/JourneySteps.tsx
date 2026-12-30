import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Thermometer } from 'lucide-react';
import type { Batch, EvidenceRecord } from '../../types';
import { describeStep, shortDate } from '../../lib/journey';
import { roleInfo } from '../../lib/roles';
import { ModalOverlay } from '../common/ModalOverlay';

/** One line per stop. Who, notes and photos stay folded until asked for. */
export const JourneySteps: React.FC<{ batch: Batch }> = ({ batch }) => {
  const [openId, setOpenId] = useState<string | null>(null);
  const [photo, setPhoto] = useState<EvidenceRecord | null>(null);

  if (batch.events.length === 0) {
    return <p className="rounded-3xl bg-slate-100/70 p-8 text-center text-slate-600">No steps have been logged for this batch yet.</p>;
  }

  return (
    <>
      <ol className="relative">
        <span aria-hidden="true" className="absolute bottom-8 left-[1.4rem] top-8 w-0.5 bg-emerald-200" />
        {batch.events.map((event, i) => {
          const { verb, icon: Icon } = describeStep(event);
          const open = openId === event.eventId;
          const photos = batch.evidences.filter((e) => event.evidenceIds?.includes(e.evidenceId));
          const temperature = event.storageCondition?.temperature;
          return (
            <motion.li
              key={event.eventId}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: Math.min(i * 0.06, 0.5), duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="relative"
            >
              <button
                onClick={() => setOpenId(open ? null : event.eventId)}
                aria-expanded={open}
                className="flex w-full items-center gap-4 rounded-2xl py-3 pr-3 text-left transition-colors hover:bg-slate-100/70"
              >
                <span
                  className={`grid size-12 shrink-0 place-items-center rounded-full border-4 border-white ${
                    event.verificationState === 'REJECTED' ? 'bg-rose-600 text-white' : open ? 'bg-emerald-600 text-white' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{verb}</span>
                  <span className="block truncate text-sm text-slate-600">{event.organization || event.location}</span>
                </span>
                {temperature != null && (
                  <span className="hidden items-center gap-1 text-sm text-teal-700 sm:flex">
                    <Thermometer className="size-4" />
                    {temperature}°C
                  </span>
                )}
                <time className="shrink-0 text-sm text-slate-600">{shortDate(event.timestamp)}</time>
                <ChevronDown className={`size-5 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="mb-3 ml-16 space-y-3 rounded-2xl bg-slate-100/70 p-4 text-sm leading-relaxed">
                      {event.notes && <p className="max-w-[65ch]">{event.notes}</p>}
                      <p className="text-slate-600">
                        {event.actor}
                        {roleInfo(event.actorRole) && `, ${roleInfo(event.actorRole)!.title.toLowerCase()}`}
                        <br />
                        {event.location}
                      </p>
                      {photos.length > 0 && (
                        <div className="flex gap-2">
                          {photos.map((p) => (
                            <button key={p.evidenceId} onClick={() => setPhoto(p)} className="overflow-hidden rounded-xl">
                              <img src={p.previewUrl} alt={`Photo proof: ${verb.toLowerCase()}`} loading="lazy" className="size-20 object-cover transition-transform hover:scale-105" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ol>

      {photo && (
        <ModalOverlay onClose={() => setPhoto(null)} dismissOnBackdrop aria-label="Photo proof">
          <figure className="max-w-lg overflow-hidden rounded-[1.75rem] bg-white">
            <img src={photo.previewUrl} alt="Photo proof" className="max-h-[60dvh] w-full object-cover" />
            <figcaption className="flex items-center justify-between gap-4 p-5 text-sm">
              <span>
                {photo.capturedBy}
                <span className="block text-slate-600">
                  {shortDate(photo.capturedAt)}, {photo.captureLocation}
                </span>
              </span>
              <button onClick={() => setPhoto(null)} className="h-11 shrink-0 rounded-full bg-slate-100 px-5 font-medium hover:bg-slate-200">
                Close
              </button>
            </figcaption>
          </figure>
        </ModalOverlay>
      )}
    </>
  );
};
