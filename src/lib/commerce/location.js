/**
 * Canonical Indian states and union territories plus normalization helpers
 * shared across server geocoding proxies and checkout validation.
 */
export const INDIAN_STATES = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const CANONICAL_STATE_BY_LOWER = new Map(
  INDIAN_STATES.map((state) => [state.toLowerCase(), state])
);

const STATE_ALIASES = {
  orissa: 'Odisha',
  pondicherry: 'Puducherry',
  uttaranchal: 'Uttarakhand',
  delhi: 'Delhi',
  'new delhi': 'Delhi',
  'nct of delhi': 'Delhi',
  'national capital territory of delhi': 'Delhi',
  'jammu & kashmir': 'Jammu and Kashmir',
  'andaman & nicobar islands': 'Andaman and Nicobar Islands',
  'andaman & nicobar': 'Andaman and Nicobar Islands',
  'andaman and nicobar': 'Andaman and Nicobar Islands',
  'dadra and nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman & diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'dadra & nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'dadra & nagar haveli and daman & diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'the dadra and nagar haveli and daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
  chattisgarh: 'Chhattisgarh',
  telengana: 'Telangana',
  tamilnadu: 'Tamil Nadu',
};

/**
 * Normalize legacy or API-variant Indian state/UT strings to canonical `INDIAN_STATES` entries.
 * @param {string | null | undefined} rawState
 * @returns {string | null}
 */
export function normalizeIndianState(rawState) {
  if (typeof rawState !== 'string') return null;
  const cleaned = rawState.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!cleaned) return null;

  const direct = CANONICAL_STATE_BY_LOWER.get(cleaned) || STATE_ALIASES[cleaned];
  if (direct) return direct;

  const ampersandNormalized = cleaned.replace(/\s*&\s*/g, ' and ');
  return (
    CANONICAL_STATE_BY_LOWER.get(ampersandNormalized) ||
    STATE_ALIASES[ampersandNormalized] ||
    null
  );
}

/**
 * Extract a valid 6-digit Indian PIN code from arbitrary API text.
 * @param {string | number | null | undefined} rawPincode
 * @returns {string}
 */
export function extractCleanPincode(rawPincode) {
  if (rawPincode === null || rawPincode === undefined) return '';
  const match = String(rawPincode).match(/\b([1-9][0-9]{5})\b/);
  return match ? match[1] : '';
}
