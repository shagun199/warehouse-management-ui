import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, BatteryCharging, Bot, RefreshCw } from 'lucide-react';
import { ApiError, api } from '../api/client';
import type { Shuttle } from '../types/warehouse';

export default function ShuttlePage() {
  const [shuttle, setShuttle] = useState<Shuttle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadShuttle = useCallback(async () => {
    try {
      const data = await api.getShuttleStatus();
      setShuttle(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load shuttle status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShuttle();
  }, [loadShuttle]);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Loading shuttle status...
      </div>
    );
  }

  const battery = shuttle?.battery_percentage ?? 0;
  const batteryColor =
    battery >= 60 ? 'bg-emerald-600' : battery >= 25 ? 'bg-amber-500' : 'bg-rose-600';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Shuttle Status</h1>
          <p className="mt-1 text-sm text-slate-600">
            Database-backed telemetry for the floor pallet shuttle (read-only)
          </p>
        </div>

        <button
          type="button"
          onClick={loadShuttle}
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

      {shuttle && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3 text-slate-500">
              <Bot className="h-5 w-5 text-slate-700" aria-hidden="true" />
              <span className="text-sm font-medium">Shuttle Identifier</span>
            </div>
            <p
              className="mt-3 font-mono text-3xl font-bold text-slate-900"
              data-testid="shuttle-identifier"
            >
              {shuttle.identifier}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <span className="text-sm font-medium text-slate-500">Operational Status</span>
            <div className="mt-3">
              <span
                className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-lg font-bold text-emerald-800"
                data-testid="shuttle-status"
              >
                {shuttle.status}
              </span>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Last recorded: {new Date(shuttle.updated_at).toLocaleString()}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-sm font-medium">Battery Level</span>
              <BatteryCharging className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900" data-testid="shuttle-battery">
              {shuttle.battery_percentage}%
            </p>
            <div
              className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-valuenow={battery}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Shuttle battery percentage"
            >
              <div className={`h-full rounded-full ${batteryColor}`} style={{ width: `${battery}%` }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
