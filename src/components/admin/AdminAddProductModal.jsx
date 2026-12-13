import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { paiseToRupeesInput, rupeesInputToPaise } from './adminFormatters';

const FILTER_CATEGORY_LABELS = {
  vegetable: 'Vegetable Powder',
  spice: 'Spice Powder',
  superfood: 'Superfood & Fruit',
};

const DEFAULT_VARIANT_ROWS = [
  { weightLabel: '100 g', weightGrams: '100', priceRupees: '129', mrpRupees: '159', qtyAvailable: '100', isActive: true },
  { weightLabel: '200 g', weightGrams: '200', priceRupees: '229', mrpRupees: '279', qtyAvailable: '100', isActive: true },
  { weightLabel: '500 g', weightGrams: '500', priceRupees: '499', mrpRupees: '629', qtyAvailable: '100', isActive: true },
  { weightLabel: '1 kg', weightGrams: '1000', priceRupees: '949', mrpRupees: '1199', qtyAvailable: '100', isActive: true },
];

function slugifyName(val) {
  return String(val || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 75);
}

function suggestSkuPrefix(name) {
  const letters = String(name || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 3);
  return `PRD-${letters || 'NEW'}`;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

async function prepareUploadPayload(file) {
  const rawDataUrl = await readFileAsDataUrl(file);
  const rawMime = ['image/webp', 'image/jpeg', 'image/png'].includes(file.type)
    ? file.type
    : 'image/jpeg';

  // Resize/compress to WebP in browser via canvas when 2D canvas is supported (keeps payload < 300 KB)
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return { base64Data: rawDataUrl, mimeType: rawMime, previewUrl: rawDataUrl };
  }
  const probeCanvas = document.createElement('canvas');
  const probeCtx = probeCanvas.getContext ? probeCanvas.getContext('2d') : null;
  if (!probeCtx) {
    return { base64Data: rawDataUrl, mimeType: rawMime, previewUrl: rawDataUrl };
  }

  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      const timer = setTimeout(() => reject(new Error('Image decode timeout')), 2000);
      el.onload = () => {
        clearTimeout(timer);
        resolve(el);
      };
      el.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Invalid image file'));
      };
      el.src = rawDataUrl;
    });

    const maxDim = 1200;
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      return { base64Data: rawDataUrl, mimeType: rawMime, previewUrl: rawDataUrl };
    }

    const scale = Math.min(1, maxDim / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { base64Data: rawDataUrl, mimeType: rawMime, previewUrl: rawDataUrl };
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let encoded = canvas.toDataURL('image/webp', 0.88);
    let mimeType = 'image/webp';
    if (!encoded.startsWith('data:image/webp')) {
      encoded = canvas.toDataURL('image/jpeg', 0.88);
      mimeType = 'image/jpeg';
    }
    return { base64Data: encoded, mimeType, previewUrl: encoded };
  } catch {
    return { base64Data: rawDataUrl, mimeType: rawMime, previewUrl: rawDataUrl };
  }
}

export default function AdminAddProductModal({
  open,
  onClose,
  onUploadImage,
  onAiAutofill,
  onCreateProduct,
  capabilities = { storageConfigured: true, aiConfigured: true },
}) {
  const fileInputRef = useRef(null);
  const [slugLocked, setSlugLocked] = useState(false);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [skuPrefix, setSkuPrefix] = useState('PRD-NEW');
  const [filterCategory, setFilterCategory] = useState('spice');
  const [category, setCategory] = useState('Spice Powder');
  const [hsnCode, setHsnCode] = useState('091091');
  const [gstRatePercent, setGstRatePercent] = useState('5');
  const [shelfLifeMonths, setShelfLifeMonths] = useState('12');
  const [tagline, setTagline] = useState('');
  const [badge, setBadge] = useState('New Launch');
  const [sensoryNote, setSensoryNote] = useState('');
  const [description, setDescription] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [storage, setStorage] = useState(
    'Store in a cool, dry place away from sunlight; reseal zipper pouch tightly.'
  );
  const [applicationsText, setApplicationsText] = useState('Curries, Soups, Everyday Cooking');
  const [b2bEnabled, setB2bEnabled] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [variants, setVariants] = useState(DEFAULT_VARIANT_ROWS);

  const [hintName, setHintName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [pendingUpload, setPendingUpload] = useState(null);

  const [uploading, setUploading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const applyAiDraft = (draft) => {
    if (!draft) return;
    if (draft.name) setName(draft.name);
    if (draft.slug && !slugLocked) setSlug(draft.slug);
    if (draft.skuPrefix) setSkuPrefix(draft.skuPrefix);
    if (draft.filterCategory) setFilterCategory(draft.filterCategory);
    if (draft.category) setCategory(draft.category);
    if (draft.hsnCode) setHsnCode(draft.hsnCode);
    if (draft.gstRatePercent !== undefined) setGstRatePercent(String(draft.gstRatePercent));
    if (draft.shelfLifeMonths !== undefined) setShelfLifeMonths(String(draft.shelfLifeMonths));
    if (draft.tagline) setTagline(draft.tagline);
    if (draft.badge !== undefined) setBadge(draft.badge || '');
    if (draft.sensoryNote !== undefined) setSensoryNote(draft.sensoryNote || '');
    if (draft.description) setDescription(draft.description);
    if (draft.ingredients) setIngredients(draft.ingredients);
    if (draft.storage) setStorage(draft.storage);
    if (Array.isArray(draft.applications) && draft.applications.length > 0) {
      setApplicationsText(draft.applications.join(', '));
    }
    if (Array.isArray(draft.variants) && draft.variants.length > 0) {
      setVariants(
        draft.variants.map((v) => ({
          weightLabel: v.weightLabel,
          weightGrams: String(v.weightGrams),
          priceRupees: paiseToRupeesInput(v.pricePaise),
          mrpRupees: paiseToRupeesInput(v.mrpPaise),
          qtyAvailable: String(v.qtyAvailable ?? 100),
          isActive: v.isActive !== false,
        }))
      );
    }
  };

  const runUploadAndAi = async (payload, currentHint) => {
    setError('');
    setStatusMessage({ type: 'info', text: 'Uploading product photo & analyzing with AI...' });

    let uploadedUrl = '';
    setUploading(true);
    try {
      const upRes = await onUploadImage({
        fileName: payload.fileName,
        mimeType: payload.mimeType,
        base64Data: payload.base64Data,
      });
      if (upRes?.ok && upRes.url) {
        uploadedUrl = upRes.url;
        setImageUrl(upRes.url);
      } else if (upRes?.code === 'STORAGE_NOT_CONFIGURED') {
        setStatusMessage({
          type: 'warn',
          text: 'Neon Storage keys are not set on the server yet — analyzing with AI and letting you enter an image path/URL below.',
        });
      } else if (upRes?.error) {
        setError(upRes.error);
      }
    } finally {
      setUploading(false);
    }

    setAiLoading(true);
    try {
      const aiRes = await onAiAutofill({
        mimeType: payload.mimeType,
        base64Data: payload.base64Data,
        hintName: currentHint.trim(),
      });
      if (aiRes?.ok && aiRes.draft) {
        applyAiDraft(aiRes.draft);
        setStatusMessage({
          type: 'success',
          text: uploadedUrl
            ? 'Image uploaded to Neon Storage & all product fields autofilled by AI! Review below and publish.'
            : 'Product fields autofilled by AI! Paste/verify an image URL below and publish.',
        });
      } else if (aiRes?.error) {
        setStatusMessage({
          type: 'warn',
          text: aiRes.error,
        });
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');

    const prepared = await prepareUploadPayload(file);
    const payload = {
      fileName: file.name || 'product.webp',
      mimeType: prepared.mimeType,
      base64Data: prepared.base64Data,
    };
    setPreviewUrl(prepared.previewUrl);
    setPendingUpload(payload);
    await runUploadAndAi(payload, hintName);
  };

  const handleNameChange = (val) => {
    setName(val);
    if (!slugLocked) {
      setSlug(slugifyName(val));
      setSkuPrefix(suggestSkuPrefix(val));
    }
  };

  const updateVariantRow = (idx, field, value) => {
    setVariants((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const addVariantRow = () => {
    if (variants.length >= 6) return;
    setVariants((prev) => [
      ...prev,
      {
        weightLabel: '250 g',
        weightGrams: '250',
        priceRupees: '279',
        mrpRupees: '349',
        qtyAvailable: '100',
        isActive: true,
      },
    ]);
  };

  const removeVariantRow = (idx) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setError('');

    const finalImage = imageUrl.trim();
    if (!finalImage) {
      setError('Upload an image (or enter a valid /images/... or https://... URL) before publishing.');
      return;
    }

    const mappedVariants = [];
    for (const v of variants) {
      const weightGrams = Math.trunc(Number(v.weightGrams));
      const pricePaise = rupeesInputToPaise(v.priceRupees);
      const mrpPaise = rupeesInputToPaise(v.mrpRupees);
      const qtyAvailable = Math.trunc(Number(v.qtyAvailable));

      if (!v.weightLabel.trim() || !Number.isFinite(weightGrams) || weightGrams < 10) {
        setError('Each pack row needs a valid weight label and weight >= 10g.');
        return;
      }
      if (!pricePaise || pricePaise < 100) {
        setError(`Selling price for ${v.weightLabel} must be at least ₹1.`);
        return;
      }
      if (!mrpPaise || mrpPaise < pricePaise) {
        setError(`MRP for ${v.weightLabel} must be >= selling price.`);
        return;
      }
      if (!Number.isFinite(qtyAvailable) || qtyAvailable < 0) {
        setError(`Opening stock for ${v.weightLabel} cannot be negative.`);
        return;
      }

      mappedVariants.push({
        weightLabel: v.weightLabel.trim(),
        weightGrams,
        pricePaise,
        mrpPaise,
        qtyAvailable,
        b2bMinQty: 5,
        isActive: v.isActive,
      });
    }

    const applications = applicationsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);

    setSubmitting(true);
    try {
      const res = await onCreateProduct({
        name: name.trim(),
        slug: (slug.trim() || slugifyName(name)).toLowerCase(),
        skuPrefix: skuPrefix.trim().toUpperCase(),
        filterCategory,
        category: category.trim() || FILTER_CATEGORY_LABELS[filterCategory],
        hsnCode: hsnCode.trim(),
        gstRatePercent: Math.trunc(Number(gstRatePercent)) || 5,
        shelfLifeMonths: Math.trunc(Number(shelfLifeMonths)) || 12,
        tagline: tagline.trim(),
        badge: badge.trim(),
        sensoryNote: sensoryNote.trim(),
        description: description.trim(),
        ingredients: ingredients.trim(),
        storage: storage.trim(),
        applications: applications.length ? applications : ['Everyday Cooking'],
        image: finalImage,
        posterImage: finalImage,
        b2bEnabled,
        isActive,
        variants: mappedVariants,
      });

      if (res?.ok) {
        onClose();
      } else if (res?.error) {
        setError(res.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const busy = uploading || aiLoading;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-forest-deep/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-product-title"
    >
      <div className="bg-ivory border border-forest/15 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-cream flex items-center justify-between gap-3 bg-cream/40 shrink-0">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-leaf">
              <Sparkles size={12} />
              AI-Assisted Catalog Creator
            </div>
            <h2 id="add-product-title" className="font-serif text-2xl font-bold text-dark">
              Add New Product
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Add New Product modal"
            className="w-9 h-9 rounded-full bg-ivory hover:bg-forest hover:text-cream border border-forest/15 flex items-center justify-center text-dark transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handlePublish} className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
          {/* Capabilities Hint */}
          {(!capabilities.storageConfigured || !capabilities.aiConfigured) && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-950 space-y-1">
              <strong className="block">Optional Cloud Env Setup Pending:</strong>
              {!capabilities.storageConfigured && (
                <p>
                  • Direct image upload needs <code className="font-mono">AWS_ACCESS_KEY_ID</code> &amp;{' '}
                  <code className="font-mono">AWS_SECRET_ACCESS_KEY</code> in Vercel (you can still paste any image URL below).
                </p>
              )}
              {!capabilities.aiConfigured && (
                <p>
                  • AI Autofill needs <code className="font-mono">GEMINI_API_KEY</code> or{' '}
                  <code className="font-mono">NEON_AI_GATEWAY_TOKEN</code> in Vercel.
                </p>
              )}
            </div>
          )}

          {/* Zone 1: Photo Upload + AI Magic Autofill */}
          <div className="rounded-2xl bg-cream/55 border border-forest/15 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-4 flex flex-col items-center justify-center">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/webp,image/jpeg,image/png,image/*"
                onChange={handleFileChange}
                aria-label="Upload product photo"
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy}
                className="group relative w-full aspect-square max-w-[200px] rounded-2xl border-2 border-dashed border-forest/25 hover:border-forest bg-ivory flex flex-col items-center justify-center gap-2 overflow-hidden transition-colors cursor-pointer"
              >
                {previewUrl || imageUrl ? (
                  <img
                    src={previewUrl || imageUrl}
                    alt="New product preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <div className="w-11 h-11 rounded-full bg-cream flex items-center justify-center text-forest group-hover:bg-forest group-hover:text-cream transition-colors">
                      <ImagePlus size={20} />
                    </div>
                    <span className="text-xs font-semibold text-forest px-3 text-center">
                      Click to Upload Photo
                    </span>
                    <span className="text-[10px] text-muted">PNG, JPG, or WebP</span>
                  </>
                )}
              </button>
            </div>

            <div className="md:col-span-8 space-y-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-dark">
                  Upload Photo → Autofill Everything with AI
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Drop a pouch or raw produce photo. AI fills in name, HSN code, description, ingredients, culinary uses, and Indian pack pricing automatically.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  value={hintName}
                  onChange={(e) => setHintName(e.target.value)}
                  placeholder="Optional hint (e.g. Organic Spinach Powder)"
                  aria-label="Optional product hint for AI"
                  className="sm:col-span-7 rounded-xl border border-forest/20 bg-ivory px-3.5 py-2 text-xs text-dark focus:outline-none focus:border-forest"
                />
                <button
                  type="button"
                  disabled={!pendingUpload || busy}
                  onClick={() => pendingUpload && runUploadAndAi(pendingUpload, hintName)}
                  className="sm:col-span-5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest hover:bg-forest-deep disabled:opacity-50 text-cream px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  {uploading
                    ? 'Uploading...'
                    : aiLoading
                      ? 'Autofilling...'
                      : 'Re-Run AI Autofill'}
                </button>
              </div>

              <div>
                <label htmlFor="add-img-url" className="block text-[11px] font-semibold text-dark/80 mb-1">
                  Hosted Image URL *
                </label>
                <div className="flex gap-2">
                  <input
                    id="add-img-url"
                    type="text"
                    required
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://...storage...neon.tech/product-images/... or /images/products/..."
                    className="flex-1 rounded-xl border border-forest/20 bg-ivory px-3 py-2 text-xs font-mono text-dark focus:outline-none focus:border-forest"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={busy}
                    className="inline-flex items-center gap-1 rounded-xl border border-forest/20 bg-ivory hover:bg-cream px-3 py-2 text-xs font-semibold text-forest cursor-pointer shrink-0"
                  >
                    <Upload size={13} />
                    Choose File
                  </button>
                </div>
              </div>

              {statusMessage && (
                <div
                  className={`rounded-xl border px-3 py-2 text-xs flex items-center gap-2 ${
                    statusMessage.type === 'success'
                      ? 'bg-leaf/15 border-leaf/35 text-forest'
                      : statusMessage.type === 'warn'
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-ivory border-forest/15 text-dark'
                  }`}
                >
                  {statusMessage.type === 'success' ? (
                    <CheckCircle2 size={14} className="shrink-0" />
                  ) : (
                    <AlertCircle size={14} className="shrink-0" />
                  )}
                  <span>{statusMessage.text}</span>
                </div>
              )}
            </div>
          </div>

          {/* Zone 2: Core Catalog Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2 lg:col-span-1">
              <label htmlFor="add-name" className="block text-xs font-semibold text-dark mb-1">
                Product Name *
              </label>
              <input
                id="add-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Spinach Powder"
                className="w-full rounded-xl border border-forest/20 bg-cream/25 px-3 py-2 text-xs font-semibold text-dark focus:outline-none focus:border-forest"
              />
            </div>

            <div>
              <label htmlFor="add-range" className="block text-xs font-semibold text-dark mb-1">
                Collection Range *
              </label>
              <select
                id="add-range"
                value={filterCategory}
                onChange={(e) => {
                  const val = e.target.value;
                  setFilterCategory(val);
                  setCategory(FILTER_CATEGORY_LABELS[val]);
                }}
                className="w-full rounded-xl border border-forest/20 bg-cream/25 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
              >
                <option value="vegetable">Vegetable Powder</option>
                <option value="spice">Spice Powder</option>
                <option value="superfood">Superfood &amp; Fruit</option>
              </select>
            </div>

            <div>
              <label htmlFor="add-category-label" className="block text-xs font-semibold text-dark mb-1">
                Display Category Label *
              </label>
              <input
                id="add-category-label"
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-forest/20 bg-cream/25 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
              />
            </div>

            <div>
              <label htmlFor="add-slug" className="block text-xs font-semibold text-dark mb-1">
                URL Slug *
              </label>
              <input
                id="add-slug"
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlugLocked(true);
                  setSlug(e.target.value.toLowerCase());
                }}
                placeholder="spinach-powder"
                className="w-full rounded-xl border border-forest/20 bg-cream/25 px-3 py-2 text-xs font-mono text-dark focus:outline-none focus:border-forest"
              />
            </div>

            <div>
              <label htmlFor="add-sku-prefix" className="block text-xs font-semibold text-dark mb-1">
                SKU Prefix *
              </label>
              <input
                id="add-sku-prefix"
                type="text"
                required
                value={skuPrefix}
                onChange={(e) => {
                  setSlugLocked(true);
                  setSkuPrefix(e.target.value.toUpperCase());
                }}
                placeholder="PRD-SPN"
                className="w-full rounded-xl border border-forest/20 bg-cream/25 px-3 py-2 text-xs font-mono text-dark focus:outline-none focus:border-forest"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="add-hsn" className="block text-xs font-semibold text-dark mb-1">
                  HSN *
                </label>
                <input
                  id="add-hsn"
                  type="text"
                  required
                  value={hsnCode}
                  onChange={(e) => setHsnCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full rounded-xl border border-forest/20 bg-cream/25 px-2.5 py-2 text-xs font-mono text-dark focus:outline-none focus:border-forest"
                />
              </div>
              <div>
                <label htmlFor="add-gst" className="block text-xs font-semibold text-dark mb-1">
                  GST %
                </label>
                <input
                  id="add-gst"
                  type="number"
                  min="0"
                  max="28"
                  value={gstRatePercent}
                  onChange={(e) => setGstRatePercent(e.target.value)}
                  className="w-full rounded-xl border border-forest/20 bg-cream/25 px-2.5 py-2 text-xs text-dark focus:outline-none focus:border-forest"
                />
              </div>
              <div>
                <label htmlFor="add-shelf" className="block text-xs font-semibold text-dark mb-1">
                  Months
                </label>
                <input
                  id="add-shelf"
                  type="number"
                  min="1"
                  max="60"
                  value={shelfLifeMonths}
                  onChange={(e) => setShelfLifeMonths(e.target.value)}
                  className="w-full rounded-xl border border-forest/20 bg-cream/25 px-2.5 py-2 text-xs text-dark focus:outline-none focus:border-forest"
                />
              </div>
            </div>
          </div>

          {/* Zone 3: Descriptions & Culinary Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="add-tagline" className="block text-xs font-semibold text-dark mb-1">
                Short Tagline *
              </label>
              <input
                id="add-tagline"
                type="text"
                required
                minLength={4}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Vibrant green nutrition for smoothies & rotis"
                className="w-full rounded-xl border border-forest/20 bg-cream/25 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="add-badge" className="block text-xs font-semibold text-dark mb-1">
                  Highlight Badge
                </label>
                <input
                  id="add-badge"
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="New Launch"
                  className="w-full rounded-xl border border-forest/20 bg-cream/25 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
                />
              </div>
              <div>
                <label htmlFor="add-sensory" className="block text-xs font-semibold text-dark mb-1">
                  Sensory / Aroma Note
                </label>
                <input
                  id="add-sensory"
                  type="text"
                  value={sensoryNote}
                  onChange={(e) => setSensoryNote(e.target.value)}
                  placeholder="Mild earthy freshness"
                  className="w-full rounded-xl border border-forest/20 bg-cream/25 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="add-description" className="block text-xs font-semibold text-dark mb-1">
                Product Description *
              </label>
              <textarea
                id="add-description"
                rows={3}
                required
                minLength={10}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Full kitchen & commercial culinary description..."
                className="w-full rounded-xl border border-forest/20 bg-cream/25 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
              />
            </div>

            <div>
              <label htmlFor="add-ingredients" className="block text-xs font-semibold text-dark mb-1">
                Ingredients &amp; Purity
              </label>
              <input
                id="add-ingredients"
                type="text"
                value={ingredients}
                onChange={(e) => setIngredients(e.target.value)}
                placeholder="100% Pure Dehydrated Produce (Zero additives)"
                className="w-full rounded-xl border border-forest/20 bg-cream/25 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
              />
            </div>

            <div>
              <label htmlFor="add-apps" className="block text-xs font-semibold text-dark mb-1">
                Kitchen Uses (comma-separated)
              </label>
              <input
                id="add-apps"
                type="text"
                value={applicationsText}
                onChange={(e) => setApplicationsText(e.target.value)}
                placeholder="Curries, Soups, Smoothies"
                className="w-full rounded-xl border border-forest/20 bg-cream/25 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
              />
            </div>
          </div>

          {/* Zone 4: Pack Pricing & Opening Stock */}
          <div className="rounded-2xl bg-cream/40 border border-forest/12 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-lg font-bold text-dark">Pack Sizes &amp; Opening Stock</h3>
                <p className="text-[11px] text-muted">
                  SKUs are auto-generated cleanly as <code className="font-mono">{skuPrefix}-&lt;grams&gt;</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={addVariantRow}
                disabled={variants.length >= 6}
                className="inline-flex items-center gap-1 rounded-full bg-ivory hover:bg-forest hover:text-cream disabled:opacity-50 border border-forest/20 px-3 py-1.5 text-xs font-semibold text-forest cursor-pointer transition-colors"
              >
                <Plus size={13} />
                Add Pack Size
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-cream text-[11px] text-muted">
                    <th className="py-2 pr-2">Weight Label</th>
                    <th className="py-2 px-2">Grams</th>
                    <th className="py-2 px-2">Price (₹)</th>
                    <th className="py-2 px-2">MRP (₹)</th>
                    <th className="py-2 px-2">Stock</th>
                    <th className="py-2 px-2 text-center">Active</th>
                    <th className="py-2 pl-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream">
                  {variants.map((v, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={v.weightLabel}
                          onChange={(e) => updateVariantRow(idx, 'weightLabel', e.target.value)}
                          className="w-20 rounded-lg border border-forest/20 bg-ivory px-2.5 py-1.5 text-xs font-semibold text-dark"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="10"
                          value={v.weightGrams}
                          onChange={(e) => updateVariantRow(idx, 'weightGrams', e.target.value)}
                          className="w-20 rounded-lg border border-forest/20 bg-ivory px-2.5 py-1.5 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          value={v.priceRupees}
                          onChange={(e) => updateVariantRow(idx, 'priceRupees', e.target.value)}
                          className="w-22 rounded-lg border border-forest/20 bg-ivory px-2.5 py-1.5 text-xs font-bold text-forest tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          value={v.mrpRupees}
                          onChange={(e) => updateVariantRow(idx, 'mrpRupees', e.target.value)}
                          className="w-22 rounded-lg border border-forest/20 bg-ivory px-2.5 py-1.5 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="0"
                          value={v.qtyAvailable}
                          onChange={(e) => updateVariantRow(idx, 'qtyAvailable', e.target.value)}
                          className="w-20 rounded-lg border border-forest/20 bg-ivory px-2.5 py-1.5 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-2 text-center">
                        <input
                          type="checkbox"
                          checked={v.isActive}
                          onChange={(e) => updateVariantRow(idx, 'isActive', e.target.checked)}
                          className="accent-forest h-4 w-4 cursor-pointer"
                        />
                      </td>
                      <td className="py-2 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeVariantRow(idx)}
                          disabled={variants.length <= 1}
                          aria-label="Remove pack size"
                          className="p-1 text-muted hover:text-red-600 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-dark cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-forest h-4 w-4"
              />
              Show Immediately on Website
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-dark cursor-pointer">
              <input
                type="checkbox"
                checked={b2bEnabled}
                onChange={(e) => setB2bEnabled(e.target.checked)}
                className="accent-forest h-4 w-4"
              />
              Enable for B2B Bulk Quote Requests
            </label>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-cream flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-forest/20 bg-ivory hover:bg-cream px-5 py-2.5 text-xs font-semibold text-forest cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting || busy}
              className="inline-flex items-center gap-2 rounded-full bg-forest hover:bg-forest-deep disabled:opacity-60 text-cream px-6 py-2.5 text-xs sm:text-sm font-semibold shadow-sm cursor-pointer transition-colors"
            >
              {submitting ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              {submitting ? 'Publishing...' : 'Publish Product Live'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
