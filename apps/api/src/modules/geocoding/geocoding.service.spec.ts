import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { GEOCODING_BUSY, GEOCODING_UNAVAILABLE, GeocodingService } from './geocoding.service.js';

const place = {
  lat: '52.5170365',
  lon: '13.3888599',
  display_name: '12, Unter den Linden, Mitte, Berlin, 10117, Deutschland',
  address: { house_number: '12', road: 'Unter den Linden', city: 'Berlin', postcode: '10117', country_code: 'de' },
};

function setup(env: Record<string, unknown> = {}, response: () => Response = () => Response.json([place])) {
  const config = {
    GEOCODING_ENABLED: true,
    GEOCODING_URL: 'https://nominatim.example.org',
    GEOCODING_USER_AGENT: 'GearFlow/0.1 (test)',
    GEOCODING_EMAIL: '',
    GEOCODING_COUNTRY_CODES: [],
    ...env,
  };
  let clock = 1_000_000;
  const fetchMock = vi.fn(async (_url: URL, _init?: RequestInit) => response());
  const sleep = vi.fn(async (ms: number) => {
    clock += ms;
  });
  const service = new GeocodingService(
    { get: (key: string) => config[key as keyof typeof config] } as unknown as ConfigService as never,
    { fetch: fetchMock as unknown as typeof fetch, now: () => clock, sleep },
  );
  vi.spyOn((service as unknown as { logger: { warn: () => void } }).logger, 'warn').mockImplementation(() => undefined);
  return { service, fetchMock, sleep, advance: (ms: number) => (clock += ms) };
}

type FetchMock = ReturnType<typeof setup>['fetchMock'];
const calledUrl = (fetchMock: FetchMock, index = 0) => new URL(String(fetchMock.mock.calls[index][0]));

describe('GeocodingService', () => {
  it('searches with an identifying User-Agent and returns structured addresses', async () => {
    const { service, fetchMock } = setup();

    const results = await service.search('  Unter den   Linden 12, Berlin ');

    const url = calledUrl(fetchMock);
    expect(url.origin + url.pathname).toBe('https://nominatim.example.org/search');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: 'Unter den Linden 12, Berlin',
      format: 'jsonv2',
      addressdetails: '1',
      limit: '5',
    });
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('User-Agent')).toBe('GearFlow/0.1 (test)');
    expect(results).toEqual([
      {
        label: place.display_name,
        latitude: 52.5170365,
        longitude: 13.3888599,
        address: { street: 'Unter den Linden', houseNumber: '12', city: 'Berlin', postcode: '10117', countryCode: 'DE' },
      },
    ]);
  });

  it('adds the contact email and country filter when configured', async () => {
    const { service, fetchMock } = setup({ GEOCODING_EMAIL: 'ops@example.org', GEOCODING_COUNTRY_CODES: ['de', 'at'] });
    await service.search('Berlin');
    expect(calledUrl(fetchMock).searchParams.get('email')).toBe('ops@example.org');
    expect(calledUrl(fetchMock).searchParams.get('countrycodes')).toBe('de,at');
  });

  it('answers repeated searches from the cache', async () => {
    const { service, fetchMock } = setup();
    await service.search('Berlin Mitte');
    await service.search('berlin mitte');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('spaces requests at least one second apart (provider usage policy)', async () => {
    const { service, fetchMock, sleep } = setup();
    await Promise.all([service.search('first'), service.search('second'), service.search('third')]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([1100, 1100]);
  });

  it('does not wait when the previous request was long enough ago', async () => {
    const { service, sleep, advance } = setup();
    await service.search('first');
    advance(5_000);
    await service.search('second');
    expect(sleep).not.toHaveBeenCalled();
  });

  it('refuses requests instead of building up a long queue', async () => {
    const { service } = setup();
    const results = await Promise.allSettled(Array.from({ length: 7 }, (_, i) => service.search(`query ${i}`)));
    const rejected = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
    expect(rejected).toHaveLength(2);
    expect(rejected[0].reason.message).toBe(GEOCODING_BUSY);
  });

  it('looks up the address at a map position, rounded for caching', async () => {
    const { service, fetchMock } = setup({}, () => Response.json(place));
    const result = await service.reverse(52.51703651234, 13.38885991234);
    expect(Object.fromEntries(calledUrl(fetchMock).searchParams)).toMatchObject({ lat: '52.51704', lon: '13.38886', zoom: '18' });
    expect(result?.address.city).toBe('Berlin');
    await service.reverse(52.517036, 13.388859);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns null when nothing is found at a position', async () => {
    const { service } = setup({}, () => Response.json({ error: 'Unable to geocode' }));
    expect(await service.reverse(0, 0)).toBeNull();
  });

  it.each([
    ['a network failure', () => Promise.reject(new Error('ECONNRESET')), GEOCODING_UNAVAILABLE],
    ['a server error', () => new Response('oops', { status: 500 }), GEOCODING_UNAVAILABLE],
    ['provider rate limiting', () => new Response('slow down', { status: 429 }), GEOCODING_BUSY],
  ])('reports %s as a friendly 503', async (_label, response, message) => {
    const { service } = setup({}, response as () => Response);
    const error = await service.search('Berlin').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as Error).message).toBe(message);
  });

  it('sends nothing when address search is switched off', async () => {
    const { service, fetchMock } = setup({ GEOCODING_ENABLED: false });
    await expect(service.search('Berlin')).rejects.toThrow(GEOCODING_UNAVAILABLE);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('skips results without usable coordinates', async () => {
    const { service } = setup({}, () => Response.json([place, { display_name: 'Nowhere', lat: 'x', lon: 'y' }]));
    expect(await service.search('Berlin')).toHaveLength(1);
  });
});
