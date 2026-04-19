// TypeScript interfaces corresponding to backend models

export type Role = 'USER' | 'SELLER';

export interface User {
  _id: string;
  name: string;
  email: string;
}

export interface SellerAccount extends User {
  businessName: string;
  taxId: string;
  category: string;
  address: string;
  phoneNumber: string;
}

export interface UserAccount extends User {
  fullName: string;
}

export interface Product {
  _id: string;
  name: string;
  description?: string;
  category?: string;
  features?: string[];
  uses?: string[];
  reviews?: Array<{
    userName?: string;
    rating?: number;
    comment: string;
  }>;
  baseCost?: number;
  minProfitPct?: number;
  minPrice: number;
  maxPrice: number;
  price?: number;
  stock: number;
  imageUrl?: string;
  sellerId?: string;
  avgRating?: number;
  reviewCount?: number;
}

export interface CartItem {
  _id?: string;
  product: Product;
  quantity: number;
  price: number;
  addedBy: User;
}

export interface Participant {
  user: User;
  approved: boolean;
  hasConfirmed?: boolean;
}

export interface CartSession {
  _id: string;
  sessionCode: string;
  mode?: 'GROUP' | 'PERSONAL';
  parent: User;
  participants: Participant[];
  items: CartItem[];
  locked: boolean;
}

export interface Order {
  _id?: string;
  userId: string;
  customerName?: string;
  cartId?: string;
  items: any[];
  totalAmount: number;
  timestamp: number;
  status: string;
}

export interface Message {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}
