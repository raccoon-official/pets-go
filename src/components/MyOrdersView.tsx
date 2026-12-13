import { CheckCircle2, Clock, PackageCheck, Search, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Order, OrderStatus } from '../types';

interface MyOrdersViewProps {
  orders: Order[];
  loading: boolean;
  onBrowseMarketplace: () => void;
}

const STATUS_FILTERS: Array<'All' | OrderStatus> = [
  'All',
  'Pending',
  'Claimed',
  'Completed',
  'Cancelled',
];

function StatusLabel({ status }: { status: OrderStatus }) {
  switch (status) {
    case 'Pending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9C6516]">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          Pending
        </span>
      );
    case 'Claimed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E4BC4]">
          <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Claimed
        </span>
      );
    case 'Completed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E6B50]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Completed
        </span>
      );
    case 'Cancelled':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A62844]">
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Cancelled
        </span>
      );
  }
}

export function MyOrdersView({
  orders,
  loading,
  onBrowseMarketplace,
}: MyOrdersViewProps) {
  const [filter, setFilter] = useState<'All' | OrderStatus>('All');
  const [query, setQuery] = useState('');

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter !== 'All' && order.status !== filter) return false;
      if (!q) return true;
      return (
        order.id.toLowerCase().includes(q) ||
        order.petName.toLowerCase().includes(q) ||
        (order.sellerUsername || order.recipientUsername)
          .toLowerCase()
          .includes(q) ||
        order.buyerAdoptMeUsername.toLowerCase().includes(q)
      );
    });
  }, [orders, filter, query]);

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#2C2528]">
            My Orders
          </h1>
          <p className="mt-1 text-sm text-[#6E6367]">
            Track your Adopt Me pet purchases and see when an owner claims your delivery.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7F83]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order ID or pet..."
            className="w-full rounded-xl border border-[#DDD5CE] bg-white py-2 pl-9 pr-3 text-sm text-[#2C2528] placeholder:text-[#A3989C] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20"
          />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-1.5 rounded-xl bg-[#F2ECE6] p-1 w-fit">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === s
                ? 'bg-white text-[#2C2528] shadow-xs'
                : 'text-[#6E6367] hover:text-[#2C2528]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-8 space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-[#EAE3DC] bg-white"
            />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[#EAE3DC] bg-white p-10 text-center">
          <p className="font-display text-lg font-semibold text-[#2C2528]">
            {orders.length === 0 ? 'No orders placed yet' : 'No matching orders'}
          </p>
          <p className="mt-1 text-sm text-[#6E6367]">
            {orders.length === 0
              ? 'Explore available pets in the marketplace to place your first order.'
              : 'Try adjusting your search query or status filter.'}
          </p>
          {orders.length === 0 && (
            <button
              type="button"
              onClick={onBrowseMarketplace}
              className="mt-5 rounded-xl bg-[#D95D7E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#C24668] transition-colors cursor-pointer"
            >
              Browse Marketplace
            </button>
          )}
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              className="flex flex-col gap-4 rounded-2xl border border-[#EAE3DC] bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-4 min-w-0">
                <img
                  src={order.petImage}
                  alt={order.petName}
                  referrerPolicy="no-referrer"
                  className="h-16 w-20 rounded-xl object-cover bg-[#F6F1EC] shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#8A7F83]">
                    <span className="font-mono-tabular font-semibold text-[#2C2528]">
                      {order.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {new Date(order.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <h3 className="mt-0.5 font-display text-base font-semibold text-[#2C2528] truncate">
                    {order.petName}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6367]">
                    <span>
                      Buyer: <strong className="font-medium text-[#2C2528]">{order.buyerAdoptMeUsername}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Seller:{' '}
                      <strong className="font-medium text-[#2C2528]">
                        {order.sellerUsername || order.recipientUsername}
                      </strong>
                    </span>
                    {order.claimedByUsername && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          Claimed by{' '}
                          <strong className="font-semibold text-[#5E4BC4]">
                            {order.claimedByUsername}
                          </strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-6 border-t border-[#F3EEE9] pt-3 sm:border-t-0 sm:pt-0 sm:flex-col sm:items-end sm:gap-1.5 shrink-0">
                <span className="font-mono-tabular text-sm font-semibold text-[#B33D5E]">
                  {order.price.toLocaleString()} Bucks
                </span>
                <StatusLabel status={order.status} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
