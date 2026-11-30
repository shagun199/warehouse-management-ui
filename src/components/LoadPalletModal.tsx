import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, PackagePlus, X } from 'lucide-react';
import { ApiError, api } from '../api/client';
import type { Pallet, WarehouseLocation } from '../types/warehouse';

interface LoadPalletModalProps {
  isOpen: boolean;
  freeLocations: WarehouseLocation[];
  initialLocationCode?: string;
  onClose: () => void;
  onSuccess: (message: string, pallet: Pallet) => void;
}

export default function LoadPalletModal({
  isOpen,
  freeLocations,
  initialLocationCode,
  onClose,
  onSuccess,
}: LoadPalletModalProps) {
  const [palletNumber, setPalletNumber] = useState('');
  const [barcode, setBarcode] = useState('');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [destinationLocation, setDestinationLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setError(null);
      setPalletNumber('');
      setBarcode('');
      setItemName('');
      setQuantity('1');
      const validInitial = freeLocations.some((loc) => loc.code === initialLocationCode)
        ? initialLocationCode!
        : freeLocations[0]?.code ?? '';
      setDestinationLocation(validInitial);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialLocationCode, freeLocations]);

  useEffect(() => {
    if (!isOpen) return;
    setDestinationLocation((current) => {
      if (current && freeLocations.some((loc) => loc.code === current)) {
        return current;
      }
      return freeLocations[0]?.code ?? '';
    });
  }, [isOpen, freeLocations]);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const qty = Number(quantity);
    if (!palletNumber.trim() || !barcode.trim() || !itemName.trim()) {
      setError('Pallet number, barcode, and item/product name are required.');
      return;
    }
    if (!Number.isInteger(qty) || qty < 1) {
      setError('Quantity must be a whole number of at least 1.');
      return;
    }
    if (!destinationLocation) {
      setError('No free storage location is available.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.loadPallet({
        pallet_number: palletNumber.trim(),
        barcode: barcode.trim(),
        item_name: itemName.trim(),
        quantity: qty,
        destination_location: destinationLocation,
      });
      onSuccess(result.message, result.pallet);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to load pallet. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="load-dialog-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <PackagePlus className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="load-dialog-title" className="text-lg font-semibold text-slate-900">
                Load Pallet via A1
              </h2>
              <p className="text-xs text-slate-500">
                Palletize at transfer point A1 and shuttle to a free storage slot
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close Load dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          >
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="load-pallet-number" className="block text-sm font-medium text-slate-700 mb-1">
                Pallet Number
              </label>
              <input
                id="load-pallet-number"
                name="pallet_number"
                type="text"
                value={palletNumber}
                onChange={(e) => setPalletNumber(e.target.value)}
                placeholder="e.g. PLT-2001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div>
              <label htmlFor="load-barcode" className="block text-sm font-medium text-slate-700 mb-1">
                Barcode
              </label>
              <input
                id="load-barcode"
                name="barcode"
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="e.g. BC-90001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
          </div>

          <div>
            <label htmlFor="load-item-name" className="block text-sm font-medium text-slate-700 mb-1">
              Item / Product Name
            </label>
            <input
              id="load-item-name"
              name="item_name"
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g. Industrial Stepper Motors"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="load-quantity" className="block text-sm font-medium text-slate-700 mb-1">
                Quantity
              </label>
              <input
                id="load-quantity"
                name="quantity"
                type="number"
                min={1}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div>
              <label htmlFor="load-destination" className="block text-sm font-medium text-slate-700 mb-1">
                Destination Storage Location
              </label>
              <select
                id="load-destination"
                name="destination_location"
                value={destinationLocation}
                onChange={(e) => setDestinationLocation(e.target.value)}
                disabled={freeLocations.length === 0}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-100"
              >
                {freeLocations.length === 0 ? (
                  <option value="">Warehouse full (no free slots)</option>
                ) : (
                  freeLocations.map((loc) => (
                    <option key={loc.code} value={loc.code}>
                      {loc.code} (Free)
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || freeLocations.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Transferring...' : 'Confirm Load'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
