import type {
  AppNotification,
  Order,
  OrderStatus,
  Product,
  SellerUsername,
  User,
} from '../types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'Petsgo');
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    cache: 'no-store',
    credentials: 'include',
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchMe(): Promise<{ user: User | null }> {
  return request('/api/auth/me');
}

export async function login(
  identifier: string,
  password: string
): Promise<{ user: User }> {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
}

export async function register(
  email: string,
  password: string
): Promise<{ user: User }> {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function logout(): Promise<{ ok: boolean }> {
  return request('/api/auth/logout', { method: 'POST' });
}

export async function fetchProducts(): Promise<{ products: Product[] }> {
  return request('/api/products');
}

export async function uploadPetImage(file: File): Promise<{ url: string }> {
  const formData = new FormData();
  formData.append('image', file);
  return request('/api/uploads', {
    method: 'POST',
    body: formData,
  });
}

export async function createProduct(input: {
  name: string;
  price: number;
  imageUrl: string;
  description: string;
}): Promise<{ product: Product }> {
  return request('/api/products', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateProduct(
  id: string,
  input: {
    name: string;
    price: number;
    imageUrl: string;
    description: string;
  }
): Promise<{ product: Product }> {
  return request(`/api/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function deleteProduct(id: string): Promise<{ ok: boolean }> {
  return request(`/api/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchOrders(): Promise<{ orders: Order[] }> {
  return request('/api/orders');
}

export async function createOrder(input: {
  productId: string;
  buyerAdoptMeUsername: string;
  sellerUsername: SellerUsername;
}): Promise<{ order: Order }> {
  return request('/api/orders', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function claimOrder(id: string): Promise<{ order: Order }> {
  return request(`/api/orders/${encodeURIComponent(id)}/claim`, {
    method: 'POST',
  });
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus
): Promise<{ order: Order }> {
  return request(`/api/orders/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function fetchNotifications(): Promise<{
  notifications: AppNotification[];
  unreadCount: number;
}> {
  return request('/api/notifications');
}

export async function markNotificationRead(id: string): Promise<{ ok: boolean }> {
  return request(`/api/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
  });
}

export async function markAllNotificationsRead(): Promise<{ ok: boolean }> {
  return request('/api/notifications/read-all', {
    method: 'POST',
  });
}
