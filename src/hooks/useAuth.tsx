import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AuthAPI, setAuthToken } from '../services/api';
import type { User, Role, SellerAccount, UserAccount } from '../types';

interface AuthContextType {
  user: User | null;
  role: Role | null;
  token: string | null;
  login: (email: string, password: string, role: Role) => Promise<void>;
  register: (data: any, role: Role) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      // we could decode token to set user info; for simplicity we keep stored user in memory
    }
    setAuthToken(token);
  }, [token]);

  const login = async (email: string, password: string, r: Role) => {
    const res = await AuthAPI.login({ email, password, role: r });
    const data = res.data;
    setToken(data.token);
    setUser({ _id: data._id, name: data.name, email: data.email });
    setRole(r);
    return data;
  };

  const register = async (payload: any, r: Role) => {
    const res = await AuthAPI.register({ ...payload, role: r });
    const data = res.data;
    setToken(data.token);
    setUser({ _id: data._id, name: data.name, email: data.email });
    setRole(r);
    return data;
  };

  const logout = () => {
    setUser(null);
    setRole(null);
    setToken(null);
  };

  return (
    <AuthContext.Provider value={{ user, role, token, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
