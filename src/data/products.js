// Centralized Product & Brand Information for Paradiese Sundry Crunchy
// "Taste Never Ends"

const WEIGHT_GRAMS_BY_LABEL = {
  '100 g': 100,
  '200 g': 200,
  '500 g': 500,
  '1 kg': 1000,
};

const STANDARD_PACK_SIZES = ['100 g', '200 g', '500 g', '1 kg'];

// Realistic tier multipliers relative to 100g base pack
const PACK_MULTIPLIER = {
  '100 g': 1,
  '200 g': 1.85,
  '500 g': 4.3,
  '1 kg': 8.0,
};

/**
 * Normalize a catalog entry with commerce-ready SKU variants, sample MRP/selling
 * pricing (in integer paise), HSN/GST metadata, and shelf-life defaults.
 * Replace `basePriceInr` / `baseMrpInr` with live Postgres catalog values in Phase 1.
 */
function defineProduct(entry) {
  const sizes = entry.sizes || STANDARD_PACK_SIZES;
  const variants = sizes.map((weightLabel) => {
    const weightGrams = WEIGHT_GRAMS_BY_LABEL[weightLabel] || 100;
    const weightCode = weightLabel.replace(/\s+/g, '').toUpperCase();
    const mult = PACK_MULTIPLIER[weightLabel] || 1;
    const sellingRupees = Math.round((entry.basePriceInr * mult) / 5) * 5 - 1; // e.g., ₹119, ₹219
    const mrpRupees = Math.round((entry.baseMrpInr * mult) / 5) * 5;

    return {
      sku: `PRD-${entry.skuCode}-${weightCode}`,
      weightLabel,
      weightGrams,
      pricePaise: sellingRupees * 100,
      mrpPaise: mrpRupees * 100,
      inStock: true,
      b2bMinQty: 5,
    };
  });

  return {
    ...entry,
    slug: entry.id,
    skuPrefix: `PRD-${entry.skuCode}`,
    gstRatePercent: entry.gstRatePercent ?? 5,
    shelfLifeMonths: entry.shelfLifeMonths ?? 12,
    b2bEnabled: entry.b2bEnabled ?? true,
    sizes,
    variants,
  };
}

export const productCategories = [
  {
    id: 'all',
    label: 'All Products',
    description: 'Complete range of dehydrated vegetables, aromatic spices, and pure fruit superfoods.',
  },
  {
    id: 'vegetable',
    label: 'Vegetable Powders',
    description: 'Farm-fresh tomatoes, onions, garlic, carrots, and beetroot gently dehydrated with zero fillers.',
  },
  {
    id: 'spice',
    label: 'Spices & Whole',
    description: 'Vibrant chillies, ginger, dhaniya, whole jeera, and black pepper bursting with essential oils.',
  },
  {
    id: 'superfood',
    label: 'Fruits & Superfoods',
    description: 'Nutrient-dense amla, raw banana, shade-dried moringa, and crisp dehydrated exotic fruits.',
  },
];

export const products = [
  // ── Vegetable Powders (HSN Chapter 0712) ──
  defineProduct({
    id: 'tomato-powder',
    skuCode: 'TOM',
    hsnCode: '071290',
    basePriceInr: 120,
    baseMrpInr: 150,
    name: 'Tomato Powder',
    category: 'Vegetable Powder',
    filterCategory: 'vegetable',
    tagline: 'Pure • Natural • Healthy',
    description:
      'Carefully dehydrated tomato powder that adds rich colour, tangy flavour and natural aroma to your cooking. Perfect for instant soups, gravies, marinades, and seasonings.',
    image: '/images/products/tomato-showcase.webp',
    posterImage: '/images/products/tomato-poster.webp',
    applications: ['Soups', 'Curries', 'Snacks', 'Marinades', 'Sauces', 'Beverages'],
    color: '#C0392B',
  }),
  defineProduct({
    id: 'onion-powder',
    skuCode: 'ONI',
    hsnCode: '071220',
    basePriceInr: 110,
    baseMrpInr: 140,
    name: 'Onion Powder',
    category: 'Vegetable Powder',
    filterCategory: 'vegetable',
    tagline: 'Pure • Natural • No Preservatives',
    description:
      'Gently dehydrated onion powder delivering the full savoury depth and sweetness of fresh onions without peeling or crying. Essential for gravies, rubs, and snacks.',
    image: '/images/products/onion-showcase.webp',
    posterImage: '/images/products/onion-poster.webp',
    applications: ['Soups', 'Curries', 'Snacks', 'Marinades', 'Salad Dressings', 'Ready Mixes'],
    color: '#8E44AD',
  }),
  defineProduct({
    id: 'garlic-powder',
    skuCode: 'GAR',
    hsnCode: '071290',
    basePriceInr: 130,
    baseMrpInr: 165,
    name: 'Garlic Powder',
    category: 'Vegetable Powder',
    filterCategory: 'vegetable',
    tagline: 'Pure • Natural • Healthy',
    description:
      'Intensely aromatic garlic powder with authentic roasted notes. Dissolves seamlessly into garlic breads, sauces, soups, curries, and dry rubs.',
    image: '/images/products/garlic-showcase.webp',
    posterImage: '/images/products/garlic-poster.webp',
    applications: ['Soups', 'Curries', 'Snacks', 'Marinades', 'Salad Dressings', 'Ready Mixes'],
    color: '#B8860B',
  }),
  defineProduct({
    id: 'carrot-powder',
    skuCode: 'CAR',
    hsnCode: '071290',
    basePriceInr: 140,
    baseMrpInr: 175,
    name: 'Carrot Powder',
    category: 'Vegetable Powder',
    filterCategory: 'vegetable',
    tagline: 'Pure • Natural • Healthy',
    description:
      'Sun-ripened carrots dehydrated at gentle temperatures to lock in natural sweetness, beta-carotene, and dietary nutrients. Dissolves easily into broths, bakery batters, baby purees, and pasta sauces.',
    image: '/images/products/carrot-showcase.webp',
    posterImage: '/images/products/carrot-poster.webp',
    applications: ['Soups & Broths', 'Baby Purees', 'Baking & Cakes', 'Pasta & Noodles', 'Smoothies', 'Sauces'],
    color: '#E65100',
  }),
  defineProduct({
    id: 'beetroot-powder',
    skuCode: 'BEE',
    hsnCode: '071290',
    basePriceInr: 150,
    baseMrpInr: 190,
    name: 'Beetroot Powder',
    category: 'Vegetable Powder',
    filterCategory: 'vegetable',
    tagline: 'Pure • Natural • Healthy',
    description:
      'Vivid ruby-red dehydrated beetroot powder full of natural nitrates, betalains, and iron. Lends an exquisite natural magenta color and subtle earthy sweetness to rotis, idlis, red velvet bakes, pre-workout drinks, and soups.',
    image: '/images/products/beetroot-showcase.webp',
    posterImage: '/images/products/beetroot-poster.webp',
    applications: ['Rotis & Idlis', 'Pre-workout Drinks', 'Baking & Red Velvet', 'Soups', 'Smoothies', 'Natural Food Coloring'],
    color: '#880E4F',
  }),

  // ── Spices & Whole (HSN Chapter 09) ──
  defineProduct({
    id: 'red-chilli-powder',
    skuCode: 'RCH',
    hsnCode: '090422',
    basePriceInr: 100,
    baseMrpInr: 130,
    name: 'Red Chilli Powder',
    category: 'Spice Powder',
    filterCategory: 'spice',
    tagline: 'Pure • Natural • Healthy',
    description:
      'Vibrant dehydrated red chilli powder bringing natural heat, deep ruby hue, and bold culinary punch to every regional dish and savoury snack.',
    image: '/images/products/red-chilli-showcase.webp',
    posterImage: '/images/products/red-chilli-poster.webp',
    applications: ['Curries', 'Sabzis', 'Dals', 'Pickles', 'Snacks', 'Rice Dishes'],
    color: '#E74C3C',
  }),
  defineProduct({
    id: 'kashmiri-chilli-powder',
    skuCode: 'KCH',
    hsnCode: '090422',
    basePriceInr: 145,
    baseMrpInr: 180,
    name: 'Kashmiri Chilli Powder',
    category: 'Spice Powder',
    filterCategory: 'spice',
    tagline: 'Rich Color • Mild Heat • Pure Taste',
    description:
      'Celebrated for its brilliant crimson color and gentle warmth. Imparts a luxurious hue to tandoori marinades, curries, pickles, and gravies without overwhelming pungency.',
    image: '/images/products/kashmiri-chilli-showcase.webp',
    posterImage: '/images/products/kashmiri-chilli-poster.webp',
    applications: ['Curries', 'Tandoori', 'Pickles', 'Snacks', 'Soups', 'Rice Dishes'],
    color: '#C0392B',
  }),
  defineProduct({
    id: 'ginger-powder',
    skuCode: 'GIN',
    hsnCode: '091012',
    basePriceInr: 135,
    baseMrpInr: 170,
    name: 'Ginger Powder',
    category: 'Spice Powder',
    filterCategory: 'spice',
    tagline: 'Pure • Natural • Healthy',
    description:
      'Aromatic dehydrated ginger powder packed with warm, zesty spice notes. Convenient to use in morning teas, curries, marinades, bakery items, and savoury snacks.',
    image: '/images/products/ginger-showcase.webp',
    posterImage: '/images/products/ginger-poster.webp',
    applications: ['Soups', 'Curries', 'Snacks', 'Marinades', 'Salad Dressings', 'Beverages'],
    color: '#D4A017',
  }),
  defineProduct({
    id: 'dhaniya-powder',
    skuCode: 'DHA',
    hsnCode: '090922',
    basePriceInr: 95,
    baseMrpInr: 120,
    name: 'Dhaniya Powder',
    category: 'Spice Powder',
    filterCategory: 'spice',
    tagline: 'Pure • Natural • Healthy',
    description:
      'Finely dehydrated and aromatic coriander seed powder with earthy, citrusy undertones. Forms the quintessential fragrant base for Indian gravies, curries, sabzis, rasams, and spice blends.',
    image: '/images/products/dhaniya-showcase.webp',
    posterImage: '/images/products/dhaniya-poster.webp',
    applications: ['Curries', 'Dals & Sambhars', 'Sabzis', 'Spice Mixes', 'Marinades', 'Gravies'],
    color: '#8A6D3B',
  }),
  defineProduct({
    id: 'jeera-whole',
    skuCode: 'JEE',
    hsnCode: '090931',
    basePriceInr: 140,
    baseMrpInr: 175,
    name: 'Jeera Whole',
    category: 'Whole Spice',
    filterCategory: 'spice',
    tagline: 'Pure • Natural • Healthy',
    description:
      'Select premium whole cumin seeds packed with intense warm aroma and essential thymol oils. Essential for tadkas, tempering dals, aromatic pulaos, roasted jeera powder, and digestive brews.',
    image: '/images/products/jeera-whole-showcase.webp',
    posterImage: '/images/products/jeera-whole-poster.webp',
    applications: ['Tadkas & Tempering', 'Biryanis & Pulaos', 'Dals', 'Digestive Drinks', 'Curries', 'Raitas'],
    color: '#6F4E37',
  }),
  defineProduct({
    id: 'black-pepper-powder',
    skuCode: 'BPP',
    hsnCode: '090412',
    basePriceInr: 175,
    baseMrpInr: 220,
    name: 'Black Pepper Powder',
    category: 'Spice Powder',
    filterCategory: 'spice',
    tagline: 'Pure • Natural • Healthy',
    description:
      'Bold and freshly ground dehydrated black pepper powder delivering sharp, pungent heat and rich essential piperine oils. Elevates soups, stir-fries, egg preparations, grilled marinades, and everyday seasoning.',
    image: '/images/products/black-pepper-showcase.webp',
    posterImage: '/images/products/black-pepper-poster.webp',
    applications: ['Soups', 'Marinades', 'Stir-Fries', 'Eggs & Salads', 'Rubs', 'Seasonings'],
    color: '#2C3E50',
  }),

  // ── Fruits & Superfoods ──
  defineProduct({
    id: 'amla-powder',
    skuCode: 'AML',
    hsnCode: '081340',
    basePriceInr: 130,
    baseMrpInr: 165,
    name: 'Amla Powder',
    category: 'Superfood Powder',
    filterCategory: 'superfood',
    tagline: 'Pure • Natural • Healthy',
    description:
      'Nutrient-dense dehydrated Indian gooseberry (Amla) powder, naturally rich in Vitamin C and potent antioxidants. Ideal for wellness smoothies, immunity shots, herbal teas, ayurvedic formulations, and hair & skin care.',
    image: '/images/products/amla-showcase.webp',
    posterImage: '/images/products/amla-poster.webp',
    applications: ['Smoothies', 'Immunity Teas', 'Juices', 'Herbal Mixes', 'Wellness Shots', 'Hair & Skin Care'],
    color: '#5B8C32',
  }),
  defineProduct({
    id: 'banana-powder',
    skuCode: 'BAN',
    hsnCode: '110630',
    basePriceInr: 125,
    baseMrpInr: 160,
    name: 'Banana Powder',
    category: 'Fruit Powder',
    filterCategory: 'superfood',
    tagline: 'Pure • Natural • Healthy',
    description:
      'Naturally dehydrated raw banana powder loaded with resistant starch, potassium, and essential gut-friendly dietary fibre. Perfect for baby foods, smoothies, gluten-free baking, pancakes, and health milkshakes.',
    image: '/images/products/banana-showcase.webp',
    posterImage: '/images/products/banana-poster.webp',
    applications: ['Baby Foods', 'Smoothies', 'Baking & Pancakes', 'Milkshakes', 'Porridges', 'Desserts'],
    color: '#E5A823',
  }),
  defineProduct({
    id: 'moringa-powder',
    skuCode: 'MOR',
    hsnCode: '121190',
    basePriceInr: 165,
    baseMrpInr: 210,
    name: 'Moringa Powder',
    category: 'Superfood Powder',
    filterCategory: 'superfood',
    tagline: 'Pure • Natural • Healthy',
    description:
      '100% pure shade-dried moringa leaf powder, the miracle tree superfood. Exceptionally rich in iron, calcium, plant protein, and multivitamins to elevate green smoothies, soups, rotis, and wellness teas.',
    image: '/images/products/moringa-showcase.webp',
    posterImage: '/images/products/moringa-poster.webp',
    applications: ['Green Smoothies', 'Soups', 'Parathas & Rotis', 'Herbal Teas', 'Salad Sprinkles', 'Daily Health Drinks'],
    color: '#2E6F40',
  }),
  defineProduct({
    id: 'dehydrated-fruits-mix',
    skuCode: 'DFM',
    hsnCode: '081350',
    basePriceInr: 230,
    baseMrpInr: 290,
    name: 'Dehydrated Fruits Mix',
    category: 'Dehydrated Fruit Slice',
    filterCategory: 'superfood',
    tagline: 'Apple • Kiwi • Dragon Fruit',
    description:
      'A premium artisan medley of real dehydrated apple, kiwi, and dragon fruit slices. Packed with natural vitamins, minerals, and crunch without added sugars or preservatives. Ideal for guilt-free snacking, trail mixes, cereals, and mocktails.',
    image: '/images/products/dehydrated-fruits-mix-showcase.webp',
    posterImage: '/images/products/dehydrated-fruits-mix-poster.webp',
    applications: ['Snacking', 'Cereal & Granola', 'Yogurt Bowls', 'Trail Mixes', 'Teas & Mocktails', 'Baking'],
    color: '#C2185B',
    shelfLifeMonths: 9,
  }),
];

// Centralized brand identity, contact, and regulatory configuration
export const brandInfo = {
  name: 'PARADIESE',
  subname: 'SUNDRY CRUNCHY',
  tagline: 'Taste Never Ends',
  category: 'Natural Dehydrated Food Products & Spice Powders',
  description:
    'Thoughtfully dehydrated ingredients that bring the natural flavour, colour and aroma of real food to your everyday cooking.',
  email: 'Paradiesesundrycrunchi@gmail.com',
  phone: '+91 99203 29133',
  whatsapp: '919920329133',
  displayWhatsapp: '+91 99203 29133',
  website: 'paradiesesundrycrunchy.com',
  packagingSizes: STANDARD_PACK_SIZES,
  freeShippingThresholdPaise: 99900, // ₹999.00 free shipping threshold
  standardShippingPaise: 6000, // ₹60.00 flat shipping below threshold
  headOffice: {
    title: 'Head Office',
    line1: 'House No. 100, Shop No. 8, Gurudev Shopping Plaza',
    line2: 'Mandai Road, Near Thakkar Sweet, Thange Aaley',
    cityStateZip: 'Bhiwandi, Thane, Maharashtra, India – 421302',
    full: 'House No. 100, Shop No. 8, Gurudev Shopping Plaza, Mandai Road, Near Thakkar Sweet, Thange Aaley, Bhiwandi, Thane, Maharashtra, India – 421302',
    mapsUrl: 'https://maps.google.com/?q=Gurudev+Shopping+Plaza+Mandai+Road+Bhiwandi+Thane+421302',
  },
  compliance: {
    fssaiLicenseNumber: '11526099000148', // Sample placeholder Maharashtra FSSAI License No.
    isSampleCompliance: true,
    gstin: '27AABCP9999K1Z5', // Sample placeholder Maharashtra GSTIN
    countryOfOrigin: 'India',
    defaultGstRatePercent: 5,
    grievanceOfficer: {
      email: 'Paradiesesundrycrunchi@gmail.com',
      phone: '+91 99203 29133',
    },
  },
};

// Navigation links for top-level storefront sections
export const navLinks = [
  { label: 'Home', href: '#home' },
  { label: 'Collections', href: '#collections', hasDropdown: true },
  { label: 'Shop', href: '#products' },
  { label: 'Quality', href: '#quality' },
  { label: 'Bulk & B2B', href: '#b2b' },
  { label: 'Contact', href: '#contact' },
];

// Culinary applications
export const culinaryApplications = [
  {
    name: 'Soups & Stews',
    tag: 'Instant Richness',
    description: 'Instant body, deep aroma, and comforting warmth with zero prep time.',
    image: '/images/culinary/soups.webp',
  },
  {
    name: 'Curries & Gravies',
    tag: 'Authentic Flavour',
    description: 'Vibrant natural color and hearty base texture for everyday curries.',
    image: '/images/culinary/curries.webp',
  },
  {
    name: 'Crunchy Snacks',
    tag: 'Even Dusting',
    description: 'Fine powders cling perfectly to makhanas, chips, nuts, and savouries.',
    image: '/images/culinary/snacks.webp',
  },
  {
    name: 'Marinades & Rubs',
    tag: 'Deep Infusion',
    description: 'Uniform spice distribution that seals flavor into paneer, tofu, or meats.',
    image: '/images/culinary/marinades.webp',
  },
  {
    name: 'Sauces & Dips',
    tag: 'Silky Texture',
    description: 'Blends seamlessly without clumping into chutneys, ketchups, and spreads.',
    image: '/images/culinary/sauces.webp',
  },
  {
    name: 'Rice Dishes & Biryanis',
    tag: 'Aromatic Finish',
    description: 'Subtle fragrant warmth layered evenly throughout pulaos and biryanis.',
    image: '/images/culinary/rice-dishes.webp',
  },
];
