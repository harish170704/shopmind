import React, { createContext, useContext, useState, ReactNode } from 'react';
import { SessionAPI } from '../services/api';
import type { CartSession, CartItem } from '../types';

interface SessionContextType {
  session: CartSession | null;
  sessionId: string | null;
  loading: boolean;
  createSession: () => Promise<void>;
  joinSession: (code: string) => Promise<void>;
  approveUser: (userId: string) => Promise<void>;
  addItem: (item: { productId: string; quantity: number; price: number }) => Promise<void>;
  checkout: () => Promise<void>;
  loadSession: (id: string) => Promise<void>;
  updateSession: (session: CartSession) => void;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export const SessionProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<CartSession | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = async (id: string) => {
    setLoading(true);
    try {
      const res = await SessionAPI.get(id);
      setSession(res.data);
      setSessionId(id);
    } finally {
      setLoading(false);
    }
  };

  const createSession = async () => {
    setLoading(true);
    try {
      const res = await SessionAPI.create();
      setSession(res.data);
      setSessionId(res.data._id);
      return res.data;
    } finally {
      setLoading(false);
    }
  };

  const joinSession = async (code: string) => {
    setLoading(true);
    try {
      const res = await SessionAPI.join(code);
      // after join we get session data back
      setSession(res.data);
      setSessionId(res.data._id);
      return res.data;
    } finally {
      setLoading(false);
    }
  };

  const approveUser = async (userId: string) => {
    if (!sessionId) return;
    setLoading(true);
    try {
      const res = await SessionAPI.approve(sessionId, userId);
      setSession(res.data);
    } finally {
      setLoading(false);
    }
  };

  const addItem = async (item: { productId: string; quantity: number; price: number }) => {
    if (!sessionId) return;
    setLoading(true);
    try {
      const res = await SessionAPI.addItem(sessionId, item);
      setSession(res.data);
    } finally {
      setLoading(false);
    }
  };

  const checkout = async () => {
    if (!sessionId) return;
    setLoading(true);
    try {
      await SessionAPI.checkout(sessionId);
      setSession(prev => prev ? { ...prev, locked: true } : prev);
    } finally {
      setLoading(false);
    }
  };

  const loadSession = async (id: string) => {
    await reload(id);
  };

  const updateSession = (sess: CartSession) => {
    setSession(sess);
  };

  return (
    <SessionContext.Provider value={{ session, sessionId, loading, createSession, joinSession, approveUser, addItem, checkout, loadSession, updateSession }}>
      {children}
    </SessionContext.Provider>
  );
};

export const useSession = (): SessionContextType => {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
};
