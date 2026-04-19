import axios from 'axios';
import type { Product, CartSession } from '../types';

const baseURL = (import.meta as any).env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({ baseURL });

let authToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

// attach JWT token automatically
api.interceptors.request.use((config) => {
  const token = authToken;
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth endpoints
export const AuthAPI = {
  register: (data: any) => api.post('/auth/register', data),
  login: (data: any) => api.post('/auth/login', data),
};

// Product endpoints
export const ProductAPI = {
  getAll: () => api.get<Product[]>('/products'),
  create: (p: Partial<Product>) => api.post<Product>('/products', p),
  update: (id: string, p: Partial<Product>) => api.put<Product>(`/products/${id}`, p),
  delete: (id: string) => api.delete(`/products/${id}`),
};

// Cart session endpoints
export const SessionAPI = {
  create: (payload?: { mode?: 'GROUP' | 'PERSONAL' }) => api.post<CartSession>('/sessions', payload || {}),
  getMyPersonal: () => api.get<CartSession>('/sessions/me/personal'),
  join: (sessionCode: string) => api.post('/sessions/join', { sessionCode, code: sessionCode }),
  approve: (sessionId: string, userId: string) => api.post(`/sessions/${sessionId}/approve/${userId}`),
  reject: (sessionId: string, userId: string) => api.post(`/sessions/${sessionId}/reject/${userId}`),
  leave: (sessionId: string) => api.post(`/sessions/${sessionId}/leave`),
  addItem: (sessionId: string, item: { productId: string; quantity: number; price: number }) =>
    api.post(`/sessions/${sessionId}/item`, item),
  removeItem: (sessionId: string, itemId: string) => api.delete(`/sessions/${sessionId}/item/${itemId}`),
  toggleConfirm: (sessionId: string) => api.post<CartSession>(`/sessions/${sessionId}/confirm-toggle`),
  get: (sessionId: string) => api.get<CartSession>(`/sessions/${sessionId}`),
  checkout: (sessionId: string) => api.post(`/sessions/${sessionId}/checkout`),
};

// Orders endpoints
export const OrderAPI = {
  create: (order: any) => api.post('/orders', order),
  getByUser: (userId: string) => api.get(`/orders/user/${userId}`),
  getAll: () => api.get('/orders'),
};

export const AIAgentAPI = {
  negotiate: (payload: { productName: string; category?: string; listedPrice: number; strength: number }) =>
    api.post('/ai/negotiate', payload),
};

export const PaymentAPI = {
  createOrder: (payload: { amount: number }) => api.post('/payments/create-order', payload),
  verifyPayment: (payload: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => 
    api.post('/payments/verify', payload),
};

// Combined API helper with polling utilities for legacy App integration
export const API = {
  ...AuthAPI,
  ...ProductAPI,
  ...SessionAPI,
  ...OrderAPI,
  ...AIAgentAPI,
  ...PaymentAPI,

  addProduct: (p: Partial<Product>) => ProductAPI.create(p),
  updateProduct: (p: Partial<Product> & { _id: string }) => ProductAPI.update(p._id, p),
  deleteProduct: (id: string) => ProductAPI.delete(id),

  onProductsUpdate: (cb: (prods: Product[]) => void) => {
    let cancelled = false;
    const fetch = async () => {
      try {
        const res = await ProductAPI.getAll();
        if (!cancelled) cb(res.data);
      } catch (e) {}
    };
    fetch();
    const handle = setInterval(fetch, 3000);
    return () => { cancelled = true; clearInterval(handle); };
  },
  onOrdersUpdate: (cb: (orders: any[]) => void) => {
    let cancelled = false;
    const fetch = async () => {
      try {
        const res = await OrderAPI.getAll();
        if (!cancelled) cb(res.data);
      } catch (e) {}
    };
    fetch();
    const handle = setInterval(fetch, 5000);
    return () => { cancelled = true; clearInterval(handle); };
  },
  onCartUpdate: (cartId: string | null, cb: (cart: CartSession) => void) => {
    if (!cartId) return () => {};
    let cancelled = false;
    const fetch = async () => {
      try {
        const res = await SessionAPI.get(cartId);
        if (!cancelled) cb(res.data);
      } catch (e) {}
    };
    fetch();
    const handle = setInterval(fetch, 3000);
    return () => { cancelled = true; clearInterval(handle); };
  },

  createCart: async (payload?: { mode?: 'GROUP' | 'PERSONAL' }) => {
    const res = await SessionAPI.create(payload);
    return res.data;
  },
  getMyPersonalCart: async () => {
    const res = await SessionAPI.getMyPersonal();
    return res.data;
  },
  joinCart: async (sessionCode: string, _participant?: any) => {
    const res = await SessionAPI.join(sessionCode);
    return res.data;
  },
  leaveCart: async (sessionId: string) => {
    const res = await SessionAPI.leave(sessionId);
    return res.data;
  },
  addCartItem: async (sessionId: string, item: { productId: string; quantity: number; price: number }) => {
    const res = await SessionAPI.addItem(sessionId, item);
    return res.data;
  },
  removeCartItem: async (sessionId: string, itemId: string) => {
    const res = await SessionAPI.removeItem(sessionId, itemId);
    return res.data;
  },
  toggleCartConfirmation: async (sessionId: string) => {
    const res = await SessionAPI.toggleConfirm(sessionId);
    return res.data;
  },
  updateCart: async (cart: any) => {
    const id = cart._id || cart.id;
    const res = await api.put(`/sessions/${id}`, cart);
    return res.data;
  },
  processOrder: async (order: any) => {
    const res = await OrderAPI.create(order);
    return res.data;
  },
};

export default api;
