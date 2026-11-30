import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  Boxes,
  RefreshCw,
  Search,
} from 'lucide-react';
import { ApiError, api } from '../api/client';
import type { AuditorDashboardResponse } from '../types/warehouse';

function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(year, (month || 1) - 1, day || 1));
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export default function AuditorDashboardPage() {
  const [data, setData] = useState<AuditorDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const response = await api.getAuditorDashboard();
      setData(response);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load auditor dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const filteredPallets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const pallets = data?.active_pallets ?? [];
    if (!q) return pallets;
    return pallets.filter(
      (p) =>
        p.pallet_number.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.item_name.toLowerCase().includes(q) ||
        (p.location_code ?? '').toLowerCase().includes(q)
    );
  }, [data, search]);

  if (loading && !data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Loading auditor analytics...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Auditor Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Live capacity inspection, 7-day occupancy history, and pallet audit log
          </p>
        </div>

        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <>
          {/* KPI Summary Cards */}
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Capacity summary">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Occupied Slots
              </p>
              <p
                className="mt-2 text-3xl font-bold text-rose-700"
                data-testid="auditor-occupied-count"
              >
                {data.summary.occupied_count}
              </p>
              <p className="mt-1 text-xs text-slate-500">Currently holding pallets</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Free Slots
              </p>
              <p
                className="mt-2 text-3xl font-bold text-emerald-700"
                data-testid="auditor-free-count"
              >
                {data.summary.free_count}
              </p>
              <p className="mt-1 text-xs text-slate-500">Ready for incoming stock</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Utilization
              </p>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {data.summary.occupancy_percentage}%
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Of {data.summary.total_storage} storage locations
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Floor Capacity
              </p>
              <p className="mt-2 text-3xl font-bold text-slate-900">{data.summary.total_storage}</p>
              <p className="mt-1 text-xs text-slate-500">Excludes transient A1 point</p>
            </div>
          </section>

          {/* 7-Day Historical Occupancy & Free Capacity Chart */}
          <section
            className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm"
            data-testid="occupancy-chart"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-slate-700" aria-hidden="true" />
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    7-Day Occupancy &amp; Free Capacity
                  </h2>
                  <p className="text-xs text-slate-500">
                    Past 6 days show seeded end-of-day snapshots; Today reflects live warehouse stock
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs font-medium text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded bg-rose-500" aria-hidden="true" />
                  Occupied
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded bg-emerald-500" aria-hidden="true" />
                  Free Capacity
                </span>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-7 gap-2 sm:gap-4 items-end">
              {data.history.map((day) => {
                const occPct = Math.round((day.occupied_count / day.total_capacity) * 100);
                const freePct = 100 - occPct;

                return (
                  <div
                    key={day.date}
                    data-testid={`history-bar-${day.date}`}
                    className="flex flex-col items-center gap-2"
                  >
                    <div className="text-[11px] font-semibold text-slate-700 text-center">
                      <span className="text-rose-700">{day.occupied_count}</span>
                      <span className="text-slate-400"> / </span>
                      <span className="text-emerald-700">{day.free_count}</span>
                    </div>

                    <div
                      className="flex h-44 w-full max-w-[52px] flex-col overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                      title={`${day.date}: ${day.occupied_count} occupied, ${day.free_count} free (${day.load_count} loads, ${day.unload_count} unloads)`}
                    >
                      <div
                        className="w-full bg-emerald-500/85 transition-all"
                        style={{ height: `${freePct}%` }}
                      />
                      <div
                        className="w-full bg-rose-500 transition-all"
                        style={{ height: `${occPct}%` }}
                      />
                    </div>

                    <div className="text-center">
                      <p className="text-xs font-medium text-slate-800">
                        {formatShortDate(day.date)}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {day.is_today ? (
                          <span className="rounded bg-slate-900 px-1.5 py-0.5 font-semibold text-white">
                            Today
                          </span>
                        ) : (
                          `+${day.load_count}/-${day.unload_count}`
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Active Stored Pallets & Movement Audit */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Active Inventory Table */}
            <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Boxes className="h-5 w-5 text-slate-700" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Active Stored Pallets ({filteredPallets.length})
                  </h2>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by slot, pallet, item..."
                    aria-label="Filter active pallets"
                    className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              {filteredPallets.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No stored pallets match the current filter.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-2 pr-3">Slot</th>
                        <th className="py-2 pr-3">Pallet #</th>
                        <th className="py-2 pr-3">Barcode</th>
                        <th className="py-2 pr-3">Item</th>
                        <th className="py-2 text-right">Qty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredPallets.map((pallet) => (
                        <tr key={pallet.id} className="hover:bg-slate-50">
                          <td className="py-2.5 pr-3 font-bold text-slate-900">
                            {pallet.location_code}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-xs text-slate-800">
                            {pallet.pallet_number}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-xs text-slate-600">
                            {pallet.barcode}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-800">{pallet.item_name}</td>
                          <td className="py-2.5 text-right font-medium text-slate-900">
                            {pallet.quantity}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Recent Movements */}
            <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-4">
                Recent Floor Movements
              </h2>
              {data.recent_movements.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No Load/Unload movements recorded yet.
                </p>
              ) : (
                <ul className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {data.recent_movements.map((mv) => (
                    <li
                      key={mv.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`mt-0.5 rounded-md p-1.5 ${
                            mv.action === 'LOAD'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {mv.action === 'LOAD' ? (
                            <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowUpFromLine className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </span>
                        <div>
                          <p className="font-semibold text-slate-900">
                            {mv.action} {mv.pallet_number} · {mv.location_code}
                          </p>
                          <p className="text-slate-600">
                            {mv.item_name} ({mv.quantity} units)
                          </p>
                          <p className="text-slate-400 mt-0.5">
                            by {mv.performed_by_username || 'system'}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {new Date(mv.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
