export interface Place {
  label: string;
  lat?: number;
  lng?: number;
}

const LAST_PLACE_KEY = 'farmtracer_last_farm_place';

/** Indian towns and villages by name. No key needed. */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?count=6&countryCode=IN&language=en&name=${encodeURIComponent(query)}`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Place search failed');
  const { results = [] } = (await response.json()) as {
    results?: { name: string; latitude: number; longitude: number; admin1?: string; admin2?: string }[];
  };
  return results.map((r) => ({
    label: [...new Set([r.name, r.admin2, r.admin1].filter(Boolean))].join(', '),
    lat: r.latitude,
    lng: r.longitude,
  }));
}

/** Where the device is now. The browser asks the person first. */
export async function currentPlace(): Promise<Place> {
  if (!navigator.geolocation) throw new Error("This device can't share its location. Type the village or town.");
  const position = await new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 })
  ).catch((error: GeolocationPositionError) => {
    throw new Error(
      error.code === error.PERMISSION_DENIED
        ? 'Location access is blocked. Allow it in the browser, or type the village or town.'
        : "Couldn't find your location. Type the village or town."
    );
  });
  const lat = Number(position.coords.latitude.toFixed(5));
  const lng = Number(position.coords.longitude.toFixed(5));
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=en&lat=${lat}&lon=${lng}`);
    const { address = {} } = (await response.json()) as { address?: Record<string, string> };
    const town = address.village || address.hamlet || address.suburb || address.town || address.city;
    const label = [...new Set([town, address.county || address.state_district, address.state].filter(Boolean))].join(', ');
    if (label) return { label, lat, lng };
  } catch {
    // The coordinates are what matter; the name can be typed.
  }
  return { label: `${lat}, ${lng}`, lat, lng };
}

const located = new Map<string, Promise<{ lat: number | null; lng: number | null }>>();

/** Best-effort coordinates for a written address. Unknown places stay empty; they are never guessed. */
export function locate(address: string): Promise<{ lat: number | null; lng: number | null }> {
  const key = address.trim();
  let found = located.get(key);
  if (!found) {
    found = (async () => {
      for (const part of key.split(/[,(]/).map((p) => p.trim()).filter((p) => p.length > 2).slice(0, 3)) {
        try {
          const [match] = await searchPlaces(part, AbortSignal.timeout(4000));
          if (match?.lat != null) return { lat: match.lat, lng: match.lng ?? null };
        } catch {
          break;
        }
      }
      return { lat: null, lng: null };
    })();
    located.set(key, found);
  }
  return found;
}

export function lastFarmPlace(): Place {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_PLACE_KEY) || 'null');
    if (saved?.label) return saved;
  } catch {
    // Nothing usable saved.
  }
  return { label: '' };
}

export function rememberFarmPlace(place: Place) {
  try {
    localStorage.setItem(LAST_PLACE_KEY, JSON.stringify(place));
  } catch {
    // Private mode: they choose again next time.
  }
}
