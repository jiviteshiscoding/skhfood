import { Building2, ClipboardCheck, Factory, PackageCheck, ShieldAlert, ShoppingBag, Sprout, Truck, Warehouse } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Batch, SupplyChainEvent } from '../types';

const STEPS: Record<string, { verb: string; icon: LucideIcon }> = {
  CREATED: { verb: 'Registered', icon: Sprout },
  HARVESTED: { verb: 'Harvested', icon: Sprout },
  COLLECTED: { verb: 'Collected and weighed', icon: Building2 },
  RECEIVED: { verb: 'Received', icon: PackageCheck },
  STORED: { verb: 'Put into cold storage', icon: Warehouse },
  TRANSFERRED: { verb: 'Handed over', icon: Truck },
  TRANSPORTED: { verb: 'In transit', icon: Truck },
  TRANSFORMED: { verb: 'Processed', icon: Factory },
  PROCESSED: { verb: 'Processed', icon: Factory },
  MANUFACTURED: { verb: 'Made', icon: Factory },
  PACKAGED: { verb: 'Packed', icon: PackageCheck },
  INSPECTED: { verb: 'Inspected', icon: ClipboardCheck },
  AUDITED: { verb: 'Audited', icon: ShieldAlert },
  RETAILED: { verb: 'Put on the shelf', icon: ShoppingBag },
  SOLD: { verb: 'Put on sale', icon: ShoppingBag },
};

export const sentence = (value: string) => {
  const words = value.toLowerCase().replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const describeStep = (event: SupplyChainEvent) =>
  STEPS[event.eventType] ?? { verb: sentence(event.eventType), icon: ClipboardCheck };

export const shortDate = (value?: string) => {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

export const daysUntil = (value: string) => Math.ceil((new Date(value).getTime() - Date.now()) / 86_400_000);

/** One plain sentence that answers "is this all right?", taken only from what is on record. */
export function verdict(batch: Batch): { tone: 'good' | 'warn' | 'bad'; title: string; detail: string } {
  if (batch.status === 'RECALLED') {
    return { tone: 'bad', title: 'Recalled. Do not eat this.', detail: batch.contaminationFlag?.reason || 'This lot was withdrawn by the food safety authority.' };
  }
  if (batch.contaminationFlag?.flagged) {
    return { tone: 'bad', title: 'Flagged by a safety inspector', detail: batch.contaminationFlag.reason || 'A second lab test is pending.' };
  }
  const days = daysUntil(batch.expiryDate);
  if (days < 0) return { tone: 'bad', title: 'Past its best-before date', detail: `It expired on ${shortDate(batch.expiryDate)}.` };
  if (batch.currentStorage && batch.currentStorage.conditionStatus !== 'SAFE') {
    return { tone: 'warn', title: 'Last storage reading was out of range', detail: `${batch.currentStorage.temperature}°C at ${batch.currentStorage.storageUnitName || batch.currentLocation}.` };
  }
  if (days <= 7) return { tone: 'warn', title: days === 0 ? 'Best before today' : `Best before in ${days} ${days === 1 ? 'day' : 'days'}`, detail: 'No safety flags on record.' };
  return {
    tone: 'good',
    title: 'No problems on record',
    detail: `${batch.events.length} ${batch.events.length === 1 ? 'step' : 'steps'} logged${batch.currentStorage ? ', and the last storage reading was in range' : ''}.`,
  };
}

/** Safe storage band by crop, used when the storage unit doesn't state its own. */
export function safeRange(category = ''): [number, number] {
  if (/apple|horticulture|fruit/i.test(category)) return [0.5, 4];
  if (/dairy|milk/i.test(category)) return [1, 4.5];
  if (/onion|vegetable/i.test(category)) return [18, 24];
  return [15, 23];
}
