import {
  Inject,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../../config/env.validation.js';

/** Overridable in tests so no real request is ever sent. */
export const GEOCODING_DEPS = Symbol('GEOCODING_DEPS');
export interface GeocodingDeps {
  fetch: typeof fetch;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

export interface GeocodeResult {
  /** Full address as returned by the provider. */
  label: string;
  latitude: number;
  longitude: number;
  address: {
    street: string | null;
    houseNumber: string | null;
    city: string | null;
    postcode: string | null;
    countryCode: string | null;
  };
}

export const GEOCODING_UNAVAILABLE =
  'Address search is not available right now. You can still enter the address and place the pin by hand.';
export const GEOCODING_BUSY =
  'Address search is busy right now. Please wait a moment and try again, or enter the address by hand.';

/**
 * Nominatim's usage policy allows at most one request per second. Requests from
 * all users are queued and spaced out; a long queue is refused instead of
 * building up delays.
 */
const MIN_INTERVAL_MS = 1_100;
const MAX_QUEUE = 5;
const TIMEOUT_MS = 8_000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const SEARCH_LIMIT = 5;

interface NominatimPlace {
  lat?: string;
  lon?: string;
  display_name?: string;
  address?: Record<string, string | undefined>;
}

/**
 * Address search and reverse lookup through a Nominatim-compatible API
 * (OpenStreetMap by default). Calls go through the server so that the usage
 * policy (identifying User-Agent, rate limit, caching, no search-as-you-type)
 * is enforced in one place and visitors' IP addresses are not sent to the provider.
 */
@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);
  private readonly cache = new Map<string, { expires: number; value: unknown }>();
  private readonly deps: GeocodingDeps;
  private readonly enabled: boolean;
  private readonly baseUrl: string;
  private readonly userAgent: string;
  private readonly email: string;
  private readonly countryCodes: string[];
  private chain: Promise<unknown> = Promise.resolve();
  private queued = 0;
  private lastRequestAt = Number.NEGATIVE_INFINITY;

  constructor(
    config: ConfigService<EnvironmentVariables, true>,
    @Optional() @Inject(GEOCODING_DEPS) deps?: Partial<GeocodingDeps>,
  ) {
    this.enabled = config.get('GEOCODING_ENABLED', { infer: true }) === true;
    this.baseUrl = config.get('GEOCODING_URL', { infer: true });
    this.userAgent = config.get('GEOCODING_USER_AGENT', { infer: true });
    this.email = config.get('GEOCODING_EMAIL', { infer: true }) ?? '';
    this.countryCodes = config.get('GEOCODING_COUNTRY_CODES', { infer: true }) ?? [];
    this.deps = {
      fetch: deps?.fetch ?? ((input, init) => fetch(input, init)),
      now: deps?.now ?? (() => Date.now()),
      sleep: deps?.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
    };
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  /** Up to five matching places for a typed address. */
  async search(query: string): Promise<GeocodeResult[]> {
    const q = query.trim().replace(/\s+/g, ' ');
    const params: Record<string, string> = {
      q,
      format: 'jsonv2',
      addressdetails: '1',
      limit: String(SEARCH_LIMIT),
    };
    if (this.countryCodes.length) params.countrycodes = this.countryCodes.join(',');
    const data = await this.cached(`search:${q.toLowerCase()}`, () => this.request('/search', params));
    return Array.isArray(data) ? data.map(toResult).filter((r): r is GeocodeResult => r !== null) : [];
  }

  /** The address at a map position (rounded to ~1 m so nearby lookups share the cache). */
  async reverse(latitude: number, longitude: number): Promise<GeocodeResult | null> {
    const lat = latitude.toFixed(5);
    const lon = longitude.toFixed(5);
    const data = await this.cached(`reverse:${lat},${lon}`, () =>
      this.request('/reverse', { lat, lon, format: 'jsonv2', addressdetails: '1', zoom: '18' }),
    );
    return data && typeof data === 'object' && !('error' in data) ? toResult(data as NominatimPlace) : null;
  }

  private async cached(key: string, load: () => Promise<unknown>): Promise<unknown> {
    const now = this.deps.now();
    const hit = this.cache.get(key);
    if (hit && hit.expires > now) {
      // Move to the end so the least recently used entry is evicted first.
      this.cache.delete(key);
      this.cache.set(key, hit);
      return hit.value;
    }
    const value = await load();
    this.cache.set(key, { expires: now + CACHE_TTL_MS, value });
    if (this.cache.size > CACHE_MAX_ENTRIES) {
      this.cache.delete(this.cache.keys().next().value as string);
    }
    return value;
  }

  /** Sends one request, waiting so that requests are at least MIN_INTERVAL_MS apart. */
  private request(path: string, params: Record<string, string>): Promise<unknown> {
    if (!this.enabled) return Promise.reject(new ServiceUnavailableException(GEOCODING_UNAVAILABLE));
    if (this.queued >= MAX_QUEUE) return Promise.reject(new ServiceUnavailableException(GEOCODING_BUSY));

    this.queued++;
    const run = async () => {
      try {
        const wait = this.lastRequestAt + MIN_INTERVAL_MS - this.deps.now();
        if (wait > 0) await this.deps.sleep(wait);
        this.lastRequestAt = this.deps.now();
        return await this.send(path, params);
      } finally {
        this.queued--;
      }
    };
    const result = this.chain.then(run, run);
    this.chain = result.catch(() => undefined);
    return result;
  }

  private async send(path: string, params: Record<string, string>): Promise<unknown> {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    if (this.email) url.searchParams.set('email', this.email);
    let res: Response;
    try {
      res = await this.deps.fetch(url, {
        headers: { 'User-Agent': this.userAgent, Accept: 'application/json', 'Accept-Language': 'en' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.warn(`Geocoding request failed: ${(error as Error).message}`);
      throw new ServiceUnavailableException(GEOCODING_UNAVAILABLE);
    }
    if (!res.ok) {
      this.logger.warn(`Geocoding provider answered ${res.status}`);
      throw new ServiceUnavailableException(res.status === 429 ? GEOCODING_BUSY : GEOCODING_UNAVAILABLE);
    }
    try {
      return await res.json();
    } catch {
      throw new ServiceUnavailableException(GEOCODING_UNAVAILABLE);
    }
  }
}

function toResult(place: NominatimPlace): GeocodeResult | null {
  const latitude = Number(place.lat);
  const longitude = Number(place.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !place.display_name) return null;
  const a = place.address ?? {};
  const first = (...keys: string[]) => keys.map((k) => a[k]).find((v): v is string => Boolean(v)) ?? null;
  return {
    label: place.display_name,
    latitude,
    longitude,
    address: {
      street: first('road', 'pedestrian', 'footway', 'path', 'square', 'residential'),
      houseNumber: first('house_number'),
      city: first('city', 'town', 'village', 'municipality', 'hamlet', 'suburb', 'county'),
      postcode: first('postcode'),
      countryCode: first('country_code')?.toUpperCase() ?? null,
    },
  };
}
