import { useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import type { ProductItem } from '../types.ts';
import { ProductVisual } from './ProductVisual.tsx';

export interface BagLineItem {
  product: ProductItem;
  quantity: number;
}

interface BagDrawerProps {
  items: BagLineItem[];
  onClose: () => void;
  onUpdateQty: (productId: number, delta: number) => void;
  onRemove: (productId: number) => void;
  onCheckout: () => Promise<void>;
}

export function BagDrawer({
  items,
  onClose,
  onUpdateQty,
  onRemove,
  onCheckout,
}: BagDrawerProps) {
  const [checkedOutOrder, setCheckedOutOrder] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const subtotalCents = items.reduce(
    (sum, item) => sum + item.product.priceCents * item.quantity,
    0,
  );

  const handlePlaceOrder = async () => {
    setProcessing(true);
    try {
      await onCheckout();
      const orderNum = Math.floor(1000 + Math.random() * 8999);
      setCheckedOutOrder(`Order #FR-${orderNum} Confirmed — Signals Recorded`);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E3E5E1] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E3E5E1] px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-[#14171A]">
            Shopping Bag ({items.reduce((s, i) => s + i.quantity, 0)})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-[#E3E5E1] text-[#14171A] hover:bg-[#F1F2F0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {checkedOutOrder ? (
            <div className="rounded-lg border border-[#1E4D3B]/30 bg-[#1E4D3B]/5 p-6 space-y-2">
              <p className="text-sm font-semibold text-[#1E4D3B]">{checkedOutOrder}</p>
              <p className="text-xs leading-relaxed text-[#42484E]">
                Your purchase interactions have been logged for the selected sellers, updating collaborative filtering affinity and seller exposure metrics.
              </p>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-sm font-medium text-[#14171A]">Your bag is empty</p>
              <p className="text-xs text-[#5A626A]">
                Add recommended items from Popular, Small, or New sellers to test purchase feedback.
              </p>
            </div>
          ) : (
            items.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="flex gap-4 border-b border-[#E3E5E1] pb-4 last:border-b-0"
              >
                <ProductVisual
                  imageUrl={product.imageUrl}
                  visualStyle={product.visualStyle}
                  title={product.title}
                  category={product.category}
                  className="h-20 w-24 shrink-0 rounded-md"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[11px] text-[#5A626A] truncate">
                    {product.seller.storeName}
                  </div>
                  <h3 className="text-sm font-medium text-[#14171A] truncate">
                    {product.title}
                  </h3>
                  <div className="flex items-center justify-between pt-2">
                    <div className="inline-flex items-center rounded-md border border-[#E3E5E1]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, -1)}
                        aria-label="Decrease quantity"
                        className="px-2 py-1 text-[#5A626A] hover:text-[#14171A]"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="px-2.5 font-mono text-xs text-[#14171A]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, 1)}
                        aria-label="Increase quantity"
                        className="px-2 py-1 text-[#5A626A] hover:text-[#14171A]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-medium text-[#14171A]">
                        ${((product.priceCents * quantity) / 100).toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemove(product.id)}
                        aria-label="Remove item"
                        className="text-[#9CA3AF] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && !checkedOutOrder && (
          <div className="border-t border-[#E3E5E1] bg-[#F9F9F8] p-6 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5A626A]">Subtotal</span>
              <span className="font-mono text-base font-semibold text-[#14171A]">
                ${(subtotalCents / 100).toFixed(2)}
              </span>
            </div>
            <button
              type="button"
              onClick={handlePlaceOrder}
              disabled={processing}
              className="w-full rounded-md bg-[#1E4D3B] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#173D2E] disabled:opacity-50"
            >
              {processing ? 'Completing Order...' : 'Complete Order'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
