'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { broadcastStoreSync, useStore } from '@/context/StoreContext';
import { formatDateIN, formatINR } from '@/lib/formatters';
import InventoryManager from './InventoryManager';
import OrdersManager from './OrdersManager';
import RatesManager from './RatesManager';
import ConsultationsManager from './ConsultationsManager';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'inventory', label: 'Vault Inventory' },
  { id: 'orders', label: 'Orders' },
  { id: 'rates', label: 'Bullion & Pricing' },
  { id: 'consultations', label: 'Consultations & Leads' },
];

export default function AdminConsole({ initialData, adminUser }) {
  const { setProducts, setRates } = useStore();
  const [data, setData] = useState(initialData);
  const [activeTab, setActiveTab] = useState('overview');
  const [toast, setToast] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [isDefaultPassword, setIsDefaultPassword] = useState(Boolean(adminUser?.isDefaultPassword));
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwStatus, setPwStatus] = useState({ error: '', success: '' });
  const [savingPw, setSavingPw] = useState(false);
  const [testingAlert, setTestingAlert] = useState(false);
  const tabRefs = useRef({});

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('tab');
    if (requested && TABS.some((t) => t.id === requested)) {
      setActiveTab(requested);
    }
  }, []);

  const selectTab = useCallback((tabId) => {
    setActiveTab(tabId);
    const url = new URL(window.location.href);
    if (tabId === 'overview') {
      url.searchParams.delete('tab');
    } else {
      url.searchParams.set('tab', tabId);
    }
    window.history.replaceState({}, '', url.pathname + url.search);
  }, []);

  const handleTabKeyDown = (e, idx) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;
    if (nextIdx === null) return;
    e.preventDefault();
    const targetTab = TABS[nextIdx].id;
    selectTab(targetTab);
    tabRefs.current[targetTab]?.focus();
  };

  const notify = useCallback((msg) => {
    setToast(msg);
  }, []);

  const reloadAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/store?scope=admin', { cache: 'no-store' });
      if (res.status === 401) {
        window.location.assign('/admin/login');
        return;
      }
      if (!res.ok) return;
      const fresh = await res.json();
      setData(fresh);
      if (Array.isArray(fresh.products)) setProducts(fresh.products);
      if (fresh.rates) setRates(fresh.rates);
      broadcastStoreSync();
    } finally {
      setRefreshing(false);
    }
  }, [setProducts, setRates]);

  const handleTestPhoneAlert = async () => {
    setTestingAlert(true);
    try {
      const res = await fetch('/api/admin/test-alert', { method: 'POST' });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Could not send test alert.');
      notify(`Test push alert sent via ${body.provider || 'alert channel'}!`);
    } catch (err) {
      notify(err.message);
    } finally {
      setTestingAlert(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.assign('/admin/login');
    }
  };

  const handlePasswordUpdate = async (e) => {
    e.preventDefault();
    setPwStatus({ error: '', success: '' });
    if (pwForm.newPassword.length < 8) {
      setPwStatus({ error: 'New password must be at least 8 characters.', success: '' });
      return;
    }
    setSavingPw(true);
    try {
      const res = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pwForm),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Could not update password.');
      setIsDefaultPassword(false);
      setPwForm({ currentPassword: '', newPassword: '' });
      setPwStatus({ error: '', success: 'Admin password updated securely.' });
      setShowPasswordForm(false);
      notify('Atelier admin password updated.');
    } catch (err) {
      setPwStatus({ error: err.message, success: '' });
    } finally {
      setSavingPw(false);
    }
  };

  const metrics = useMemo(() => {
    const products = data.products || [];
    const orders = data.orders || [];
    const consultations = data.consultations || [];

    const totalRevenue = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + (o.totals?.total || 0), 0);

    const inventoryValue = products.reduce(
      (sum, p) => sum + (Number(p.price) || 0) * (Number(p.stock) || 0),
      0
    );

    const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= 2).length;
    const outOfStockCount = products.filter((p) => p.stock <= 0).length;
    const pendingConsultations = consultations.filter(
      (c) => c.status === 'New' || c.status === 'Scheduled'
    ).length;

    const categoryMap = new Map();
    for (const p of products) {
      const entry = categoryMap.get(p.category) || { count: 0, units: 0, value: 0 };
      entry.count += 1;
      entry.units += p.stock;
      entry.value += p.price * p.stock;
      categoryMap.set(p.category, entry);
    }

    return {
      totalRevenue,
      inventoryValue,
      lowStockCount,
      outOfStockCount,
      pendingConsultations,
      categoryBreakdown: [...categoryMap.entries()],
    };
  }, [data]);

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-gold-400">
            Jaipur &amp; Mumbai Operations
          </p>
          <h1 className="font-serif text-3xl md:text-4xl text-luxury-ivory mt-1">
            Atelier Management Console
          </h1>
          {adminUser && (
            <p className="text-xs text-luxury-muted mt-1">
              Signed in as <strong className="text-luxury-ivory">{adminUser.email}</strong> ({adminUser.role})
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setShowPasswordForm((prev) => !prev)}
            className="min-h-10 px-3.5 py-2 border border-luxury-border hover:border-gold-400 text-xs text-luxury-ivory rounded-sm cursor-pointer"
          >
            {showPasswordForm ? 'Close Security' : 'Change Password'}
          </button>
          <button
            type="button"
            onClick={reloadAll}
            disabled={refreshing}
            className="luxury-outline-button !min-h-10 !py-2 !px-4 text-xs"
          >
            {refreshing ? 'Syncing…' : 'Sync Vault Data'}
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="min-h-10 px-3.5 py-2 border border-sindoor/45 bg-sindoor/10 hover:bg-sindoor/20 text-xs text-red-700 rounded-sm cursor-pointer disabled:opacity-50"
          >
            {signingOut ? 'Signing Out…' : 'Sign Out'}
          </button>
        </div>
      </div>

      {isDefaultPassword && (
        <div className="p-4 bg-gold-500/10 border border-gold-500/40 rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <p className="text-gold-200">
            Default studio credentials are active. Update your password or set <code className="font-mono text-gold-300">ADMIN_PASSWORD</code> before public deployment.
          </p>
          <button
            type="button"
            onClick={() => setShowPasswordForm(true)}
            className="px-3 py-1.5 border border-gold-400 text-gold-300 hover:bg-gold-500/20 rounded-sm shrink-0 cursor-pointer"
          >
            Update Password Now
          </button>
        </div>
      )}

      {showPasswordForm && (
        <form onSubmit={handlePasswordUpdate} className="p-5 luxury-card rounded-sm space-y-4">
          <h2 className="font-serif text-lg text-gold-300">Update Admin Password</h2>
          {pwStatus.error && (
            <p role="alert" className="text-xs text-red-700">
              {pwStatus.error}
            </p>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-cur-pw" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                Current Password
              </label>
              <input
                id="admin-cur-pw"
                type="password"
                required
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                className="w-full min-h-10 px-3 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-new-pw" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                New Password (8+ characters)
              </label>
              <input
                id="admin-new-pw"
                type="password"
                required
                minLength={8}
                value={pwForm.newPassword}
                onChange={(e) => setPwForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                className="w-full min-h-10 px-3 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPasswordForm(false)}
              className="min-h-9 px-3 py-1.5 border border-luxury-border text-xs text-luxury-muted rounded-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPw}
              className="luxury-button !min-h-9 !py-1.5 !px-4 text-xs"
            >
              {savingPw ? 'Updating…' : 'Save New Password'}
            </button>
          </div>
        </form>
      )}

      {/* Polite Status Banner */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="px-4 py-3 bg-emerald-heritage/10 border border-emerald-heritage/35 text-emerald-900 text-xs rounded-sm flex items-center justify-between gap-4"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast('')}
            className="text-emerald-800 hover:text-luxury-ivory underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div role="tablist" aria-label="Admin sections" className="flex flex-wrap gap-2 border-b border-luxury-border pb-3">
        {TABS.map((tab, idx) => {
          const selected = activeTab === tab.id;
          let countBadge = '';
          if (tab.id === 'inventory') countBadge = ` (${data.products.length})`;
          if (tab.id === 'orders') countBadge = ` (${data.orders.length})`;
          if (tab.id === 'consultations') countBadge = ` (${data.consultations.length})`;

          return (
            <button
              key={tab.id}
              id={`admin-tab-${tab.id}`}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              role="tab"
              type="button"
              tabIndex={selected ? 0 : -1}
              aria-selected={selected}
              aria-controls={`admin-panel-${tab.id}`}
              onClick={() => selectTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`min-h-10 px-4 py-2 text-xs uppercase tracking-[0.12em] rounded-sm border transition-colors cursor-pointer ${
                selected
                  ? 'bg-gold-500 text-[#1d1610] border-gold-400 font-semibold'
                  : 'bg-luxury-surface text-luxury-muted border-luxury-border hover:text-luxury-ivory'
              }`}
            >
              {tab.label}
              {countBadge}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div
        role="tabpanel"
        id={`admin-panel-${activeTab}`}
        aria-labelledby={`admin-tab-${activeTab}`}
      >
        {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* KPI Grid */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="luxury-card p-5 rounded-sm space-y-1.5">
              <p className="text-xs uppercase tracking-wider text-luxury-muted">Order Book Value</p>
              <p className="font-serif text-3xl text-gold-300">{formatINR(metrics.totalRevenue)}</p>
              <p className="text-[11px] text-emerald-heritage">
                Across {data.orders.length} active client orders
              </p>
            </div>

            <div className="luxury-card p-5 rounded-sm space-y-1.5">
              <p className="text-xs uppercase tracking-wider text-luxury-muted">Vault Valuation</p>
              <p className="font-serif text-3xl text-luxury-ivory">{formatINR(metrics.inventoryValue)}</p>
              <p className="text-[11px] text-luxury-muted">
                {data.products.length} distinct craft designs
              </p>
            </div>

            <div className="luxury-card p-5 rounded-sm space-y-1.5">
              <p className="text-xs uppercase tracking-wider text-luxury-muted">Low Stock Alerts</p>
              <p className="font-serif text-3xl text-gold-400">{metrics.lowStockCount}</p>
              <p className="text-[11px] text-luxury-muted">
                1–2 units left · {metrics.outOfStockCount} sold out
              </p>
            </div>

            <div className="luxury-card p-5 rounded-sm space-y-1.5">
              <p className="text-xs uppercase tracking-wider text-luxury-muted">Bridal Appointments</p>
              <p className="font-serif text-3xl text-luxury-ivory">{metrics.pendingConsultations}</p>
              <p className="text-[11px] text-luxury-muted">
                {data.subscribers.length} Royal Circle members
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Category Valuation */}
            <div className="lg:col-span-6 luxury-card p-6 rounded-sm space-y-4">
              <h2 className="font-serif text-xl text-luxury-ivory">Vault Allocation by Craft Category</h2>
              <div className="space-y-4 tabular-nums">
                {metrics.categoryBreakdown.map(([category, stats]) => {
                  const pct = metrics.inventoryValue
                    ? Math.round((stats.value / metrics.inventoryValue) * 100)
                    : 0;
                  return (
                    <div key={category} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-luxury-ivory">{category}</span>
                        <span className="text-gold-300">
                          {formatINR(stats.value)} ({stats.units} units · {pct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-luxury-border/70 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-gold-600 to-gold-400"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Orders Snapshot */}
            <div className="lg:col-span-6 luxury-card p-6 rounded-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl text-luxury-ivory">Latest Client Orders</h2>
                <button
                  type="button"
                  onClick={() => selectTab('orders')}
                  className="text-xs text-gold-400 hover:text-gold-300 underline cursor-pointer"
                >
                  Manage All →
                </button>
              </div>
              <ul className="divide-y divide-luxury-border/70 text-xs tabular-nums">
                {data.orders.slice(0, 4).map((order) => (
                  <li key={order.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-luxury-ivory font-medium">
                        {order.customerName}{' '}
                        <span className="text-gold-400 font-mono">({order.id})</span>
                      </p>
                      <p className="text-luxury-muted">
                        {order.status} · {formatDateIN(order.createdAt)}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-gold-300">
                      {formatINR(order.totals.total)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="luxury-card p-5 rounded-sm flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-lg text-luxury-ivory">Vault Exports &amp; Database Backup</h2>
              <p className="text-xs text-luxury-muted">
                Download spreadsheet-safe CSV reports or a consistent SQLite vault snapshot ({metrics.outOfStockCount} out of stock · {metrics.lowStockCount} low stock).
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <a
                href="/api/admin/export?type=orders"
                className="px-3 py-2 border border-luxury-border hover:border-gold-400 text-luxury-ivory rounded-sm"
              >
                Orders CSV
              </a>
              <a
                href="/api/admin/export?type=inventory"
                className="px-3 py-2 border border-luxury-border hover:border-gold-400 text-luxury-ivory rounded-sm"
              >
                Inventory CSV
              </a>
              <a
                href="/api/admin/export?type=consultations"
                className="px-3 py-2 border border-luxury-border hover:border-gold-400 text-luxury-ivory rounded-sm"
              >
                Consultations CSV
              </a>
              <a
                href="/api/admin/backup"
                className="px-3 py-2 border border-gold-500/40 bg-gold-500/10 text-gold-300 hover:bg-gold-500/20 rounded-sm font-medium"
              >
                Download Vault (.db)
              </a>
              <button
                type="button"
                disabled={testingAlert}
                onClick={handleTestPhoneAlert}
                className="px-3 py-2 border border-emerald-heritage/45 bg-emerald-heritage/10 text-emerald-800 hover:bg-emerald-heritage/20 rounded-sm font-medium cursor-pointer disabled:opacity-50"
              >
                {testingAlert ? 'Sending Alert…' : 'Send Test Phone Alert'}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'inventory' && (
        <InventoryManager products={data.products} onMutated={reloadAll} onNotify={notify} />
      )}

      {activeTab === 'orders' && (
        <OrdersManager orders={data.orders} onMutated={reloadAll} onNotify={notify} />
      )}

      {activeTab === 'rates' && (
        <RatesManager rates={data.rates} onMutated={reloadAll} onNotify={notify} />
      )}

      {activeTab === 'consultations' && (
        <ConsultationsManager
          consultations={data.consultations}
          subscribers={data.subscribers}
          onMutated={reloadAll}
          onNotify={notify}
        />
      )}
      </div>
    </div>
  );
}
