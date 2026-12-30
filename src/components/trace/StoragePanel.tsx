import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ThermometerSnowflake } from 'lucide-react';
import type { Batch, StorageUnit } from '../../types';
import { traceService } from '../../services/traceService';
import { useLanguage } from '../../i18n/LanguageContext';
import { describeStep, safeRange, sentence, shortDate } from '../../lib/journey';
import { CountUp } from '../common/CountUp';

const SCALE_MAX = 35;
const at = (t: number) => `${Math.min(100, Math.max(0, (t / SCALE_MAX) * 100))}%`;

export const StoragePanel: React.FC<{ batch: Batch }> = ({ batch }) => {
  const { t } = useLanguage();
  const reading = batch.currentStorage;
  const [unit, setUnit] = useState<StorageUnit | null>(null);

  useEffect(() => {
    let stale = false;
    setUnit(null);
    if (reading?.storageUnitId) traceService.getStorageUnit(reading.storageUnitId).then((u) => !stale && setUnit(u));
    return () => {
      stale = true;
    };
  }, [reading?.storageUnitId]);

  if (!reading || reading.temperature == null) {
    return (
      <div className="rounded-3xl bg-slate-100/70 px-6 py-12 text-center">
        <ThermometerSnowflake className="mx-auto size-8 text-slate-500" />
        <h3 className="mt-3 text-lg font-medium">No storage reading yet</h3>
        <p className="mx-auto mt-1 max-w-[44ch] text-sm text-slate-600">
          This batch hasn't been through a monitored store, or its first reading hasn't been logged.
        </p>
      </div>
    );
  }

  const [min, max] = unit ? [unit.safeTemperatureMin, unit.safeTemperatureMax] : safeRange(batch.category);
  const safe = reading.temperature >= min && reading.temperature <= max;
  const facts = [
    { label: 'Humidity', value: reading.humidity != null ? `${reading.humidity}%` : null },
    { label: 'Power', value: reading.powerStatus ? sentence(reading.powerStatus) : null },
    { label: 'Battery', value: unit?.batteryPercentage != null ? `${unit.batteryPercentage}%` : null },
    { label: 'Solar output', value: unit?.solarOutputWatts ? `${(unit.solarOutputWatts / 1000).toFixed(1)} kW` : null },
  ].filter((f) => f.value);
  const history = batch.events.filter((e) => e.storageCondition?.temperature != null);

  return (
    <div className="space-y-8">
      <div className="grid gap-8 lg:grid-cols-[auto_1fr] lg:items-end lg:gap-14">
        <div>
          <h3 className="text-slate-600">{t.safeNowTitle}</h3>
          <p className="mt-2 text-7xl font-light tracking-[-0.06em]">
            <CountUp value={reading.temperature} decimals={1} />
            <span className="text-3xl tracking-normal">°C</span>
          </p>
          <p className={`mt-3 inline-block rounded-full px-3 py-1 text-sm font-medium ${safe ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
            {safe ? 'Yes, in the safe range' : 'Outside the safe range'}
          </p>
        </div>

        <div>
          <div className="relative h-12 rounded-full bg-slate-100" role="img" aria-label={`${reading.temperature}°C, safe between ${min} and ${max}°C`}>
            <span className="absolute inset-y-0 rounded-full bg-emerald-300" style={{ left: at(min), width: `calc(${at(max)} - ${at(min)})` }} />
            <motion.span
              className={`absolute -inset-y-2 w-1.5 rounded-full ${safe ? 'bg-emerald-800' : 'bg-amber-700'}`}
              initial={{ left: '0%' }}
              animate={{ left: at(reading.temperature) }}
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <div className="mt-4 flex justify-between text-sm text-slate-600">
            <span>0°C</span>
            <span>
              Safe from {min} to {max}°C
            </span>
            <span>{SCALE_MAX}°C</span>
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-slate-200 pt-6 sm:grid-cols-4">
        {facts.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="mt-0.5 text-xl">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-slate-600">
        {reading.storageUnitName || unit?.name || batch.currentLocation}. Last reading {shortDate(reading.recordedAt)}.
      </p>

      {history.length > 1 && (
        <div>
          <h3 className="mb-3 font-medium">Temperature along the way</h3>
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {history.map((event) => (
              <li key={event.eventId} className="rounded-2xl bg-slate-100/70 p-4">
                <span className="block text-2xl font-light">{event.storageCondition!.temperature}°C</span>
                <span className="block text-sm">{describeStep(event).verb}</span>
                <span className="block text-sm text-slate-600">{shortDate(event.timestamp)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
};
