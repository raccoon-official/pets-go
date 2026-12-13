import { CheckCircle2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { createOrder } from '../lib/api';
import {
  SELLER_USERNAMES,
  type Order,
  type Product,
  type SellerUsername,
} from '../types';

interface BuyOrderModalProps {
  product: Product;
  onClose: () => void;
  onOrderCreated: (order: Order) => void;
  onGoToOrders: () => void;
}

export function BuyOrderModal({
  product,
  onClose,
  onOrderCreated,
  onGoToOrders,
}: BuyOrderModalProps) {
  const [buyerAdoptMeUsername, setBuyerAdoptMeUsername] = useState('');
  const [sellerUsername, setSellerUsername] = useState<SellerUsername | ''>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!buyerAdoptMeUsername.trim()) {
      setError('Please enter your Adopt Me username.');
      return;
    }
    if (!sellerUsername) {
      setError('Please choose a seller username (Petsgomarkett or Adoptthepetsgo).');
      return;
    }

    setSubmitting(true);

    try {
      const { order } = await createOrder({
        productId: product.id,
        buyerAdoptMeUsername: buyerAdoptMeUsername.trim(),
        sellerUsername,
      });
      setConfirmedOrder(order);
      onOrderCreated(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2528]/35 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="buy-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#EAE3DC] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="buy-modal-title"
            className="font-display text-xl font-bold text-[#2C2528]"
          >
            {confirmedOrder ? 'Order Confirmed' : 'Complete Your Order'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order modal"
            className="rounded-lg p-1.5 text-[#8A7F83] hover:bg-[#F7F3EF] hover:text-[#2C2528] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="mt-5 space-y-5">
            <div className="flex items-center gap-3 rounded-xl bg-[#EEF8F3] border border-[#CBE9DA] p-4 text-[#1E6B50]">
              <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">
                  Order {confirmedOrder.id} placed
                </p>
                <p className="text-xs text-[#2E7D60]">
                  Both Petsgo owners have been notified and will claim your order soon.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-sm border-t border-b border-[#F0EAE4] py-4">
              <div className="flex justify-between gap-4">
                <span className="text-[#6E6367]">Pet</span>
                <span className="font-semibold text-[#2C2528]">
                  {confirmedOrder.petName}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6E6367]">Price</span>
                <span className="font-mono-tabular font-semibold text-[#B33D5E]">
                  {confirmedOrder.price.toLocaleString()} Adopt Me Bucks
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6E6367]">Your Adopt Me Username</span>
                <span className="font-medium text-[#2C2528]">
                  {confirmedOrder.buyerAdoptMeUsername}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6E6367]">Seller’s Username</span>
                <span className="font-semibold text-[#2C2528]">
                  {confirmedOrder.sellerUsername}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6E6367]">Status</span>
                <span className="font-semibold text-[#9C6516]">
                  {confirmedOrder.status}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToOrders();
                }}
                className="flex-1 rounded-xl bg-[#D95D7E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C24668] transition-colors cursor-pointer"
              >
                View My Orders
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#EAE3DC] px-4 py-2.5 text-sm font-semibold text-[#2C2528] hover:bg-[#F7F3EF] transition-colors cursor-pointer"
              >
                Keep Browsing
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="flex items-center gap-3.5 rounded-xl bg-[#FAF7F4] border border-[#EAE3DC] p-3">
              <img
                src={product.imageUrl}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="h-14 w-16 rounded-lg object-cover bg-[#F3EEE9] shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="font-display font-semibold text-[#2C2528] truncate">
                  {product.name}
                </p>
                <p className="font-mono-tabular text-sm font-semibold text-[#B33D5E]">
                  {product.price.toLocaleString()} Adopt Me Bucks
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="buyer-adoptme-username"
                className="block text-sm font-medium text-[#2C2528]"
              >
                Your Adopt Me Username
              </label>
              <input
                id="buyer-adoptme-username"
                type="text"
                required
                maxLength={60}
                value={buyerAdoptMeUsername}
                onChange={(e) => setBuyerAdoptMeUsername(e.target.value)}
                placeholder="Enter your Roblox / Adopt Me username"
                className="mt-1.5 w-full rounded-xl border border-[#DDD5CE] bg-white px-3.5 py-2.5 text-sm text-[#2C2528] placeholder:text-[#A3989C] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20"
              />
            </div>

            <div>
              <label
                htmlFor="seller-username-select"
                className="block text-sm font-medium text-[#2C2528]"
              >
                Choose the Seller’s Username
              </label>
              <select
                id="seller-username-select"
                required
                value={sellerUsername}
                onChange={(e) =>
                  setSellerUsername(e.target.value as SellerUsername | '')
                }
                className="mt-1.5 w-full rounded-xl border border-[#DDD5CE] bg-white px-3.5 py-2.5 text-sm text-[#2C2528] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20 cursor-pointer"
              >
                <option value="" disabled>
                  Select seller username...
                </option>
                {SELLER_USERNAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-[#8A7F83]">
                Choose either Petsgomarkett or Adoptthepetsgo for delivery.
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-[#F3C6CF] bg-[#FDF2F4] px-3.5 py-2.5 text-sm text-[#A62844]"
              >
                {error}
              </p>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#EAE3DC] px-4 py-2.5 text-sm font-semibold text-[#6E6367] hover:bg-[#F7F3EF] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 rounded-xl bg-[#D95D7E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C24668] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? 'Submitting order...' : 'Confirm Order'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
