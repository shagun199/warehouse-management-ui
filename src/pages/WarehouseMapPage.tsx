import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Package,
  PackageMinus,
  PackagePlus,
  RefreshCw,
} from 'lucide-react';
import { ApiError, api } from '../api/client';
import LoadPalletModal from '../components/LoadPalletModal';
import { useAuth } from '../context/AuthContext';
import type { Pallet, WarehouseLocation, WarehouseStateResponse } from '../types/warehouse';

const COLUMNS: Array<'A' | 'B' | 'C' | 'D' | 'E'> = ['A', 'B', 'C', 'D', 'E'];
const ROWS: Array<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];
const POLL_INTERVAL_MS = 3000;

export default function WarehouseMapPage() {
  const { hasRole } = useAuth();
  const canOperateStock = hasRole('TECHNICIAN', 'ADMIN');

  const [warehouse, setWarehouse] = useState<WarehouseStateResponse | null>(null);
  const [selectedCode, setSelectedCode] = useState<string>('A1');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [loadModalOpen, setLoadModalOpen] = useState(false);
  const [loadTargetCode, setLoadTargetCode] = useState<string | undefined>(undefined);
  const [confirmingUnload, setConfirmingUnload] = useState(false);
  const [unloading, setUnloading] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  const fetchWarehouse = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const data = await api.getWarehouseState();
      setWarehouse(data);
      setError(null);
      setLastSyncedAt(new Date().toLocaleTimeString());
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to load warehouse floor state.');
      }
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchWarehouse();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') {
        fetchWarehouse();
      }
    }, POLL_INTERVAL_MS);

    const handleFocusOrVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchWarehouse();
      }
    };

    window.addEventListener('focus', handleFocusOrVisibility);
    document.addEventListener('visibilitychange', handleFocusOrVisibility);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleFocusOrVisibility);
      document.removeEventListener('visibilitychange', handleFocusOrVisibility);
    };
  }, [fetchWarehouse]);

  const locationByCode = useMemo(() => {
    const map = new Map<string, WarehouseLocation>();
    for (const loc of warehouse?.grid ?? []) {
      map.set(loc.code, loc);
    }
    return map;
  }, [warehouse]);

  const freeLocations = useMemo(
    () => (warehouse?.grid ?? []).filter((loc) => loc.state === 'FREE'),
    [warehouse]
  );

  const selectedLocation = locationByCode.get(selectedCode) ?? null;

  useEffect(() => {
    setConfirmingUnload(false);
  }, [selectedCode]);

  function openLoadDialog(targetCode?: string) {
    setLoadTargetCode(targetCode);
    setLoadModalOpen(true);
  }

  function handleLoadSuccess(message: string, pallet: Pallet) {
    setLoadModalOpen(false);
    setFeedback({ type: 'success', text: message });
    if (pallet.location_code) {
      setSelectedCode(pallet.location_code);
    }
    fetchWarehouse();
  }

  async function handleUnload() {
    if (!selectedLocation || selectedLocation.state !== 'OCCUPIED') return;
    setUnloading(true);
    setFeedback(null);
    try {
      const result = await api.unloadPallet(selectedLocation.code);
      setConfirmingUnload(false);
      setFeedback({ type: 'success', text: result.message });
      await fetchWarehouse();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to unload pallet.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setUnloading(false);
    }
  }

  if (loading && !warehouse) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Loading 5×5 warehouse floor...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Warehouse Floor Map</h1>
          <p className="mt-1 text-sm text-slate-600">
            5×5 Automated Storage Grid ·{' '}
            <span className="font-medium text-slate-800" data-testid="occupancy-summary">
              {warehouse?.summary.occupied_count ?? 0} occupied /{' '}
              {warehouse?.summary.free_count ?? 24} free
            </span>{' '}
            of {warehouse?.summary.total_storage ?? 24} storage locations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
            <span>Live sync (3s){lastSyncedAt ? ` · ${lastSyncedAt}` : ''}</span>
          </div>

          <button
            type="button"
            onClick={() => fetchWarehouse(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </button>

          {canOperateStock && (
            <button
              type="button"
              data-testid="open-load-dialog"
              onClick={() => openLoadDialog()}
              disabled={freeLocations.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <PackagePlus className="h-4 w-4" aria-hidden="true" />
              Load Pallet
            </button>
          )}
        </div>
      </div>

      {/* Feedback & Errors */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-2 rounded-lg border p-3.5 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium underline opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Legend */}
      <div
        className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs sm:text-sm"
        aria-label="Warehouse floor legend"
      >
        <span className="font-semibold text-slate-700 mr-1">Legend:</span>
        <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-emerald-900">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          <span className="font-semibold">FREE</span>
          <span className="text-emerald-700">(Green · Available)</span>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-rose-50 px-2.5 py-1 text-rose-900">
          <Package className="h-3.5 w-3.5 text-rose-700" aria-hidden="true" />
          <span className="font-semibold">OCCUPIED</span>
          <span className="text-rose-700">(Red · Pallet Stored)</span>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-md border-2 border-dashed border-amber-400 bg-amber-50 px-2.5 py-1 text-amber-950">
          <ArrowLeftRight className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
          <span className="font-semibold">TRANSFER</span>
          <span className="text-amber-800">(A1 Entry / Exit)</span>
        </div>
      </div>

      {/* Main Split: 5x5 Grid + Location Details */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 5x5 Grid */}
        <section
          className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-3 sm:p-5 shadow-sm"
          aria-label="5 by 5 warehouse floor grid"
        >
          {/* Column headers */}
          <div className="grid grid-cols-[24px_repeat(5,minmax(0,1fr))] sm:grid-cols-[32px_repeat(5,minmax(0,1fr))] gap-1.5 sm:gap-2.5 mb-2">
            <div />
            {COLUMNS.map((col) => (
              <div
                key={col}
                className="text-center text-xs font-bold uppercase tracking-wider text-slate-500"
              >
                Col {col}
              </div>
            ))}
          </div>

          <div className="space-y-1.5 sm:space-y-2.5">
            {ROWS.map((row) => (
              <div
                key={row}
                className="grid grid-cols-[24px_repeat(5,minmax(0,1fr))] sm:grid-cols-[32px_repeat(5,minmax(0,1fr))] gap-1.5 sm:gap-2.5 items-stretch"
              >
                <div className="flex items-center justify-center text-xs font-bold text-slate-500">
                  {row}
                </div>
                {COLUMNS.map((col) => {
                  const code = `${col}${row}`;
                  const cell = locationByCode.get(code);
                  const isSelected = selectedCode === code;

                  if (!cell) {
                    return <div key={code} className="h-16 sm:h-24 rounded-xl bg-slate-100" />;
                  }

                  if (cell.is_transfer_point) {
                    return (
                      <button
                        key={code}
                        type="button"
                        data-testid={`cell-${code}`}
                        data-state="TRANSFER"
                        onClick={() => setSelectedCode(code)}
                        aria-label={`${code} transfer point`}
                        className={`flex h-16 sm:h-24 flex-col items-center justify-center rounded-xl border-2 border-dashed border-amber-400 bg-amber-50 p-1 sm:p-2 text-amber-950 transition-all hover:bg-amber-100 ${
                          isSelected ? 'ring-2 ring-slate-900 ring-offset-2' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1">
                          <ArrowLeftRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-700" aria-hidden="true" />
                          <span className="text-xs sm:text-sm font-bold">{code}</span>
                        </div>
                        <span className="mt-1 rounded bg-amber-200/80 px-1 sm:px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wide">
                          TRANSFER
                        </span>
                      </button>
                    );
                  }

                  const isOccupied = cell.state === 'OCCUPIED';

                  return (
                    <button
                      key={code}
                      type="button"
                      data-testid={`cell-${code}`}
                      data-state={cell.state}
                      onClick={() => setSelectedCode(code)}
                      aria-label={`${code} ${cell.state.toLowerCase()}${
                        cell.pallet ? ` pallet ${cell.pallet.pallet_number}` : ''
                      }`}
                      className={`flex h-16 sm:h-24 flex-col items-center justify-between rounded-xl border p-1.5 sm:p-2.5 text-left transition-all ${
                        isOccupied
                          ? 'border-rose-300 bg-rose-50 text-rose-950 hover:bg-rose-100'
                          : 'border-emerald-300 bg-emerald-50 text-emerald-950 hover:bg-emerald-100'
                      } ${isSelected ? 'ring-2 ring-slate-900 ring-offset-2' : ''}`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-xs sm:text-sm font-bold">{code}</span>
                        {isOccupied ? (
                          <Package className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-rose-700" aria-hidden="true" />
                        ) : (
                          <CheckCircle2
                            className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-700"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      <div className="w-full">
                        {isOccupied && cell.pallet && (
                          <p className="hidden sm:block truncate font-mono text-[11px] font-medium text-rose-900">
                            {cell.pallet.pallet_number}
                          </p>
                        )}
                        <span
                          className={`inline-block rounded px-1 sm:px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wide ${
                            isOccupied
                              ? 'bg-rose-200/80 text-rose-900'
                              : 'bg-emerald-200/80 text-emerald-900'
                          }`}
                        >
                          {isOccupied ? 'OCCUPIED' : 'FREE'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        {/* Location & Pallet Inspector Panel */}
        <aside
          className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between"
          data-testid="location-inspector"
        >
          {!selectedLocation ? (
            <p className="text-sm text-slate-600">Select a grid location to inspect details.</p>
          ) : selectedLocation.is_transfer_point ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                    Transfer Point
                  </span>
                  <h2 className="text-xl font-bold text-slate-900">{selectedLocation.code}</h2>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                  TRANSFER
                </span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Location <strong>A1</strong> is the transient palletization and dispatch point.
                Incoming pallets enter through A1 before the shuttle moves them to storage, and
                unloaded pallets return to A1 and exit stock immediately.
              </p>
              {canOperateStock && (
                <button
                  type="button"
                  onClick={() => openLoadDialog()}
                  disabled={freeLocations.length === 0}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <PackagePlus className="h-4 w-4" aria-hidden="true" />
                  Start Load at A1
                </button>
              )}
            </div>
          ) : selectedLocation.state === 'FREE' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    Storage Location
                  </span>
                  <h2 className="text-xl font-bold text-slate-900">{selectedLocation.code}</h2>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  FREE
                </span>
              </div>
              <p className="text-sm text-slate-600">
                Storage slot <strong>{selectedLocation.code}</strong> is currently empty and ready
                to receive one pallet.
              </p>
              {canOperateStock ? (
                <button
                  type="button"
                  data-testid="load-into-selected"
                  onClick={() => openLoadDialog(selectedLocation.code)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  <PackagePlus className="h-4 w-4" aria-hidden="true" />
                  Load Pallet to {selectedLocation.code}
                </button>
              ) : (
                <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  Auditor access is read-only.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                    Occupied Storage Slot
                  </span>
                  <h2 className="text-xl font-bold text-slate-900">{selectedLocation.code}</h2>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-900">
                  <Package className="h-3.5 w-3.5" aria-hidden="true" />
                  OCCUPIED
                </span>
              </div>

              {selectedLocation.pallet && (
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <dt className="text-xs text-slate-500">Pallet Number</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                      {selectedLocation.pallet.pallet_number}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <dt className="text-xs text-slate-500">Barcode</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                      {selectedLocation.pallet.barcode}
                    </dd>
                  </div>
                  <div className="col-span-2 rounded-lg bg-slate-50 p-2.5">
                    <dt className="text-xs text-slate-500">Item / Product</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {selectedLocation.pallet.item_name}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <dt className="text-xs text-slate-500">Quantity</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {selectedLocation.pallet.quantity} units
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <dt className="text-xs text-slate-500">Loaded By</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">
                      {selectedLocation.pallet.loaded_by_username || 'system'}
                    </dd>
                  </div>
                  <div className="col-span-2 rounded-lg bg-slate-50 p-2.5">
                    <dt className="text-xs text-slate-500">Loaded At</dt>
                    <dd className="mt-0.5 text-xs font-medium text-slate-800">
                      {new Date(selectedLocation.pallet.loaded_at).toLocaleString()}
                    </dd>
                  </div>
                </dl>
              )}

              {canOperateStock ? (
                confirmingUnload ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 space-y-3">
                    <p className="text-xs font-medium text-rose-900">
                      Confirm unloading <strong>{selectedLocation.pallet?.pallet_number}</strong>{' '}
                      from <strong>{selectedLocation.code}</strong> via A1? This removes the pallet
                      from warehouse stock.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid="confirm-unload-button"
                        onClick={handleUnload}
                        disabled={unloading}
                        className="flex-1 rounded-lg bg-rose-700 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                      >
                        {unloading ? 'Unloading...' : 'Confirm Unload'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingUnload(false)}
                        disabled={unloading}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="unload-button"
                    onClick={() => setConfirmingUnload(true)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-rose-300 bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
                  >
                    <PackageMinus className="h-4 w-4" aria-hidden="true" />
                    Unload Pallet
                  </button>
                )
              ) : (
                <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  Auditor access is read-only. Stock unloading is disabled.
                </p>
              )}
            </div>
          )}

          {warehouse?.shuttle && (
            <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500 flex items-center justify-between">
              <span>
                Shuttle <strong className="text-slate-800">{warehouse.shuttle.identifier}</strong>
              </span>
              <span>
                {warehouse.shuttle.status} · {warehouse.shuttle.battery_percentage}% battery
              </span>
            </div>
          )}
        </aside>
      </div>

      <LoadPalletModal
        isOpen={loadModalOpen}
        freeLocations={freeLocations}
        initialLocationCode={loadTargetCode}
        onClose={() => setLoadModalOpen(false)}
        onSuccess={handleLoadSuccess}
      />
    </div>
  );
}
