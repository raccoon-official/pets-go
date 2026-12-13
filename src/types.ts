export type UserRole = 'owner' | 'buyer';

export type OrderStatus = 'Pending' | 'Claimed' | 'Completed' | 'Cancelled';

export const SELLER_USERNAMES = ['Petsgomarkett', 'Adoptthepetsgo'] as const;
export type SellerUsername = (typeof SELLER_USERNAMES)[number];

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  imageUrl: string;
  description: string;
  createdBy: string;
  createdByUsername?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  productId: string | null;
  petName: string;
  petImage: string;
  price: number;
  buyerId: string;
  buyerEmail: string;
  buyerAdoptMeUsername: string;
  sellerUsername: string;
  recipientUsername: string;
  status: OrderStatus;
  claimedById: string | null;
  claimedByUsername: string | null;
  claimedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  orderId: string | null;
  isRead: boolean;
  createdAt: string;
}

export type RealtimeEvent =
  | { type: 'product:created'; product: Product }
  | { type: 'product:updated'; product: Product }
  | { type: 'product:deleted'; productId: string }
  | { type: 'order:created'; order: Order }
  | { type: 'order:updated'; order: Order }
  | { type: 'notification:new'; notification: AppNotification };
