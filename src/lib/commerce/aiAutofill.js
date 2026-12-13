import { sanitizePlainText } from './schemas.js';
import { stripBase64Prefix } from './storage.js';

const DEFAULT_NEON_AI_BASE_URL =
  'https://br-dark-wind-biyhz5cr-api.ai.c-5.ap-southeast-1.aws.neon.tech';

const CATEGORY_MAP = {
  vegetable: 'Vegetable Powder',
  spice: 'Spice Powder',
  superfood: 'Superfood & Fruit',
};

const SYSTEM_PROMPT = `You are a culinary catalog merchandiser for "Paradiese — Sundry Crunchy", an Indian brand producing 100% pure solar/air-dehydrated vegetable powders, whole & ground spices, and superfood fruit powders from Bhiwandi, Maharashtra.
Given a product photo (and optional hint), return ONLY valid JSON matching this exact shape (no markdown code fences):
{
  "name": "Product Name (e.g. Turmeric Powder or Spinach Powder)",
  "filterCategory": "vegetable" | "spice" | "superfood",
  "category": "Vegetable Powder" | "Spice Powder" | "Superfood & Fruit",
  "hsnCode": "6-8 digit GST HSN code (e.g. 071290 for dehydrated veg, 090422 chillies, 091030 turmeric, 091011 ginger, 081350 fruit mix)",
  "gstRatePercent": 5,
  "shelfLifeMonths": 12,
  "tagline": "Crisp 5-10 word commercial tagline",
  "description": "2-3 appetizing, factual Indian kitchen & B2B culinary sentences.",
  "ingredients": "100% Pure Dehydrated ... (Zero additives, zero artificial colour)",
  "storage": "Store in a cool, dry place away from direct sunlight; reseal zipper pouch tightly.",
  "sensoryNote": "Short aroma/colour/taste profile in 6-10 words",
  "badge": "New Launch",
  "applications": ["Curries", "Soups", "Spice Rubs", "Smoothies"],
  "skuPrefix": "3-5 uppercase code after PRD-, e.g. TUR",
  "variants": [
    { "weightLabel": "100 g", "weightGrams": 100, "priceRupees": 129, "mrpRupees": 159 },
    { "weightLabel": "200 g", "weightGrams": 200, "priceRupees": 229, "mrpRupees": 279 },
    { "weightLabel": "500 g", "weightGrams": 500, "priceRupees": 499, "mrpRupees": 629 },
    { "weightLabel": "1 kg", "weightGrams": 1000, "priceRupees": 949, "mrpRupees": 1199 }
  ]
}`;

export function isAiAutofillConfigured() {
  return Boolean(process.env.GEMINI_API_KEY || process.env.NEON_AI_GATEWAY_TOKEN);
}

export function toProductSlug(name) {
  return sanitizePlainText(String(name || ''), 80)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `product-${Date.now().toString(36)}`;
}

export function normalizeAiDraft(rawObj) {
  const filterCat = ['vegetable', 'spice', 'superfood'].includes(rawObj?.filterCategory)
    ? rawObj.filterCategory
    : 'spice';

  const name = sanitizePlainText(String(rawObj?.name || 'New Pantry Powder'), 140) || 'New Pantry Powder';
  const cleanPrefixLetters = sanitizePlainText(String(rawObj?.skuPrefix || ''), 8)
    .toUpperCase()
    .replace(/^PRD-/, '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  const derivedLetters = name
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 3);
  const skuPrefix = `PRD-${cleanPrefixLetters || derivedLetters || 'NEW'}`;

  const hsnRaw = String(rawObj?.hsnCode || '').replace(/\D/g, '');
  const hsnCode = hsnRaw.length >= 4 && hsnRaw.length <= 10 ? hsnRaw : '071290';

  const defaultVariants = [
    { weightLabel: '100 g', weightGrams: 100, priceRupees: 129, mrpRupees: 159 },
    { weightLabel: '200 g', weightGrams: 200, priceRupees: 229, mrpRupees: 279 },
    { weightLabel: '500 g', weightGrams: 500, priceRupees: 499, mrpRupees: 629 },
    { weightLabel: '1 kg', weightGrams: 1000, priceRupees: 949, mrpRupees: 1199 },
  ];

  const sourceVariants =
    Array.isArray(rawObj?.variants) && rawObj.variants.length > 0
      ? rawObj.variants.slice(0, 6)
      : defaultVariants;

  const variants = sourceVariants.map((v, idx) => {
    const fallback = defaultVariants[idx] || defaultVariants[0];
    const weightGrams =
      Number.isFinite(Number(v?.weightGrams)) && Number(v.weightGrams) >= 10
        ? Math.min(50000, Math.round(Number(v.weightGrams)))
        : fallback.weightGrams;
    const priceRupees =
      Number.isFinite(Number(v?.priceRupees)) && Number(v.priceRupees) >= 10
        ? Math.round(Number(v.priceRupees))
        : fallback.priceRupees;
    const mrpRupees =
      Number.isFinite(Number(v?.mrpRupees)) && Number(v.mrpRupees) >= priceRupees
        ? Math.round(Number(v.mrpRupees))
        : Math.round(priceRupees * 1.2);
    return {
      weightLabel: sanitizePlainText(String(v?.weightLabel || fallback.weightLabel), 24),
      weightGrams,
      pricePaise: priceRupees * 100,
      mrpPaise: mrpRupees * 100,
      qtyAvailable: 100,
      b2bMinQty: 5,
      isActive: true,
    };
  });

  const apps = Array.isArray(rawObj?.applications)
    ? rawObj.applications
        .map((a) => sanitizePlainText(String(a || ''), 60))
        .filter(Boolean)
        .slice(0, 8)
    : [];

  return {
    name,
    slug: toProductSlug(name),
    skuPrefix,
    filterCategory: filterCat,
    category: sanitizePlainText(String(rawObj?.category || CATEGORY_MAP[filterCat]), 80),
    hsnCode,
    gstRatePercent:
      Number.isFinite(Number(rawObj?.gstRatePercent)) && Number(rawObj.gstRatePercent) >= 0
        ? Math.min(28, Math.round(Number(rawObj.gstRatePercent)))
        : 5,
    shelfLifeMonths:
      Number.isFinite(Number(rawObj?.shelfLifeMonths)) && Number(rawObj.shelfLifeMonths) >= 1
        ? Math.min(60, Math.round(Number(rawObj.shelfLifeMonths)))
        : 12,
    tagline:
      sanitizePlainText(String(rawObj?.tagline || 'Pure small-batch dehydrated Indian produce'), 160) ||
      'Pure small-batch dehydrated Indian produce',
    description:
      sanitizePlainText(
        String(
          rawObj?.description ||
            'Gently dehydrated at controlled temperature to preserve natural colour, aroma, and micronutrients.'
        ),
        1800
      ) ||
      'Gently dehydrated at controlled temperature to preserve natural colour, aroma, and micronutrients.',
    ingredients:
      sanitizePlainText(String(rawObj?.ingredients || `100% Pure ${name} (Zero additives)`), 380) ||
      `100% Pure ${name}`,
    storage:
      sanitizePlainText(
        String(
          rawObj?.storage ||
            'Store in a cool, dry place away from moisture; reseal zipper pouch tightly.'
        ),
        280
      ),
    sensoryNote: sanitizePlainText(String(rawObj?.sensoryNote || ''), 240),
    badge: sanitizePlainText(String(rawObj?.badge || 'New Launch'), 60),
    applications: apps.length > 0 ? apps : ['Curries', 'Soups', 'Seasoning', 'Meal Prep'],
    variants,
  };
}

function parseJsonModelText(text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('AI returned an empty response.');
  }
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('AI response did not contain valid JSON.');
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

async function callGeminiVision({ cleanBase64, mimeType, hintName }) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const userText = hintName
    ? `Analyze this product image (hint from admin: "${hintName}") and return JSON.`
    : 'Analyze this product image and return JSON.';

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [
          {
            role: 'user',
            parts: [
              { text: userText },
              { inlineData: { mimeType, data: cleanBase64 } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    }
  );

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(json?.error?.message || `Gemini API failed (${res.status})`);
    err.code = 'GEMINI_FAILED';
    throw err;
  }

  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return {
    provider: `gemini:${model}`,
    raw: parseJsonModelText(rawText),
  };
}

async function callNeonGatewayVision({ cleanBase64, mimeType, hintName }) {
  const token = process.env.NEON_AI_GATEWAY_TOKEN;
  const baseUrl = (process.env.NEON_AI_GATEWAY_BASE_URL || DEFAULT_NEON_AI_BASE_URL).replace(
    /\/+$/,
    ''
  );
  const model = process.env.NEON_AI_MODEL || 'gpt-5-mini';
  const userText = hintName
    ? `Analyze this product image (hint from admin: "${hintName}") and return JSON.`
    : 'Analyze this product image and return JSON.';

  const res = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: userText },
            {
              type: 'image_url',
              image_url: { url: `data:${mimeType};base64,${cleanBase64}` },
            },
          ],
        },
      ],
    }),
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (json?.unavailable_reason === 'paid_plan_required' || res.status === 403) {
      const err = new Error(
        'Neon AI Gateway requires prepaid credits on Neon Billing, or set a free GEMINI_API_KEY in Vercel Environment Variables.'
      );
      err.code = 'AI_CREDITS_REQUIRED';
      err.recoveryUrl = json?.recovery_url || '';
      throw err;
    }
    const err = new Error(json?.error?.message || `Neon AI Gateway failed (${res.status})`);
    err.code = 'AI_GATEWAY_FAILED';
    throw err;
  }

  const rawText = json?.choices?.[0]?.message?.content || '';
  return {
    provider: `neon-gateway:${model}`,
    raw: parseJsonModelText(rawText),
  };
}

export async function extractProductDraftFromImage({ base64Data, mimeType, hintName = '' }) {
  if (!isAiAutofillConfigured()) {
    const err = new Error(
      'No AI vision key is configured yet. Add GEMINI_API_KEY (free tier) or NEON_AI_GATEWAY_TOKEN in Vercel Environment Variables.'
    );
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }

  const cleanBase64 = stripBase64Prefix(base64Data);
  const safeHint = sanitizePlainText(hintName, 120);

  let result;
  if (process.env.GEMINI_API_KEY) {
    try {
      result = await callGeminiVision({ cleanBase64, mimeType, hintName: safeHint });
    } catch (geminiErr) {
      if (process.env.NEON_AI_GATEWAY_TOKEN) {
        result = await callNeonGatewayVision({ cleanBase64, mimeType, hintName: safeHint });
      } else {
        throw geminiErr;
      }
    }
  } else {
    result = await callNeonGatewayVision({ cleanBase64, mimeType, hintName: safeHint });
  }

  return {
    provider: result.provider,
    draft: normalizeAiDraft(result.raw),
  };
}
