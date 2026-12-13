import {
  CheckCircle2,
  Clock,
  Edit3,
  PackageCheck,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { claimOrder, deleteProduct, updateOrderStatus } from '../lib/api';
import type { Order, OrderStatus, Product, User } from '../types';
import { ProductFormModal } from './ProductFormModal';

interface OwnerDashboardProps {
  user: User;
  products: Product[];
  orders: Order[];
  onProductSaved: (product: Product, isEdit: boolean) => void;
  onProductDeleted: (productId: string) => void;
  onOrderUpdated: (order: Order) => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Claimed',
  'Completed',
  'Cancelled',
];

function OrderStatusText({ status }: { status: OrderStatus }) {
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

export function OwnerDashboard({
  user,
  products,
  orders,
  onProductSaved,
  onProductDeleted,
  onOrderUpdated,
}: OwnerDashboardProps) {
  const [tab, setTab] = useState<'orders' | 'products'>('orders');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [orderQuery, setOrderQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'All' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.id.toLowerCase().includes(q) ||
        order.petName.toLowerCase().includes(q) ||
        order.buyerEmail.toLowerCase().includes(q) ||
        order.buyerAdoptMeUsername.toLowerCase().includes(q) ||
        (order.sellerUsername || order.recipientUsername)
          .toLowerCase()
          .includes(q)
      );
    });
  }, [orders, statusFilter, orderQuery]);

  const counts = useMemo(() => {
    return {
      pending: orders.filter((o) => o.status === 'Pending').length,
      claimed: orders.filter((o) => o.status === 'Claimed').length,
      completed: orders.filter((o) => o.status === 'Completed').length,
    };
  }, [orders]);

  async function handleClaimOrder(orderId: string) {
    setFeedbackError(null);
    setBusyOrderId(orderId);
    try {
      const { order } = await claimOrder(orderId);
      onOrderUpdated(order);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Unable to claim order.'
      );
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    setFeedbackError(null);
    setBusyOrderId(orderId);
    try {
      const { order } = await updateOrderStatus(orderId, nextStatus);
      onOrderUpdated(order);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Unable to update order status.'
      );
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleDeleteProduct(productId: string) {
    setFeedbackError(null);
    setBusyProductId(productId);
    try {
      await deleteProduct(productId);
      onProductDeleted(productId);
      setConfirmDeleteId(null);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Unable to delete product.'
      );
    } finally {
      setBusyProductId(null);
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-5 border-b border-[#EAE3DC] pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#8A7F83]">
            Owner Studio · Signed in as {user.username}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#2C2528]">
            Marketplace &amp; Order Management
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center rounded-xl bg-[#D95D7E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#C24668] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D95D7E] focus-visible:ring-offset-2"
        >
          <span>+ Create a New Product</span>
        </button>
      </div>

      {/* Compact numeric summary strip */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#EAE3DC] bg-white p-4">
          <p className="text-xs text-[#6E6367]">Active Listings</p>
          <p className="mt-1 font-mono-tabular text-2xl font-semibold text-[#2C2528]">
            {products.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EAE3DC] bg-white p-4">
          <p className="text-xs text-[#6E6367]">Pending Orders</p>
          <p className="mt-1 font-mono-tabular text-2xl font-semibold text-[#9C6516]">
            {counts.pending}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EAE3DC] bg-white p-4">
          <p className="text-xs text-[#6E6367]">Claimed Orders</p>
          <p className="mt-1 font-mono-tabular text-2xl font-semibold text-[#5E4BC4]">
            {counts.claimed}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EAE3DC] bg-white p-4">
          <p className="text-xs text-[#6E6367]">Completed Orders</p>
          <p className="mt-1 font-mono-tabular text-2xl font-semibold text-[#1E6B50]">
            {counts.completed}
          </p>
        </div>
      </div>

      {feedbackError && (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-[#F3C6CF] bg-[#FDF2F4] px-4 py-3 text-sm text-[#A62844]"
        >
          {feedbackError}
        </p>
      )}

      {/* Sub-navigation tabs */}
      <div className="mt-8 flex items-center justify-between gap-4 border-b border-[#EAE3DC]">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`pb-3 text-sm font-semibold transition-colors border-b-2 cursor-pointer whitespace-nowrap ${
              tab === 'orders'
                ? 'border-[#D95D7E] text-[#2C2528]'
                : 'border-transparent text-[#6E6367] hover:text-[#2C2528]'
            }`}
          >
            Orders ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`pb-3 text-sm font-semibold transition-colors border-b-2 cursor-pointer whitespace-nowrap ${
              tab === 'products'
                ? 'border-[#D95D7E] text-[#2C2528]'
                : 'border-transparent text-[#6E6367] hover:text-[#2C2528]'
            }`}
          >
            Products ({products.length})
          </button>
        </div>
      </div>

      {tab === 'orders' ? (
        <div className="mt-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#F2ECE6] p-1 w-fit">
              {(['All', ...ORDER_STATUSES] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === s
                      ? 'bg-white text-[#2C2528] shadow-xs'
                      : 'text-[#6E6367] hover:text-[#2C2528]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7F83]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={orderQuery}
                onChange={(e) => setOrderQuery(e.target.value)}
                placeholder="Search ID, email, pet, username..."
                className="w-full rounded-xl border border-[#DDD5CE] bg-white py-2 pl-9 pr-3 text-sm text-[#2C2528] placeholder:text-[#A3989C] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20"
              />
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-[#EAE3DC] bg-white p-10 text-center">
              <p className="font-display text-lg font-semibold text-[#2C2528]">
                No orders found
              </p>
              <p className="mt-1 text-sm text-[#6E6367]">
                {orders.length === 0
                  ? 'New customer purchases will appear here in real time.'
                  : 'Try another search query or status filter.'}
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {filteredOrders.map((order) => {
                const isBusy = busyOrderId === order.id;
                return (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-[#EAE3DC] bg-white p-5"
                  >
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex items-start gap-4 min-w-0">
                        <img
                          src={order.petImage}
                          alt={order.petName}
                          referrerPolicy="no-referrer"
                          className="h-20 w-24 rounded-xl object-cover bg-[#F6F1EC] shrink-0"
                        />
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8A7F83]">
                            <span className="font-mono-tabular font-semibold text-[#2C2528]">
                              {order.id}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {new Date(order.createdAt).toLocaleString()}
                            </span>
                            <span aria-hidden="true">·</span>
                            <OrderStatusText status={order.status} />
                          </div>

                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <h3 className="font-display text-lg font-semibold text-[#2C2528]">
                              {order.petName}
                            </h3>
                            <span className="font-mono-tabular text-sm font-semibold text-[#B33D5E]">
                              {order.price.toLocaleString()} Adopt Me Bucks
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-x-6 gap-y-1 text-xs text-[#6E6367] sm:grid-cols-2">
                            <p className="truncate">
                              Buyer email:{' '}
                              <span className="font-medium text-[#2C2528]">
                                {order.buyerEmail}
                              </span>
                            </p>
                            <p className="truncate">
                              Buyer Adopt Me:{' '}
                              <span className="font-medium text-[#2C2528]">
                                {order.buyerAdoptMeUsername}
                              </span>
                            </p>
                            <p className="truncate">
                              Seller username:{' '}
                              <span className="font-semibold text-[#2C2528]">
                                {order.sellerUsername || order.recipientUsername}
                              </span>
                            </p>
                            <p className="truncate">
                              Claimed by:{' '}
                              <span className="font-semibold text-[#5E4BC4]">
                                {order.claimedByUsername || 'Unclaimed'}
                              </span>
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 border-t border-[#F3EEE9] pt-4 lg:border-t-0 lg:pt-0 shrink-0">
                        {order.status === 'Pending' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleClaimOrder(order.id)}
                            className="rounded-xl bg-[#D95D7E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C24668] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {isBusy ? 'Claiming...' : 'Claim Order'}
                          </button>
                        )}

                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={`status-${order.id}`}
                            className="text-xs font-medium text-[#6E6367]"
                          >
                            Status
                          </label>
                          <select
                            id={`status-${order.id}`}
                            disabled={isBusy}
                            value={order.status}
                            onChange={(e) =>
                              handleStatusChange(
                                order.id,
                                e.target.value as OrderStatus
                              )
                            }
                            className="rounded-xl border border-[#DDD5CE] bg-[#FAF9F7] px-3 py-2 text-xs font-semibold text-[#2C2528] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20 cursor-pointer"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-6">
          {products.length === 0 ? (
            <div className="rounded-2xl border border-[#EAE3DC] bg-white p-10 text-center">
              <p className="font-display text-lg font-semibold text-[#2C2528]">
                No pets listed yet
              </p>
              <p className="mt-1 text-sm text-[#6E6367]">
                Click &ldquo;+ Create a New Product&rdquo; to publish your first pet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => {
                const isConfirmingDelete = confirmDeleteId === product.id;
                const isBusy = busyProductId === product.id;

                return (
                  <div
                    key={product.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-[#EAE3DC] bg-white"
                  >
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="aspect-[4/3] w-full object-cover bg-[#F6F1EC]"
                    />
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="font-display text-base font-semibold text-[#2C2528] truncate">
                            {product.name}
                          </h3>
                          <span className="font-mono-tabular shrink-0 text-sm font-semibold text-[#B33D5E]">
                            {product.price.toLocaleString()} Bucks
                          </span>
                        </div>
                        {product.description && (
                          <p className="mt-1.5 text-xs text-[#6E6367] line-clamp-2">
                            {product.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#F3EEE9] flex items-center justify-between gap-2">
                        {isConfirmingDelete ? (
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[#A62844]">
                              Delete listing?
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteProduct(product.id)}
                                className="rounded-lg bg-[#A62844] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#8A1F37] cursor-pointer"
                              >
                                {isBusy ? 'Deleting...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-[#EAE3DC] px-2.5 py-1.5 text-xs font-medium text-[#6E6367] hover:bg-[#F7F3EF] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <span className="text-xs text-[#8A7F83]">
                              By {product.createdByUsername || 'Owner'}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingProduct(product)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#EAE3DC] px-3 py-1.5 text-xs font-semibold text-[#2C2528] hover:bg-[#F7F3EF] transition-colors cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(product.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#F3C6CF] px-3 py-1.5 text-xs font-semibold text-[#A62844] hover:bg-[#FDF2F4] transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {(showCreateModal || editingProduct) && (
        <ProductFormModal
          existingProduct={editingProduct}
          onClose={() => {
            setShowCreateModal(false);
            setEditingProduct(null);
          }}
          onSaved={onProductSaved}
        />
      )}
    </section>
  );
}
