import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import locationHandler from '../../api/location';
import { products } from '../../src/data/products';
import { CartProvider } from '../../src/context/CartContext';
import CheckoutPage from '../../src/pages/CheckoutPage';
import {
  extractCleanPincode,
  INDIAN_STATES,
  normalizeIndianState,
} from '../../src/lib/commerce/location';

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(key, val) {
      this.headers[key] = val;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

const sampleCartItem = {
  sku: products[0].variants[0].sku,
  slug: products[0].slug,
  name: products[0].name,
  variantLabel: products[0].variants[0].weightLabel,
  unitPricePaise: products[0].variants[0].pricePaise,
  image: products[0].image,
  quantity: 1,
  gstRatePercent: 5,
};

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.GEOAPIFY_API_KEY;
  delete process.env.LOCATIONIQ_API_KEY;
});

describe('Location Normalization Helpers', () => {
  it('normalizes legacy and API-variant Indian states to canonical INDIAN_STATES', () => {
    expect(INDIAN_STATES).toHaveLength(36);
    expect(normalizeIndianState('Orissa')).toBe('Odisha');
    expect(normalizeIndianState('Pondicherry')).toBe('Puducherry');
    expect(normalizeIndianState('NCT of Delhi')).toBe('Delhi');
    expect(normalizeIndianState('Jammu & Kashmir')).toBe('Jammu and Kashmir');
    expect(normalizeIndianState('Maharashtra')).toBe('Maharashtra');
    expect(normalizeIndianState('California')).toBeNull();
  });

  it('extracts valid 6-digit Indian PIN codes and ignores invalid codes', () => {
    expect(extractCleanPincode('421302')).toBe('421302');
    expect(extractCleanPincode('Thane - 421302, MH')).toBe('421302');
    expect(extractCleanPincode('012345')).toBe('');
    expect(extractCleanPincode('12345')).toBe('');
  });
});

describe('/api/location Endpoint', () => {
  it('rejects non-GET requests and invalid query inputs', async () => {
    const resPost = createMockRes();
    await locationHandler({ method: 'POST' }, resPost);
    expect(resPost.statusCode).toBe(405);

    const resEmpty = createMockRes();
    await locationHandler({ method: 'GET', url: '/api/location' }, resEmpty);
    expect(resEmpty.statusCode).toBe(400);

    const resBadPin = createMockRes();
    await locationHandler({ method: 'GET', query: { pincode: '00123' } }, resBadPin);
    expect(resBadPin.statusCode).toBe(400);

    const resBadCoords = createMockRes();
    await locationHandler({ method: 'GET', query: { lat: '99', lng: '73' } }, resBadCoords);
    expect(resBadCoords.statusCode).toBe(400);
  });

  it('resolves valid PIN code via India Post and caches edge response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          Status: 'Success',
          PostOffice: [
            {
              Name: 'Bhiwandi',
              DeliveryStatus: 'Delivery',
              District: 'Thane',
              Block: 'Bhiwandi',
              State: 'Maharashtra',
            },
            {
              Name: 'Mandai',
              DeliveryStatus: 'Non-Delivery',
              District: 'Thane',
              Block: 'Bhiwandi',
              State: 'Maharashtra',
            },
          ],
        },
      ],
    });

    const res = createMockRes();
    await locationHandler({ method: 'GET', query: { pincode: '421302' } }, res);
    expect(res.statusCode).toBe(200);
    expect(res.headers['Cache-Control']).toContain('s-maxage=86400');
    expect(res.body).toMatchObject({
      ok: true,
      mode: 'pincode',
      pincode: '421302',
      city: 'Thane',
      state: 'Maharashtra',
      localities: ['Bhiwandi', 'Mandai'],
    });
  });

  it('returns 404 when India Post reports PIN code not found', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => [{ Status: 'Error', PostOffice: null }],
    });

    const res = createMockRes();
    await locationHandler({ method: 'GET', query: { pincode: '999999' } }, res);
    expect(res.statusCode).toBe(404);
  });

  it('reverse-geocodes coordinates and enriches missing city/state via India Post', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          features: [
            {
              properties: {
                countrycode: 'IN',
                postcode: '421302',
                locality: 'Mandai Road',
                street: 'Gurudev Plaza',
              },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          {
            Status: 'Success',
            PostOffice: [
              {
                Name: 'Bhiwandi',
                DeliveryStatus: 'Delivery',
                District: 'Thane',
                State: 'Maharashtra',
              },
            ],
          },
        ],
      });

    const res = createMockRes();
    await locationHandler({ method: 'GET', query: { lat: '19.29', lng: '73.06' } }, res);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.statusCode).toBe(200);
    expect(res.headers['Cache-Control']).toBe('private, no-store');
    expect(res.body).toMatchObject({
      ok: true,
      mode: 'coordinates',
      provider: 'photon',
      pincode: '421302',
      city: 'Thane',
      state: 'Maharashtra',
      locality: 'Mandai Road, Gurudev Plaza',
    });
  });

  it('rejects coordinates detected outside India', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        features: [
          {
            properties: {
              countrycode: 'us',
              postcode: '10118',
              city: 'New York',
              state: 'New York',
            },
          },
        ],
      }),
    });

    const res = createMockRes();
    await locationHandler({ method: 'GET', query: { lat: '40.74', lng: '-73.98' } }, res);
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/across India only/i);
  });
});

describe('CheckoutPage Location Autofill UX', () => {
  it('auto-fills City & State on valid 6-digit PIN without overwriting manually edited City', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/api/location?pincode=560001')) {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            mode: 'pincode',
            pincode: '560001',
            city: 'Bengaluru',
            state: 'Karnataka',
            localities: ['Bengaluru G.P.O.', 'Vidhana Soudha'],
            attribution: 'India Post PIN Directory',
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    });

    render(
      <MemoryRouter>
        <CartProvider initialItems={[sampleCartItem]}>
          <CheckoutPage />
        </CartProvider>
      </MemoryRouter>
    );

    const pinInput = screen.getByLabelText(/PIN Code/i);
    const cityInput = screen.getByLabelText(/City \*/i);
    const stateSelect = screen.getByLabelText(/State \*/i);

    fireEvent.change(pinInput, { target: { value: '560001' } });

    await waitFor(() => {
      expect(cityInput).toHaveValue('Bengaluru');
      expect(stateSelect).toHaveValue('Karnataka');
    });
    expect(screen.getByText(/PIN verified: Bengaluru, Karnataka/i)).toBeInTheDocument();

    // User manually overrides City; subsequent PIN change preserves user's manual City
    fireEvent.change(cityInput, { target: { value: 'Whitefield' } });
    fireEvent.change(pinInput, { target: { value: '560066' } });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        ok: true,
        mode: 'pincode',
        pincode: '560066',
        city: 'Bengaluru Urban',
        state: 'Karnataka',
        localities: ['Whitefield'],
      }),
    });

    await waitFor(() => {
      expect(cityInput).toHaveValue('Whitefield');
    });
  });

  it('fills location from GPS when Use Current Location is clicked and preserves line1', async () => {
    const getCurrentPositionMock = vi.fn((success) => {
      success({ coords: { latitude: 19.2981, longitude: 73.0631 } });
    });
    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: getCurrentPositionMock },
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/api/location?lat=')) {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            mode: 'coordinates',
            pincode: '421302',
            city: 'Thane',
            state: 'Maharashtra',
            locality: 'Mandai Road, Bhiwandi',
            localities: ['Bhiwandi'],
            attribution: '© OpenStreetMap contributors',
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    });

    render(
      <MemoryRouter>
        <CartProvider initialItems={[sampleCartItem]}>
          <CheckoutPage />
        </CartProvider>
      </MemoryRouter>
    );

    const line1Input = screen.getByLabelText(/House \/ Flat \/ Street Address/i);
    fireEvent.change(line1Input, { target: { value: 'House 100, Shop 8' } });

    fireEvent.click(screen.getByRole('button', { name: /Use Current Location/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/PIN Code/i)).toHaveValue('421302');
      expect(screen.getByLabelText(/City \*/i)).toHaveValue('Thane');
      expect(screen.getByLabelText(/State \*/i)).toHaveValue('Maharashtra');
      expect(screen.getByLabelText(/Landmark \/ Area/i)).toHaveValue('Mandai Road, Bhiwandi');
    });
    expect(line1Input).toHaveValue('House 100, Shop 8');
  });

  it('shows helpful fallback guidance when geolocation permission is denied', async () => {
    const getCurrentPositionMock = vi.fn((_success, error) => {
      error({ code: 1 });
    });
    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: getCurrentPositionMock },
    });

    render(
      <MemoryRouter>
        <CartProvider initialItems={[sampleCartItem]}>
          <CheckoutPage />
        </CartProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Use Current Location/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Location permission denied\. Enter your 6-digit PIN code/i)
      ).toBeInTheDocument();
    });
  });
});
