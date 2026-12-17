import { extractCleanPincode, normalizeIndianState } from '../src/lib/commerce/location.js';
import { sanitizePlainText } from '../src/lib/commerce/schemas.js';

const PINCODE_RE = /^[1-9][0-9]{5}$/;
const UPSTREAM_TIMEOUT_MS = 5500;
const USER_AGENT = 'ParadieseStorefront/1.0 (+https://paradiesesundrycrunchy.com)';

function getQueryParams(req) {
  if (req.query && typeof req.query === 'object' && Object.keys(req.query).length > 0) {
    return req.query;
  }
  if (typeof req.url === 'string') {
    const url = new URL(req.url, 'http://localhost');
    return Object.fromEntries(url.searchParams.entries());
  }
  return {};
}

async function fetchJsonWithTimeout(url, timeoutMs = UPSTREAM_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Upstream returned HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function joinUniqueParts(parts, maxLength = 160) {
  const seen = new Set();
  const cleaned = [];
  for (const raw of parts) {
    const item = sanitizePlainText(raw || '', 100);
    if (!item) continue;
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(item);
  }
  return cleaned.join(', ').slice(0, maxLength);
}

async function lookupIndiaPost(pincode) {
  const data = await fetchJsonWithTimeout(
    `https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`
  );
  const entry = Array.isArray(data) ? data[0] : null;
  if (!entry || entry.Status !== 'Success' || !Array.isArray(entry.PostOffice)) {
    return null;
  }

  const offices = entry.PostOffice;
  if (offices.length === 0) return null;

  const primary =
    offices.find((po) => String(po.DeliveryStatus || '').toLowerCase() === 'delivery') ||
    offices[0];

  const district = sanitizePlainText(primary.District || '', 80);
  const block =
    primary.Block && String(primary.Block).toUpperCase() !== 'NA'
      ? sanitizePlainText(primary.Block, 80)
      : '';
  const city = district || block || sanitizePlainText(primary.Region || '', 80);
  const state =
    normalizeIndianState(primary.State) || sanitizePlainText(primary.State || '', 80);

  const localities = [];
  const seenNames = new Set();
  for (const po of offices) {
    const name = sanitizePlainText(po.Name || '', 80);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    localities.push(name);
    if (localities.length >= 8) break;
  }

  return {
    provider: 'india-post',
    pincode,
    city,
    district,
    state,
    localities,
    attribution: 'India Post PIN Directory',
  };
}

async function reverseWithGeoapify(lat, lng, apiKey) {
  const url = `https://api.geoapify.com/v1/geocode/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&format=json&lang=en&apiKey=${encodeURIComponent(apiKey)}`;
  const data = await fetchJsonWithTimeout(url);
  const r = Array.isArray(data?.results) ? data.results[0] : null;
  if (!r) return null;

  return {
    provider: 'geoapify',
    countryCode: String(r.country_code || '').toLowerCase(),
    pincode: extractCleanPincode(r.postcode),
    city: sanitizePlainText(r.city || r.town || r.village || r.state_district || r.county || '', 80),
    state: normalizeIndianState(r.state || ''),
    locality: joinUniqueParts([
      r.suburb || r.district || r.neighbourhood,
      r.street,
    ]),
    attribution: '© Geoapify · © OpenStreetMap contributors',
  };
}

async function reverseWithLocationIq(lat, lng, apiKey) {
  const url = `https://us1.locationiq.com/v1/reverse?key=${encodeURIComponent(apiKey)}&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&format=json`;
  const data = await fetchJsonWithTimeout(url);
  const addr = data?.address;
  if (!addr || typeof addr !== 'object') return null;

  return {
    provider: 'locationiq',
    countryCode: String(addr.country_code || '').toLowerCase(),
    pincode: extractCleanPincode(addr.postcode),
    city: sanitizePlainText(
      addr.city || addr.town || addr.village || addr.state_district || addr.county || '',
      80
    ),
    state: normalizeIndianState(addr.state || ''),
    locality: joinUniqueParts([
      addr.neighbourhood || addr.suburb || addr.residential || addr.city_district,
      addr.road,
    ]),
    attribution: '© LocationIQ · © OpenStreetMap contributors',
  };
}

async function reverseWithPhoton(lat, lng) {
  const url = `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
  const data = await fetchJsonWithTimeout(url);
  const props = Array.isArray(data?.features) ? data.features[0]?.properties : null;
  if (!props || typeof props !== 'object') return null;

  const streetPart = props.street || (props.type === 'street' ? props.name : '');
  return {
    provider: 'photon',
    countryCode: String(props.countrycode || '').toLowerCase(),
    pincode: extractCleanPincode(props.postcode),
    city: sanitizePlainText(props.city || props.county || props.district || '', 80),
    state: normalizeIndianState(props.state || ''),
    locality: joinUniqueParts([props.locality || props.district, streetPart]),
    attribution: '© OpenStreetMap contributors',
  };
}

async function resolveCoordinates(lat, lng) {
  const providers = [];
  if (process.env.GEOAPIFY_API_KEY) {
    providers.push(() => reverseWithGeoapify(lat, lng, process.env.GEOAPIFY_API_KEY));
  }
  if (process.env.LOCATIONIQ_API_KEY) {
    providers.push(() => reverseWithLocationIq(lat, lng, process.env.LOCATIONIQ_API_KEY));
  }
  providers.push(() => reverseWithPhoton(lat, lng));

  let resolved = null;
  let lastError = null;
  for (const attempt of providers) {
    try {
      const candidate = await attempt();
      if (candidate) {
        resolved = candidate;
        break;
      }
    } catch (err) {
      lastError = err;
    }
  }

  if (!resolved) {
    throw lastError || new Error('No geocoding result');
  }

  if (resolved.countryCode && resolved.countryCode !== 'in') {
    return { outOfIndia: true, countryCode: resolved.countryCode };
  }

  // Enrich missing city/state or locality list using official India Post data when PIN was found
  let localities = [];
  if (resolved.pincode) {
    try {
      const postal = await lookupIndiaPost(resolved.pincode);
      if (postal) {
        if (!resolved.city && postal.city) resolved.city = postal.city;
        if (!resolved.state && postal.state) resolved.state = postal.state;
        localities = postal.localities;
      }
    } catch {
      // Secondary enrichment failure is non-fatal
    }
  }

  return {
    outOfIndia: false,
    provider: resolved.provider,
    pincode: resolved.pincode,
    city: resolved.city,
    state: resolved.state,
    locality: resolved.locality,
    localities,
    attribution: resolved.attribution,
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const query = getQueryParams(req);
  const rawPincode = query.pincode;
  const rawLat = query.lat;
  const rawLng = query.lng ?? query.lon;

  // Mode 1: PIN code lookup
  if (rawPincode !== undefined && rawPincode !== '') {
    const pincode = String(rawPincode).trim();
    if (!PINCODE_RE.test(pincode)) {
      return res.status(400).json({ error: 'Enter a valid 6-digit Indian PIN code.' });
    }

    try {
      const postal = await lookupIndiaPost(pincode);
      if (!postal) {
        return res.status(404).json({
          error: 'PIN code not found. Please check or enter City & State manually.',
        });
      }

      res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
      return res.status(200).json({
        ok: true,
        mode: 'pincode',
        ...postal,
      });
    } catch (err) {
      console.error('[location] PIN lookup failed:', err?.message || err);
      return res.status(502).json({
        error: 'PIN lookup service unavailable right now. Please enter City & State manually.',
      });
    }
  }

  // Mode 2: GPS reverse geocoding
  if (rawLat !== undefined && rawLng !== undefined && rawLat !== '' && rawLng !== '') {
    const lat = Number(rawLat);
    const lng = Number(rawLng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    }

    try {
      const result = await resolveCoordinates(lat, lng);
      if (result.outOfIndia) {
        return res.status(400).json({
          error: 'Detected location appears outside India. We currently deliver across India only.',
        });
      }

      res.setHeader('Cache-Control', 'private, no-store');
      return res.status(200).json({
        ok: true,
        mode: 'coordinates',
        provider: result.provider,
        pincode: result.pincode,
        city: result.city,
        state: result.state,
        locality: result.locality,
        localities: result.localities,
        attribution: result.attribution,
      });
    } catch (err) {
      console.error('[location] Reverse geocode failed:', err?.message || err);
      return res.status(502).json({
        error: 'Could not detect address from GPS right now. Try entering your 6-digit PIN code.',
      });
    }
  }

  return res.status(400).json({
    error: 'Provide either ?pincode=XXXXXX or ?lat=...&lng=... query parameters.',
  });
}
