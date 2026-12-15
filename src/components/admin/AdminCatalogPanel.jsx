import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Camera,
  CheckCircle2,
  Link2,
  Loader2,
  PackagePlus,
  Plus,
  RefreshCw,
  Save,
  Search,
} from 'lucide-react';
import AdminAddProductModal from './AdminAddProductModal';
import {
  addMonthsDateInput,
  getBatchExpiryStatus,
  makeFreshBatchCode,
  paiseToRupeesInput,
  rupeesInputToPaise,
  toDateInputValue,
} from './adminFormatters';
import { prepareUploadPayload } from './imageUtils';

function ProductAdminCard({ product, onSaveProduct, onUploadImage, capabilities }) {
  const fileInputRef = useRef(null);
  const [isActive, setIsActive] = useState(Boolean(product.isActive));
  const [b2bEnabled, setB2bEnabled] = useState(Boolean(product.b2bEnabled));
  const [tagline, setTagline] = useState(product.tagline || '');
  const [imageUrl, setImageUrl] = useState(product.image || '');
  const [showUrlEdit, setShowUrlEdit] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [variantDrafts, setVariantDrafts] = useState(() =>
    (product.variants || []).map((v) => ({
      sku: v.sku,
      weightLabel: v.weightLabel,
      priceRupees: paiseToRupeesInput(v.pricePaise),
      mrpRupees: paiseToRupeesInput(v.mrpPaise),
      qtyAvailable: String(v.qtyAvailable ?? 100),
      batchCode: v.batchCode || `BATCH-${v.sku}`,
      expiresAt: toDateInputValue(v.expiresAt) || addMonthsDateInput(product.shelfLifeMonths || 12),
      manufacturedAt: toDateInputValue(v.manufacturedAt) || toDateInputValue(new Date()),
      isActive: Boolean(v.isActive),
    }))
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const lowStockCount = variantDrafts.filter((v) => Number(v.qtyAvailable) <= 15).length;
  const expiringCount = variantDrafts.filter((v) => {
    const qty = Number(v.qtyAvailable);
    if (qty <= 0) return false;
    const st = getBatchExpiryStatus(v.expiresAt);
    return st.status === 'expired' || st.status === 'expiring_soon';
  }).length;

  const updateDraft = (sku, field, value) => {
    setVariantDrafts((prev) =>
      prev.map((row) => (row.sku === sku ? { ...row, [field]: value } : row))
    );
    if (error) setError('');
  };

  const quickAddStock = (sku, delta) => {
    setVariantDrafts((prev) =>
      prev.map((row) => {
        if (row.sku !== sku) return row;
        const current = Math.max(0, Math.trunc(Number(row.qtyAvailable) || 0));
        return { ...row, qtyAvailable: String(Math.min(100000, current + delta)) };
      })
    );
    if (error) setError('');
  };

  const rotateFreshBatch = (sku) => {
    const todayIso = toDateInputValue(new Date());
    const nextExpiry = addMonthsDateInput(product.shelfLifeMonths || 12);
    const freshCode = makeFreshBatchCode(sku);
    setVariantDrafts((prev) =>
      prev.map((row) => {
        if (row.sku !== sku) return row;
        const current = Math.max(0, Math.trunc(Number(row.qtyAvailable) || 0));
        return {
          ...row,
          batchCode: freshCode,
          manufacturedAt: todayIso,
          expiresAt: nextExpiry,
          qtyAvailable: String(Math.min(100000, current + 50)),
        };
      })
    );
    if (error) setError('');
  };

  const handlePhotoFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUploadImage) return;

    setError('');
    setUploadingPhoto(true);
    try {
      const prepared = await prepareUploadPayload(file);
      const upRes = await onUploadImage({
        fileName: file.name || `${product.id}.webp`,
        mimeType: prepared.mimeType,
        base64Data: prepared.base64Data,
      });
      if (!upRes?.ok || !upRes.url) {
        if (upRes?.code === 'STORAGE_NOT_CONFIGURED') {
          setShowUrlEdit(true);
          setError(
            'Neon Storage keys are not configured on the server yet — paste an image URL below or add AWS_ACCESS_KEY_ID in Vercel.'
          );
        } else {
          setError(upRes?.error || 'Could not upload new product photo.');
        }
        return;
      }

      setImageUrl(upRes.url);
      await onSaveProduct({
        productId: product.id,
        image: upRes.url,
        posterImage: upRes.url,
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const mappedVariants = [];
    for (const v of variantDrafts) {
      const pricePaise = rupeesInputToPaise(v.priceRupees);
      const mrpPaise = rupeesInputToPaise(v.mrpRupees);
      const qtyAvailable = Math.trunc(Number(v.qtyAvailable));

      if (!pricePaise || pricePaise < 100) {
        setError(`Selling price for ${v.weightLabel} must be at least ₹1.`);
        return;
      }
      if (!mrpPaise || mrpPaise < pricePaise) {
        setError(`MRP for ${v.weightLabel} must be equal to or higher than selling price.`);
        return;
      }
      if (!Number.isFinite(qtyAvailable) || qtyAvailable < 0) {
        setError(`Stock count for ${v.weightLabel} cannot be negative.`);
        return;
      }

      mappedVariants.push({
        sku: v.sku,
        pricePaise,
        mrpPaise,
        isActive: v.isActive,
        qtyAvailable,
        ...(v.batchCode?.trim() ? { batchCode: v.batchCode.trim() } : {}),
        ...(v.expiresAt ? { expiresAt: v.expiresAt } : {}),
        ...(v.manufacturedAt ? { manufacturedAt: v.manufacturedAt } : {}),
      });
    }

    const trimmedImg = imageUrl.trim();
    if (trimmedImg && !trimmedImg.startsWith('/images/') && !trimmedImg.startsWith('https://')) {
      setError('Image URL must start with /images/ or https://.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        productId: product.id,
        tagline: tagline.trim(),
        isActive,
        b2bEnabled,
        variants: mappedVariants,
      };
      if (trimmedImg && trimmedImg !== product.image) {
        payload.image = trimmedImg;
        payload.posterImage = trimmedImg;
      }
      await onSaveProduct(payload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl bg-ivory border border-forest/12 p-4 sm:p-5 shadow-2xs space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="shrink-0 flex flex-col items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/webp,image/jpeg,image/png,image/*"
              onChange={handlePhotoFileSelected}
              aria-label={`Upload new photo for ${product.name}`}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              title={
                capabilities?.storageConfigured === false
                  ? 'Upload photo (or click URL below to paste a link)'
                  : 'Click to upload a new photo'
              }
              className="group relative w-18 h-18 rounded-xl overflow-hidden bg-cream border border-forest/15 cursor-pointer"
            >
              <img
                src={imageUrl || product.image}
                alt={product.name}
                className="w-full h-full object-cover transition-opacity group-hover:opacity-75"
                loading="lazy"
              />
              <span className="absolute inset-x-0 bottom-0 bg-forest-deep/85 text-cream text-[9px] font-semibold py-0.5 flex items-center justify-center gap-1">
                {uploadingPhoto ? (
                  <Loader2 size={10} className="animate-spin" />
                ) : (
                  <Camera size={10} />
                )}
                {uploadingPhoto ? 'Uploading' : 'Change'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowUrlEdit((prev) => !prev)}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-forest/80 hover:text-forest cursor-pointer"
            >
              <Link2 size={10} />
              {showUrlEdit ? 'Hide URL' : 'Edit URL'}
            </button>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif text-lg font-bold text-dark">{product.name}</h3>
              <span className="rounded-full bg-cream px-2.5 py-0.5 text-[10px] font-semibold uppercase text-forest">
                {product.category}
              </span>
              <span className="text-[11px] text-muted">
                HSN {product.hsnCode} • {product.gstRatePercent}% GST
              </span>
              {lowStockCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 text-[10px] font-bold">
                  <AlertTriangle size={11} />
                  {lowStockCount} Low Stock
                </span>
              )}
              {expiringCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-100 text-red-800 border border-red-300 px-2.5 py-0.5 text-[10px] font-bold">
                  <CalendarClock size={11} />
                  {expiringCount} Expiring Batch
                </span>
              )}
            </div>

            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              aria-label={`${product.name} tagline`}
              placeholder="Short product tagline"
              className="w-full max-w-xl rounded-lg border border-forest/15 bg-cream/35 px-3 py-1.5 text-xs text-dark focus:outline-none focus:border-forest"
            />

            {showUrlEdit && (
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                aria-label={`${product.name} image URL`}
                placeholder="/images/products/... or https://..."
                className="w-full max-w-xl rounded-lg border border-forest/20 bg-ivory px-3 py-1.5 text-[11px] font-mono text-dark focus:outline-none focus:border-forest"
              />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="inline-flex items-center gap-2 rounded-xl bg-cream/55 border border-forest/10 px-3 py-1.5 text-xs font-semibold text-dark cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="accent-forest rounded"
            />
            Visible on Website
          </label>

          <label className="inline-flex items-center gap-2 rounded-xl bg-cream/55 border border-forest/10 px-3 py-1.5 text-xs font-semibold text-dark cursor-pointer">
            <input
              type="checkbox"
              checked={b2bEnabled}
              onChange={(e) => setB2bEnabled(e.target.checked)}
              className="accent-forest rounded"
            />
            B2B Bulk Quote
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest hover:bg-forest-deep disabled:opacity-60 text-cream px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Save size={14} />
            {saving ? 'Saving...' : 'Save Product'}
          </button>
        </div>
      </div>

      {/* Variants Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-cream text-[11px] uppercase tracking-wider text-muted">
              <th className="py-2 pr-3 font-semibold">Pack / SKU</th>
              <th className="py-2 px-2 font-semibold">Selling Price (₹)</th>
              <th className="py-2 px-2 font-semibold">MRP (₹)</th>
              <th className="py-2 px-2 font-semibold">Stock (Packs)</th>
              <th className="py-2 px-2 font-semibold">Batch &amp; Expiry</th>
              <th className="py-2 pl-2 font-semibold text-right">In Stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cream">
            {variantDrafts.map((v) => {
              const qtyNum = Number(v.qtyAvailable);
              const isLow = qtyNum <= 15;
              const expiry = getBatchExpiryStatus(v.expiresAt);
              return (
                <tr key={v.sku} className="hover:bg-cream/25">
                  <td className="py-2.5 pr-3 whitespace-nowrap">
                    <span className="font-bold text-dark">{v.weightLabel}</span>{' '}
                    <span className="font-mono text-[10px] text-muted ml-1">{v.sku}</span>
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={v.priceRupees}
                      onChange={(e) => updateDraft(v.sku, 'priceRupees', e.target.value)}
                      aria-label={`${product.name} ${v.weightLabel} price`}
                      className="w-20 rounded-lg border border-forest/20 bg-cream/35 px-2.5 py-1.5 text-xs font-semibold text-forest tabular-nums focus:outline-none focus:border-forest"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={v.mrpRupees}
                      onChange={(e) => updateDraft(v.sku, 'mrpRupees', e.target.value)}
                      aria-label={`${product.name} ${v.weightLabel} MRP`}
                      className="w-20 rounded-lg border border-forest/20 bg-cream/35 px-2.5 py-1.5 text-xs text-dark tabular-nums focus:outline-none focus:border-forest"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="1"
                        min="0"
                        value={v.qtyAvailable}
                        onChange={(e) => updateDraft(v.sku, 'qtyAvailable', e.target.value)}
                        aria-label={`${product.name} ${v.weightLabel} stock`}
                        className={`w-18 rounded-lg border px-2 py-1.5 text-xs font-semibold tabular-nums focus:outline-none ${
                          qtyNum === 0
                            ? 'border-red-300 bg-red-50 text-red-800'
                            : isLow
                              ? 'border-amber-300 bg-amber-50 text-amber-900'
                              : 'border-forest/20 bg-cream/35 text-dark'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => quickAddStock(v.sku, 50)}
                        aria-label={`Add 50 stock to ${product.name} ${v.weightLabel}`}
                        title="Add 50 packs to stock"
                        className="rounded-lg border border-forest/20 bg-ivory hover:bg-forest hover:text-cream px-2 py-1 text-[10px] font-bold text-forest transition-colors cursor-pointer shrink-0"
                      >
                        +50
                      </button>
                      {qtyNum === 0 ? (
                        <span className="text-[10px] font-bold text-red-600">Out</span>
                      ) : isLow ? (
                        <span className="text-[10px] font-bold text-amber-700">Low</span>
                      ) : (
                        <CheckCircle2 size={13} className="text-leaf shrink-0" />
                      )}
                    </div>
                  </td>
                  <td className="py-2 px-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        value={v.batchCode}
                        onChange={(e) => updateDraft(v.sku, 'batchCode', e.target.value)}
                        aria-label={`${product.name} ${v.weightLabel} batch code`}
                        className="w-28 rounded-lg border border-forest/15 bg-cream/30 px-2 py-1 text-[11px] font-mono text-dark focus:outline-none focus:border-forest"
                      />
                      <input
                        type="date"
                        value={v.expiresAt}
                        onChange={(e) => updateDraft(v.sku, 'expiresAt', e.target.value)}
                        aria-label={`${product.name} ${v.weightLabel} expiry date`}
                        className="rounded-lg border border-forest/15 bg-cream/30 px-2 py-1 text-[11px] text-dark focus:outline-none focus:border-forest"
                      />
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                          expiry.tone === 'danger'
                            ? 'bg-red-100 text-red-800 border border-red-300'
                            : expiry.tone === 'warn'
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : expiry.tone === 'ok'
                                ? 'bg-leaf/15 text-forest'
                                : 'bg-cream text-muted'
                        }`}
                      >
                        {expiry.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => rotateFreshBatch(v.sku)}
                        aria-label={`New batch +50 for ${product.name} ${v.weightLabel}`}
                        title="Rotate to fresh batch (+50 stock & new expiry)"
                        className="inline-flex items-center gap-1 rounded-lg border border-forest/20 bg-ivory hover:bg-forest hover:text-cream px-2 py-1 text-[10px] font-semibold text-forest transition-colors cursor-pointer shrink-0"
                      >
                        <PackagePlus size={11} />
                        Fresh Batch
                      </button>
                    </div>
                  </td>
                  <td className="py-2 pl-2 text-right">
                    <input
                      type="checkbox"
                      checked={v.isActive}
                      onChange={(e) => updateDraft(v.sku, 'isActive', e.target.checked)}
                      aria-label={`${product.name} ${v.weightLabel} in stock toggle`}
                      className="accent-forest h-4 w-4 cursor-pointer"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}

export default function AdminCatalogPanel({
  products,
  onSaveProduct,
  onSyncCatalog,
  onUploadImage,
  onAiAutofill,
  onCreateProduct,
  capabilities,
  syncing,
}) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('ALL');
  const [addModalOpen, setAddModalOpen] = useState(false);

  const expiringProductCount = useMemo(
    () =>
      products.filter((p) =>
        (p.variants || []).some((v) => {
          if ((v.qtyAvailable ?? 100) <= 0) return false;
          const st = getBatchExpiryStatus(v.expiresAt);
          return st.status === 'expired' || st.status === 'expiring_soon';
        })
      ).length,
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filterMode === 'ACTIVE' && !p.isActive) return false;
      if (filterMode === 'HIDDEN' && p.isActive) return false;
      if (
        filterMode === 'LOW_STOCK' &&
        !(p.variants || []).some((v) => (v.qtyAvailable ?? 100) <= 15)
      ) {
        return false;
      }
      if (
        filterMode === 'EXPIRING' &&
        !(p.variants || []).some((v) => {
          if ((v.qtyAvailable ?? 100) <= 0) return false;
          const st = getBatchExpiryStatus(v.expiresAt);
          return st.status === 'expired' || st.status === 'expiring_soon';
        })
      ) {
        return false;
      }
      if (!q) return true;
      const skuHit = (p.variants || []).some(
        (v) =>
          v.sku.toLowerCase().includes(q) ||
          (v.batchCode && v.batchCode.toLowerCase().includes(q))
      );
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        skuHit
      );
    });
  }, [products, search, filterMode]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-cream/55 border border-forest/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product name, category, or SKU..."
              aria-label="Search catalog products"
              className="w-full rounded-xl border border-forest/15 bg-ivory pl-9 pr-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: `All (${products.length})` },
              { id: 'ACTIVE', label: 'Visible' },
              { id: 'LOW_STOCK', label: 'Low Stock' },
              { id: 'EXPIRING', label: `Expiring Soon (${expiringProductCount})` },
              { id: 'HIDDEN', label: 'Hidden' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilterMode(item.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                  filterMode === item.id
                    ? 'bg-forest text-cream border-forest'
                    : 'bg-ivory text-dark/75 border-forest/15 hover:bg-cream'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest hover:bg-forest-deep text-cream px-4 py-2 text-xs font-semibold transition-colors cursor-pointer shrink-0 shadow-xs"
          >
            <Plus size={14} />
            Add New Product
          </button>

          <button
            type="button"
            onClick={onSyncCatalog}
            disabled={syncing}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-ivory hover:bg-forest hover:text-cream disabled:opacity-50 border border-forest/20 px-4 py-2 text-xs font-semibold text-forest transition-colors cursor-pointer shrink-0"
          >
            <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
            {syncing ? 'Syncing...' : 'Sync Catalog to DB'}
          </button>
        </div>
      </div>

      <AdminAddProductModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onUploadImage={onUploadImage}
        onAiAutofill={onAiAutofill}
        onCreateProduct={onCreateProduct}
        capabilities={capabilities}
      />

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-cream/40 border border-forest/10 p-10 text-center text-sm text-muted">
          No catalog items match your search. Click &ldquo;Sync Catalog to DB&rdquo; if your database was recently reset.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((product) => (
            <ProductAdminCard
              key={`${product.id}-${product.updatedAt || 'init'}-${(product.variants || [])
                .map((v) => `${v.sku}:${v.qtyAvailable}:${v.batchCode || ''}:${v.expiresAt || ''}`)
                .join('|')}`}
              product={product}
              onSaveProduct={onSaveProduct}
              onUploadImage={onUploadImage}
              capabilities={capabilities}
            />
          ))}
        </div>
      )}
    </div>
  );
}
