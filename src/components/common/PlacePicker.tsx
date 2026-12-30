import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, LocateFixed, Loader2, MapPin } from 'lucide-react';
import { Place, currentPlace, searchPlaces } from '../../lib/places';

interface PlacePickerProps {
  label: string;
  value: Place;
  onChange: (place: Place) => void;
}

export const PlacePicker: React.FC<PlacePickerProps> = ({ label, value, onChange }) => {
  const id = useId();
  const [options, setOptions] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const typed = useRef(false);

  useEffect(() => {
    const query = value.label.split(',')[0].trim();
    if (!typed.current || value.lat != null || query.length < 3) {
      setOptions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchPlaces(query, controller.signal)
        .then((found) => {
          setOptions(found);
          setActive(-1);
          setOpen(true);
        })
        .catch(() => {});
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  const choose = (place: Place) => {
    typed.current = false;
    setOpen(false);
    setError('');
    onChange(place);
  };

  const locateMe = async () => {
    setLocating(true);
    setError('');
    try {
      choose(await currentPlace());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLocating(false);
    }
  };

  const showing = open && options.length > 0;

  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <button type="button" onClick={locateMe} disabled={locating} className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm text-emerald-700 hover:bg-slate-100">
          {locating ? <Loader2 className="size-4 animate-spin" /> : <LocateFixed className="size-4" />}
          {locating ? 'Finding you' : 'Use my location'}
        </button>
      </div>
      <div className="relative mt-1">
        <MapPin className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
        <input
          id={id}
          required
          role="combobox"
          aria-expanded={showing}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
          autoComplete="off"
          value={value.label}
          placeholder="Village or town, e.g. Sangamner"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            typed.current = true;
            // The old map point no longer belongs to what is being typed.
            onChange({ label: e.target.value });
          }}
          onKeyDown={(e) => {
            if (!showing) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
            } else if (e.key === 'Enter' && active >= 0) {
              e.preventDefault();
              choose(options[active]);
            } else if (e.key === 'Escape') {
              e.stopPropagation();
              setOpen(false);
            }
          }}
          className="h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-sm focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/20"
        />
        {value.lat != null && <Check aria-label="Found on the map" className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-emerald-700" />}
        {showing && (
          <ul id={`${id}-list`} role="listbox" className="absolute inset-x-0 top-full z-10 mt-1.5 max-h-60 overflow-y-auto rounded-2xl bg-white p-1.5 shadow-xl">
            {options.map((place, i) => (
              <li key={`${place.label}${place.lat}`} id={`${id}-${i}`} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(place)}
                  className={`w-full rounded-xl px-3 py-2.5 text-left text-sm ${i === active ? 'bg-sun-100' : 'hover:bg-slate-100'}`}
                >
                  {place.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className={`mt-1.5 text-sm ${error ? 'text-rose-700' : 'text-slate-600'}`} role={error ? 'alert' : undefined}>
        {error || (value.lat != null ? 'Pinned on the map.' : 'Pick a suggestion to pin it on the map.')}
      </p>
    </div>
  );
};
