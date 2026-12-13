import { Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { BuyOrderModal } from './components/BuyOrderModal';
import { MyOrdersView } from './components/MyOrdersView';
import { Navbar, type ActiveView } from './components/Navbar';
import { NotificationDrawer } from './components/NotificationDrawer';
import { OwnerDashboard } from './components/OwnerDashboard';
import { PetCard } from './components/PetCard';
import {
  fetchMe,
  fetchNotifications,
  fetchOrders,
  fetchProducts,
  logout as apiLogout,
  markAllNotificationsRead,
  markNotificationRead,
} from './lib/api';
import type {
  AppNotification,
  Order,
  Product,
  RealtimeEvent,
  User,
} from './types';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>('marketplace');

  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'price-asc' | 'price-desc'>('newest');

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [pendingBuyProduct, setPendingBuyProduct] = useState<Product | null>(null);
  const [buyingProduct, setBuyingProduct] = useState<Product | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

  const loadUserScopedData = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setOrders([]);
      setNotifications([]);
      return;
    }

    setOrdersLoading(true);
    try {
      const [ordersRes, notifRes] = await Promise.all([
        fetchOrders(),
        fetchNotifications(),
      ]);
      setOrders(ordersRes.orders);
      setNotifications(notifRes.notifications);
    } catch {
      // Session may have expired cleanly
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const [meRes, prodRes] = await Promise.all([fetchMe(), fetchProducts()]);
        if (cancelled) return;
        setUser(meRes.user);
        setProducts(prodRes.products);
        setProductsLoading(false);
        await loadUserScopedData(meRes.user);
      } catch {
        if (!cancelled) {
          setProductsLoading(false);
        }
      } finally {
        if (!cancelled) {
          setAuthChecked(true);
        }
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [loadUserScopedData]);

  // Connect WebSocket whenever user session changes (including unauthenticated for live products)
  useEffect(() => {
    if (!authChecked) return;

    let closedByCleanup = false;
    let reconnectTimer: number | null = null;

    function connect() {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as RealtimeEvent | { type: string };
          if (data.type === 'product:created' && 'product' in data) {
            setProducts((prev) => {
              if (prev.some((p) => p.id === data.product.id)) return prev;
              return [data.product, ...prev];
            });
          } else if (data.type === 'product:updated' && 'product' in data) {
            setProducts((prev) =>
              prev.map((p) => (p.id === data.product.id ? data.product : p))
            );
          } else if (data.type === 'product:deleted' && 'productId' in data) {
            setProducts((prev) => prev.filter((p) => p.id !== data.productId));
          } else if (data.type === 'order:created' && 'order' in data) {
            setOrders((prev) => {
              if (prev.some((o) => o.id === data.order.id)) return prev;
              return [data.order, ...prev];
            });
          } else if (data.type === 'order:updated' && 'order' in data) {
            setOrders((prev) =>
              prev.map((o) => (o.id === data.order.id ? data.order : o))
            );
          } else if (data.type === 'notification:new' && 'notification' in data) {
            setNotifications((prev) => {
              if (prev.some((n) => n.id === data.notification.id)) return prev;
              return [data.notification, ...prev];
            });
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (!closedByCleanup) {
          reconnectTimer = window.setTimeout(() => {
            connect();
            // Re-sync state on reconnect
            fetchProducts()
              .then((res) => setProducts(res.products))
              .catch(() => {});
            if (user) {
              loadUserScopedData(user);
            }
          }, 2500);
        }
      };
    }

    connect();

    return () => {
      closedByCleanup = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [authChecked, user, loadUserScopedData]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = products.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortOrder === 'price-asc') return a.price - b.price;
      if (sortOrder === 'price-desc') return b.price - a.price;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [products, searchQuery, sortOrder]);

  function handleNavigate(view: ActiveView) {
    if (view === 'owner' && user?.role !== 'owner') return;
    if (view === 'orders' && !user) {
      setAuthModalMode('login');
      return;
    }
    setActiveView(view);
  }

  async function handleAuthSuccess(loggedInUser: User) {
    setUser(loggedInUser);
    setAuthModalMode(null);
    await loadUserScopedData(loggedInUser);

    if (pendingBuyProduct) {
      setBuyingProduct(pendingBuyProduct);
      setPendingBuyProduct(null);
    } else if (loggedInUser.role === 'owner' && activeView === 'marketplace') {
      // Keep user in marketplace or let them click Owner Dashboard
    }
  }

  async function handleLogout() {
    await apiLogout().catch(() => {});
    setUser(null);
    setOrders([]);
    setNotifications([]);
    setNotificationsOpen(false);
    setActiveView('marketplace');
  }

  function handleBuyClick(product: Product) {
    if (!user) {
      setPendingBuyProduct(product);
      setAuthModalMode('login');
      return;
    }
    setBuyingProduct(product);
  }

  async function handleMarkNotificationRead(id: string) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    await markNotificationRead(id).catch(() => {});
  }

  async function handleMarkAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await markAllNotificationsRead().catch(() => {});
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F7] text-[#2C2528]">
      <Navbar
        user={user}
        activeView={activeView}
        onNavigate={handleNavigate}
        unreadCount={unreadCount}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onOpenAuth={(mode) => setAuthModalMode(mode)}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        {activeView === 'owner' && user?.role === 'owner' ? (
          <OwnerDashboard
            user={user}
            products={products}
            orders={orders}
            onProductSaved={(product, isEdit) => {
              setProducts((prev) => {
                if (isEdit) {
                  return prev.map((p) => (p.id === product.id ? product : p));
                }
                if (prev.some((p) => p.id === product.id)) return prev;
                return [product, ...prev];
              });
            }}
            onProductDeleted={(productId) => {
              setProducts((prev) => prev.filter((p) => p.id !== productId));
            }}
            onOrderUpdated={(updated) => {
              setOrders((prev) =>
                prev.map((o) => (o.id === updated.id ? updated : o))
              );
            }}
          />
        ) : activeView === 'orders' && user ? (
          <MyOrdersView
            orders={orders}
            loading={ordersLoading}
            onBrowseMarketplace={() => setActiveView('marketplace')}
          />
        ) : (
          <>
            {/* Storefront Hero */}
            <section className="border-b border-[#EAE3DC] bg-gradient-to-b from-[#FDF6F8] to-[#FAF9F7]">
              <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:py-14">
                <div className="lg:col-span-6 space-y-5">
                  <p className="text-sm font-medium text-[#B33D5E]">
                    Curated Adopt Me Pet Boutique
                  </p>
                  <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#2C2528] leading-[1.12] [text-wrap:balance]">
                    Adopt Me pets delivered smoothly in Bucks.
                  </h1>
                  <p className="max-w-xl text-base leading-relaxed text-[#6E6367]">
                    Browse verified Adopt Me companions priced in Adopt Me Bucks,
                    place an order for yourself or a friend, and get instant updates
                    the moment an owner claims your trade.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href="#catalog"
                      className="rounded-xl bg-[#D95D7E] px-6 py-3 text-sm font-semibold text-white hover:bg-[#C24668] transition-colors whitespace-nowrap"
                    >
                      Browse Available Pets
                    </a>
                    {!user && (
                      <button
                        type="button"
                        onClick={() => setAuthModalMode('register')}
                        className="rounded-xl border border-[#DDD5CE] bg-white px-5 py-3 text-sm font-semibold text-[#2C2528] hover:bg-[#F7F3EF] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Create Account
                      </button>
                    )}
                    {user?.role === 'owner' && (
                      <button
                        type="button"
                        onClick={() => setActiveView('owner')}
                        className="rounded-xl border border-[#DDD5CE] bg-white px-5 py-3 text-sm font-semibold text-[#2C2528] hover:bg-[#F7F3EF] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Open Owner Dashboard
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="overflow-hidden rounded-3xl border border-[#EAE3DC] bg-white shadow-sm">
                    <img
                      src="/src/assets/images/hero_petsgo_showcase_1797181091075.jpg"
                      alt="Pastel Adopt Me collectible pet showcase on a soft ivory pedestal"
                      referrerPolicy="no-referrer"
                      className="aspect-[16/9] w-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Marketplace Catalog */}
            <section id="catalog" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#2C2528]">
                    Available Pets
                  </h2>
                  <p className="mt-1 text-sm text-[#6E6367]">
                    {visibleProducts.length}{' '}
                    {visibleProducts.length === 1 ? 'pet' : 'pets'} ready for order
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="relative w-full sm:w-64">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7F83]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search pets..."
                      className="w-full rounded-xl border border-[#DDD5CE] bg-white py-2 pl-9 pr-3 text-sm text-[#2C2528] placeholder:text-[#A3989C] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20"
                    />
                  </div>

                  <select
                    aria-label="Sort pets"
                    value={sortOrder}
                    onChange={(e) =>
                      setSortOrder(
                        e.target.value as 'newest' | 'price-asc' | 'price-desc'
                      )
                    }
                    className="rounded-xl border border-[#DDD5CE] bg-white px-3.5 py-2 text-sm font-medium text-[#2C2528] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20 cursor-pointer"
                  >
                    <option value="newest">Newest listings</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                  </select>
                </div>
              </div>

              {productsLoading ? (
                <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-80 animate-pulse rounded-2xl border border-[#EAE3DC] bg-white"
                    />
                  ))}
                </div>
              ) : visibleProducts.length === 0 ? (
                <div className="mt-8 rounded-2xl border border-[#EAE3DC] bg-white p-12 text-center">
                  <p className="font-display text-lg font-semibold text-[#2C2528]">
                    No pets match your search
                  </p>
                  <p className="mt-1 text-sm text-[#6E6367]">
                    Try clearing your search filter or check back soon for new listings.
                  </p>
                </div>
              ) : (
                <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleProducts.map((product) => (
                    <PetCard
                      key={product.id}
                      product={product}
                      onBuy={handleBuyClick}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-[#EAE3DC] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-[#8A7F83] sm:flex-row sm:px-6">
          <p className="font-medium text-[#6E6367]">Petsgo · Adopt Me Pet Marketplace</p>
          <p>Live order tracking &amp; direct owner fulfillment</p>
        </div>
      </footer>

      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => {
            setAuthModalMode(null);
            setPendingBuyProduct(null);
          }}
          onSuccess={handleAuthSuccess}
        />
      )}

      {buyingProduct && (
        <BuyOrderModal
          product={buyingProduct}
          onClose={() => setBuyingProduct(null)}
          onOrderCreated={(newOrder) => {
            setOrders((prev) => {
              if (prev.some((o) => o.id === newOrder.id)) return prev;
              return [newOrder, ...prev];
            });
          }}
          onGoToOrders={() => setActiveView('orders')}
        />
      )}

      <NotificationDrawer
        open={notificationsOpen}
        notifications={notifications}
        unreadCount={unreadCount}
        onClose={() => setNotificationsOpen(false)}
        onMarkRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllRead}
        onSelectNotification={() => {
          setNotificationsOpen(false);
          if (user?.role === 'owner') {
            setActiveView('owner');
          } else if (user) {
            setActiveView('orders');
          }
        }}
      />
    </div>
  );
}
