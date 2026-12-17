import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Boxes,
  Building2,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  IndianRupee,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  PackageCheck,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DEFAULT_STORE_SETTINGS } from '../lib/commerce/storeDefaults';
import AdminB2BPanel from '../components/admin/AdminB2BPanel';
import AdminCatalogPanel from '../components/admin/AdminCatalogPanel';
import AdminOrdersPanel from '../components/admin/AdminOrdersPanel';
import AdminSettingsPanel from '../components/admin/AdminSettingsPanel';
import ThemeToggle from '../components/ThemeToggle';
import { AdminDashboardSkeleton, SkeletonBlock } from '../components/Skeleton';
import { usePageSeo } from '../hooks/usePageSeo';
import {
  badgeStyleForPayment,
  formatAdminDate,
  formatInr,
  getOrderCustomerView,
} from '../components/admin/adminFormatters';

const TABS = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'orders', label: 'Orders & Dispatch', Icon: Package },
  { id: 'catalog', label: 'Products & Stock', Icon: Boxes },
  { id: 'b2b', label: 'B2B Leads', Icon: Building2 },
  { id: 'settings', label: 'Site Settings', Icon: Settings },
];

export default function AdminPage() {
  const { refreshStore } = useStore();

  const [authState, setAuthState] = useState({
    loading: true,
    configured: true,
    authenticated: false,
    expiresAt: null,
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState('overview');
  const [dataLoading, setDataLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState(null);

  const [metrics, setMetrics] = useState({
    totalRevenuePaise: 0,
    totalOrders: 0,
    unfulfilledCount: 0,
    newB2bCount: 0,
    activeProductsCount: 0,
    lowStockVariants: 0,
    expiringSoonVariants: 0,
    razorpayConfigured: false,
  });
  const [orders, setOrders] = useState([]);
  const [b2bEnquiries, setB2bEnquiries] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [catalogCapabilities, setCatalogCapabilities] = useState({
    storageConfigured: true,
    aiConfigured: true,
  });
  const [alertCapabilities, setAlertCapabilities] = useState({
    telegramConfigured: false,
    emailConfigured: false,
    alertEmailTo: '',
  });
  const [settings, setSettings] = useState(DEFAULT_STORE_SETTINGS);

  const showToast = useCallback((type, text) => {
    setToast({ type, text, id: Date.now() });
  }, []);

  usePageSeo({
    title: 'Admin Portal | PARADIESE — Sundry Crunchy',
    description: 'Storefront operations and inventory management for Paradiese Sundry Crunchy.',
    path: '/admin',
    noindex: true,
  });

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const fetchSessionPayload = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/session', {
        headers: { Accept: 'application/json' },
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        return {
          loading: false,
          configured: Boolean(data.configured),
          authenticated: Boolean(data.authenticated),
          expiresAt: data.expiresAt || null,
        };
      }
    } catch {
      // ignore
    }
    return {
      loading: false,
      configured: true,
      authenticated: false,
      expiresAt: null,
    };
  }, []);

  const checkSession = useCallback(async () => {
    setAuthState((prev) => ({ ...prev, loading: true }));
    const next = await fetchSessionPayload();
    setAuthState(next);
  }, [fetchSessionPayload]);

  useEffect(() => {
    let active = true;
    fetchSessionPayload().then((next) => {
      if (active) setAuthState(next);
    });
    return () => {
      active = false;
    };
  }, [fetchSessionPayload]);

  const handleUnauthorized = useCallback(() => {
    setAuthState((prev) => ({ ...prev, authenticated: false, expiresAt: null }));
    setLoginError('Session expired. Please sign in again.');
  }, []);

  const fetchAndApplyDashboard = useCallback(async () => {
    try {
      const [ordersRes, catalogRes, settingsRes] = await Promise.all([
        fetch('/api/admin/orders'),
        fetch('/api/admin/catalog'),
        fetch('/api/admin/settings'),
      ]);

      if ([ordersRes.status, catalogRes.status, settingsRes.status].includes(401)) {
        handleUnauthorized();
        return;
      }

      const [ordersJson, catalogJson, settingsJson] = await Promise.all([
        ordersRes.json().catch(() => null),
        catalogRes.json().catch(() => null),
        settingsRes.json().catch(() => null),
      ]);

      if (ordersRes.ok && ordersJson) {
        setMetrics(ordersJson.metrics || {});
        setOrders(ordersJson.orders || []);
        setB2bEnquiries(ordersJson.b2bEnquiries || []);
        setWebhooks(ordersJson.webhooks || []);
      } else {
        showToast('error', ordersJson?.error || 'Unable to load orders overview.');
      }

      if (catalogRes.ok && catalogJson) {
        setCatalog(catalogJson.products || []);
        if (catalogJson.capabilities) {
          setCatalogCapabilities(catalogJson.capabilities);
        }
      }

      if (settingsRes.ok && settingsJson?.settings) {
        setSettings({ ...DEFAULT_STORE_SETTINGS, ...settingsJson.settings });
        if (settingsJson.alertCapabilities) {
          setAlertCapabilities(settingsJson.alertCapabilities);
        }
      }
    } catch {
      showToast('error', 'Network error while loading admin dashboard.');
    } finally {
      setDataLoading(false);
    }
  }, [handleUnauthorized, showToast]);

  const loadDashboardData = useCallback(async () => {
    setDataLoading(true);
    await fetchAndApplyDashboard();
  }, [fetchAndApplyDashboard]);

  useEffect(() => {
    if (!authState.authenticated) return undefined;
    let active = true;
    fetchAndApplyDashboard().then(() => {
      if (!active) return undefined;
      return undefined;
    });
    return () => {
      active = false;
    };
  }, [authState.authenticated, fetchAndApplyDashboard]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!password) {
      setLoginError('Enter your admin password.');
      return;
    }
    setLoginBusy(true);
    setLoginError('');
    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.code === 'ADMIN_NOT_CONFIGURED') {
          setAuthState({ loading: false, configured: false, authenticated: false, expiresAt: null });
          return;
        }
        setLoginError(data?.error || 'Invalid password.');
        return;
      }

      setPassword('');
      setAuthState({
        loading: false,
        configured: true,
        authenticated: true,
        expiresAt: data?.expiresAt || null,
      });
    } catch {
      setLoginError('Network error signing in. Please try again.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/session', { method: 'DELETE' }).catch(() => null);
    setAuthState({ loading: false, configured: true, authenticated: false, expiresAt: null });
    setOrders([]);
    setCatalog([]);
    setB2bEnquiries([]);
    setWebhooks([]);
  };

  const handleSaveOrderOrB2B = async (payload) => {
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        showToast('error', data?.error || 'Could not save update.');
        return;
      }
      showToast(
        'success',
        payload.target === 'b2b'
          ? 'B2B enquiry updated.'
          : `Order ${payload.orderNumber} updated.`
      );
      await loadDashboardData();
    } catch {
      showToast('error', 'Failed to reach admin server.');
    }
  };

  const handleSaveProduct = async (payload) => {
    try {
      const res = await fetch('/api/admin/catalog', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        showToast('error', data?.error || 'Failed to update product.');
        return;
      }
      if (Array.isArray(data?.products)) {
        setCatalog(data.products);
      }
      showToast('success', 'Product & inventory saved live to website.');
      await refreshStore();
    } catch {
      showToast('error', 'Failed to reach catalog server.');
    }
  };

  const postCatalogAction = async (body) => {
    try {
      const res = await fetch('/api/admin/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return { ok: false, error: 'Session expired. Sign in again.' };
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          ok: false,
          error: data?.error || 'Catalog request failed.',
          code: data?.code,
        };
      }
      return data || { ok: true };
    } catch {
      return { ok: false, error: 'Network error reaching catalog server.' };
    }
  };

  const handleSyncCatalog = async () => {
    setSyncing(true);
    try {
      const data = await postCatalogAction({ action: 'seed_sync' });
      if (!data.ok) {
        showToast('error', data.error || 'Catalog sync failed.');
        return;
      }
      if (Array.isArray(data.products)) setCatalog(data.products);
      if (data.capabilities) setCatalogCapabilities(data.capabilities);
      showToast('success', 'Catalog staples & stock batches synced with Neon Postgres.');
      await refreshStore();
    } finally {
      setSyncing(false);
    }
  };

  const handleUploadImage = (payload) =>
    postCatalogAction({ action: 'upload_image', ...payload });

  const handleAiAutofill = (payload) =>
    postCatalogAction({ action: 'ai_autofill', ...payload });

  const handleCreateProduct = async (productPayload) => {
    const data = await postCatalogAction({ action: 'create_product', product: productPayload });
    if (!data.ok) {
      showToast('error', data.error || 'Could not create product.');
      return data;
    }
    if (Array.isArray(data.products)) setCatalog(data.products);
    showToast('success', `${productPayload.name} published live to website!`);
    await refreshStore();
    return data;
  };

  const handleSaveSettings = async (payload) => {
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        showToast('error', data?.error || 'Could not save storefront settings.');
        return;
      }
      if (data?.settings) {
        setSettings({ ...DEFAULT_STORE_SETTINGS, ...data.settings });
      }
      if (data?.alertCapabilities) {
        setAlertCapabilities(data.alertCapabilities);
      }
      showToast('success', 'Storefront settings updated live.');
      await refreshStore();
    } catch {
      showToast('error', 'Network error saving storefront settings.');
    }
  };

  const handleSendTestAlert = async () => {
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test_alert' }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return { ok: false, error: 'Session expired. Sign in again.' };
      }
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        showToast('success', 'Test alert sent to configured Telegram / Email channels.');
        return data;
      }
      return { ok: false, error: data?.error || 'Could not send test alert.' };
    } catch {
      return { ok: false, error: 'Network error sending test alert.' };
    }
  };

  const unfulfilledQueue = useMemo(
    () =>
      orders
        .filter((o) => o.fulfillmentStatus === 'UNFULFILLED' || o.fulfillmentStatus === 'PACKED')
        .slice(0, 6),
    [orders]
  );

  // ── 1. Loading Session Check ─────────────────────────────────────────
  if (authState.loading) {
    return (
      <div className="min-h-screen bg-ivory p-4 sm:p-8" aria-label="Checking Admin Session" role="status">
        <div className="mx-auto max-w-[1440px] space-y-6">
          <div className="flex items-center justify-between border-b border-cream pb-4">
            <SkeletonBlock className="h-9 w-44 rounded-xl" />
            <div className="flex gap-2">
              <SkeletonBlock className="h-9 w-24 rounded-full" />
              <SkeletonBlock className="h-9 w-24 rounded-full" />
            </div>
          </div>
          <AdminDashboardSkeleton />
        </div>
      </div>
    );
  }

  // ── 2. Fail-Closed Setup Instructions When ADMIN_PASSWORD Unset ───────
  if (!authState.configured) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-4 sm:p-6">
        <div className="rounded-3xl bg-cream/55 border border-forest/15 p-6 sm:p-9 max-w-lg w-full shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800 shrink-0">
              <ShieldAlert size={22} />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 block">
                Setup Required (ADMIN_NOT_CONFIGURED)
              </span>
              <h1 className="font-serif text-2xl font-bold text-dark">
                Set Your Admin Password
              </h1>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            For security, the Paradiese Admin Panel refuses access until <code className="bg-ivory px-1.5 py-0.5 rounded border border-forest/15 font-mono text-forest">ADMIN_PASSWORD</code> is configured in your environment variables.
          </p>

          <ol className="space-y-2.5 text-xs text-dark/90 bg-ivory rounded-2xl border border-forest/10 p-4 list-decimal list-inside">
            <li>
              Open <strong>Vercel Project Settings → Environment Variables</strong> (or local <code className="font-mono">.env</code>).
            </li>
            <li>
              Add <code className="font-mono font-semibold text-forest">ADMIN_PASSWORD</code> (use 14+ strong characters).
            </li>
            <li>
              Optionally set <code className="font-mono font-semibold text-forest">AUTH_SECRET</code> for independent cookie signing.
            </li>
            <li>
              Click <strong>Redeploy</strong> in Vercel so Serverless Functions load the password, then retry below.
            </li>
          </ol>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline"
            >
              <ArrowLeft size={14} />
              Back to Website
            </Link>

            <button
              type="button"
              onClick={checkSession}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest hover:bg-forest-deep text-cream px-5 py-2.5 text-xs font-semibold cursor-pointer transition-colors"
            >
              <RefreshCw size={14} />
              Retry Connection Check
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── 3. Authenticated Password Login Form ─────────────────────────────
  if (!authState.authenticated) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-4 sm:p-6">
        <div className="rounded-3xl bg-cream/55 border border-forest/15 p-6 sm:p-9 max-w-md w-full shadow-sm space-y-6">
          <div className="text-center space-y-2">
            <img
              src="/images/brand-logo-hi-res.webp"
              alt="Paradiese Sundry Crunchy"
              className="h-10 w-auto mx-auto object-contain"
              width={110}
              height={44}
            />
            <div className="inline-flex items-center gap-1.5 rounded-full bg-forest/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-forest">
              <Lock size={12} />
              Store Operations Admin
            </div>
            <h1 className="font-serif text-3xl font-bold text-dark">Admin Sign In</h1>
            <p className="text-xs text-muted">
              Manage customer orders, shipping dispatch, product pricing, stock, B2B leads, and site settings.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold text-dark mb-1.5">
                Admin Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="Enter admin password"
                  className="w-full rounded-xl border border-forest/20 bg-ivory pl-4 pr-11 py-3 text-sm text-dark focus:outline-none focus:border-forest"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-forest cursor-pointer p-1"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {loginError && (
              <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-full bg-forest hover:bg-forest-deep disabled:opacity-60 text-cream py-3 px-6 text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              {loginBusy ? 'Signing In...' : 'Sign In to Admin Panel'}
            </button>
          </form>

          <div className="pt-2 border-t border-cream flex items-center justify-between text-[11px] text-muted">
            <Link to="/" className="inline-flex items-center gap-1 text-forest font-semibold hover:underline">
              <ArrowLeft size={13} />
              Return to Website
            </Link>
            <span>Protected by HttpOnly cookie session</span>
          </div>
        </div>
      </div>
    );
  }

  // ── 4. Authenticated Workspace ───────────────────────────────────────
  return (
    <div className="min-h-screen bg-ivory text-dark flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-ivory/95 backdrop-blur-md border-b border-cream">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="shrink-0" aria-label="Paradiese Storefront">
              <img
                src="/images/brand-logo-hi-res.webp"
                alt="Paradiese"
                className="h-9 w-auto object-contain"
                width={98}
                height={38}
              />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-serif text-lg sm:text-xl font-bold text-dark leading-none">
                  Paradiese Admin
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-leaf/15 text-forest border border-leaf/30 px-2.5 py-0.5 text-[10px] font-bold">
                  <CheckCircle2 size={11} />
                  Live Postgres
                </span>
              </div>
              <p className="text-[11px] text-muted truncate">
                {settings.maintenanceMode
                  ? 'Maintenance notice active on storefront'
                  : 'Storefront live & accepting orders'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle className="w-9 h-9" />
            <button
              type="button"
              onClick={loadDashboardData}
              disabled={dataLoading}
              className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-cream/60 hover:bg-cream px-3.5 py-1.5 text-xs font-semibold text-forest cursor-pointer transition-colors"
            >
              <RefreshCw size={13} className={dataLoading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-ivory hover:bg-forest hover:text-cream px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors"
            >
              <span>View Website</span>
              <ExternalLink size={12} />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest/10 hover:bg-red-50 hover:text-red-700 border border-forest/15 px-3.5 py-1.5 text-xs font-semibold text-dark transition-colors cursor-pointer"
            >
              <LogOut size={13} />
              <span>Log Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 border-t border-cream/80">
          <nav
            aria-label="Admin sections"
            className="flex items-center gap-1.5 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {TABS.map((tab) => {
              const Icon = tab.Icon;
              const isCurrent = activeTab === tab.id;
              let badge = null;
              if (tab.id === 'orders' && metrics.unfulfilledCount > 0) {
                badge = metrics.unfulfilledCount;
              } else if (tab.id === 'catalog' && metrics.lowStockVariants > 0) {
                badge = metrics.lowStockVariants;
              } else if (tab.id === 'b2b' && metrics.newB2bCount > 0) {
                badge = metrics.newB2bCount;
              }

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-forest text-cream shadow-xs'
                      : 'text-dark/75 hover:bg-cream hover:text-forest'
                  }`}
                >
                  <Icon size={14} />
                  <span>{tab.label}</span>
                  {badge !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        isCurrent ? 'bg-gold text-forest-deep' : 'bg-forest/10 text-forest'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 mx-auto max-w-[1440px] w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {toast && (
          <div
            role="status"
            className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 shadow-xs ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-leaf/15 border-leaf/35 text-forest'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
              <span>{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ── TAB: OVERVIEW ───────────────────────────────────────────── */}
        {activeTab === 'overview' && (
          dataLoading && catalog.length === 0 && orders.length === 0 ? (
            <AdminDashboardSkeleton />
          ) : (
          <div className="space-y-6">
            {/* 4 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="text-left rounded-2xl bg-cream/55 hover:bg-cream border border-forest/12 p-5 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-muted">
                  <span>Confirmed Revenue</span>
                  <IndianRupee size={16} className="text-forest" />
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-forest mt-2 tabular-nums">
                  {formatInr(metrics.totalRevenuePaise || 0)}
                </div>
                <p className="text-[11px] text-muted mt-1">
                  Across {metrics.totalOrders || 0} total orders
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="text-left rounded-2xl bg-cream/55 hover:bg-cream border border-forest/12 p-5 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-muted">
                  <span>Orders Ready to Pack</span>
                  <Package size={16} className="text-amber-700" />
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-dark mt-2 tabular-nums">
                  {metrics.unfulfilledCount || 0}
                </div>
                <p className="text-[11px] text-muted mt-1">Click to dispatch &amp; add AWB</p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className="text-left rounded-2xl bg-cream/55 hover:bg-cream border border-forest/12 p-5 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-muted">
                  <span>Active Products / Low Stock</span>
                  <Boxes size={16} className="text-leaf" />
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-dark mt-2 tabular-nums">
                  {metrics.activeProductsCount || catalog.length}{' '}
                  <span className="text-base font-semibold text-amber-700">
                    / {metrics.lowStockVariants || 0} low
                  </span>
                </div>
                <p className="text-[11px] text-muted mt-1">
                  {metrics.expiringSoonVariants > 0 ? (
                    <span className="font-semibold text-red-700">
                      {metrics.expiringSoonVariants} batch(es) expiring ≤45d
                    </span>
                  ) : (
                    'Edit pricing, MRP, or batches'
                  )}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('b2b')}
                className="text-left rounded-2xl bg-cream/55 hover:bg-cream border border-forest/12 p-5 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-muted">
                  <span>New B2B Leads</span>
                  <Building2 size={16} className="text-forest" />
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-dark mt-2 tabular-nums">
                  {metrics.newB2bCount || 0}
                </div>
                <p className="text-[11px] text-muted mt-1">
                  {b2bEnquiries.length} total wholesale requests
                </p>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* System Health & Quick Actions */}
              <div className="lg:col-span-5 rounded-2xl bg-cream/45 border border-forest/12 p-5 space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-forest">
                  <ShieldCheck size={16} />
                  <span>System &amp; Payment Status</span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between rounded-xl bg-ivory border border-forest/10 px-3.5 py-2.5">
                    <span className="font-medium text-dark">Neon Postgres Database</span>
                    <span className="font-bold text-forest">Connected</span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-ivory border border-forest/10 px-3.5 py-2.5">
                    <span className="font-medium text-dark">Razorpay Live Gateway</span>
                    <span
                      className={`font-bold ${
                        metrics.razorpayConfigured ? 'text-forest' : 'text-amber-700'
                      }`}
                    >
                      {metrics.razorpayConfigured ? 'Configured' : 'Keys Missing'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-ivory border border-forest/10 px-3.5 py-2.5">
                    <span className="font-medium text-dark">Free Shipping Rule</span>
                    <span className="font-bold text-forest">
                      Above {formatInr(settings.freeShippingThresholdPaise)} (Fee{' '}
                      {formatInr(settings.standardShippingPaise)})
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleSyncCatalog}
                    disabled={syncing}
                    className="inline-flex items-center gap-1.5 rounded-full bg-forest hover:bg-forest-deep text-cream px-4 py-2 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <RefreshCw size={13} className={syncing ? 'animate-spin' : ''} />
                    {syncing ? 'Syncing...' : 'Sync Catalog Defaults'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-ivory hover:bg-cream px-4 py-2 text-xs font-semibold text-forest cursor-pointer transition-colors"
                  >
                    <Settings size={13} />
                    Edit Website Settings
                  </button>
                </div>
              </div>

              {/* Priority Dispatch Queue */}
              <div className="lg:col-span-7 rounded-2xl bg-cream/45 border border-forest/12 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-forest">
                    <Activity size={16} />
                    <span>Orders Needing Dispatch Attention</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-semibold text-forest hover:underline cursor-pointer"
                  >
                    Manage All Orders →
                  </button>
                </div>

                {unfulfilledQueue.length === 0 ? (
                  <div className="rounded-xl bg-ivory border border-forest/10 p-6 text-center space-y-2">
                    <div className="w-10 h-10 mx-auto rounded-xl bg-cream flex items-center justify-center text-forest">
                      {orders.length === 0 ? <Sparkles size={18} /> : <PackageCheck size={18} />}
                    </div>
                    <p className="text-xs font-bold text-dark">
                      {orders.length === 0
                        ? 'Ready for Your First Order'
                        : 'All Caught Up — Zero Pending Dispatches'}
                    </p>
                    <p className="text-[11px] text-muted max-w-sm mx-auto">
                      {orders.length === 0
                        ? 'Confirmed Prepaid Razorpay and COD orders will appear here automatically for packing & AWB dispatch.'
                        : 'Every received order has been packed, shipped, delivered, or closed.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {unfulfilledQueue.map((ord) => {
                      const customer = getOrderCustomerView(ord);
                      return (
                        <div
                          key={ord.orderNumber}
                          className="rounded-xl bg-ivory border border-forest/10 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-bold text-forest">{ord.orderNumber}</div>
                            <div className="text-[11px] text-muted truncate">
                              {customer.fullName} • {customer.city}
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeStyleForPayment(
                                ord.paymentStatus
                              )}`}
                            >
                              {ord.paymentStatus}
                            </span>
                            <span className="font-bold text-dark tabular-nums">
                              {formatInr(ord.totalPaise || 0)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Webhook Audit Log */}
            <div className="rounded-2xl bg-cream/45 border border-forest/12 p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-forest">
                <Terminal size={15} />
                <span>Recent Razorpay Webhook Events</span>
              </div>

              {webhooks.length === 0 ? (
                <div className="rounded-xl bg-ivory border border-forest/10 px-4 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-dark">No Webhook Events Logged Yet</p>
                    <p className="text-[11px] text-muted mt-0.5">
                      Verified Razorpay payment.captured and order.paid events appear here automatically once customers pay online.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="rounded-full border border-forest/20 bg-cream/55 hover:bg-forest hover:text-cream px-3.5 py-1.5 text-[11px] font-semibold text-forest transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    Configure Alerts →
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-cream text-[11px] text-muted">
                        <th className="py-2 pr-3">Event ID</th>
                        <th className="py-2 px-2">Provider</th>
                        <th className="py-2 px-2">Event Type</th>
                        <th className="py-2 pl-2">Processed At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cream">
                      {webhooks.slice(0, 10).map((evt) => (
                        <tr key={evt.eventId}>
                          <td className="py-2 pr-3 font-mono text-[11px] text-dark">{evt.eventId}</td>
                          <td className="py-2 px-2 capitalize">{evt.provider}</td>
                          <td className="py-2 px-2 font-medium text-forest">{evt.eventType}</td>
                          <td className="py-2 pl-2 text-muted">{formatAdminDate(evt.processedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
          )
        )}

        {/* ── TAB: ORDERS ─────────────────────────────────────────────── */}
        {activeTab === 'orders' && (
          <AdminOrdersPanel orders={orders} onSaveOrder={handleSaveOrderOrB2B} />
        )}

        {/* ── TAB: CATALOG & STOCK ────────────────────────────────────── */}
        {activeTab === 'catalog' && (
          <AdminCatalogPanel
            products={catalog}
            onSaveProduct={handleSaveProduct}
            onSyncCatalog={handleSyncCatalog}
            onUploadImage={handleUploadImage}
            onAiAutofill={handleAiAutofill}
            onCreateProduct={handleCreateProduct}
            capabilities={catalogCapabilities}
            syncing={syncing}
          />
        )}

        {/* ── TAB: B2B LEADS ──────────────────────────────────────────── */}
        {activeTab === 'b2b' && (
          <AdminB2BPanel enquiries={b2bEnquiries} onSaveB2B={handleSaveOrderOrB2B} />
        )}

        {/* ── TAB: SITE SETTINGS ──────────────────────────────────────── */}
        {activeTab === 'settings' && (
          <AdminSettingsPanel
            key={JSON.stringify(settings)}
            settings={settings}
            onSaveSettings={handleSaveSettings}
            alertCapabilities={alertCapabilities}
            onSendTestAlert={handleSendTestAlert}
          />
        )}
      </main>
    </div>
  );
}
