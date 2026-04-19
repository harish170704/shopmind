import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Role } from '../types';

interface Props {
  onAuthSuccess?: (role: Role, profile: any) => void;
}

const AuthPage: React.FC<Props> = ({ onAuthSuccess }) => {
  const { login, register } = useAuth();
  const [view, setView] = useState<'LOGIN' | 'SIGNUP'>('LOGIN');
  const [role, setRole] = useState<Role>('USER');
  const [error, setError] = useState('');

  // Form States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Seller Detailed Info
  const [businessName, setBusinessName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [category, setCategory] = useState('Electronics');
  const [address, setAddress] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  // User Info
  const [fullName, setFullName] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (view === 'LOGIN') {
        const data = await login(email, password, role);
        onAuthSuccess?.(role, data);
      } else {
        const payload: any = { email, password }; 
        if (role === 'SELLER') {
          payload.name = businessName;
          payload.businessName = businessName;
          payload.taxId = taxId;
          payload.category = category;
          payload.address = address;
          payload.phoneNumber = phoneNumber;
        } else {
          payload.name = fullName;
        }
        const data = await register(payload, role);
        onAuthSuccess?.(role, data);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Authentication failed');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-5xl w-full grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
        {/* Left Side: Branding */}
        <div className="hidden md:flex flex-col space-y-8 pr-12">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white font-bold text-2xl shadow-xl shadow-indigo-200">SM</div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">ShopMind AI</h1>
          </div>
          <h2 className="text-5xl font-bold leading-tight text-slate-800">
            Intelligent <span className="text-indigo-600">Marketplace</span> Infrastructure.
          </h2>
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0 mt-1">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
              <p className="text-slate-600"><span className="font-bold text-slate-800">Profit Guard:</span> Sellers set boundaries; AI respects them.</p>
            </div>
            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0 mt-1">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
              </div>
              <p className="text-slate-600"><span className="font-bold text-slate-800">Group Shopping:</span> Collaborative checkout with real-time sync.</p>
            </div>
          </div>
        </div>

        {/* Right Side: Form */}
        <div className="bg-white p-10 rounded-[2.5rem] shadow-2xl border border-slate-100">
          <div className="flex bg-slate-100 p-1 rounded-2xl mb-8">
            <button 
              onClick={() => setRole('USER')}
              className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${role === 'USER' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400'}`}
            >
              Buyer
            </button>
            <button 
              onClick={() => setRole('SELLER')}
              className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${role === 'SELLER' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400'}`}
            >
              Merchant
            </button>
          </div>

          <h3 className="text-2xl font-bold text-slate-900 mb-2">
            {view === 'LOGIN' ? 'Welcome Back' : 'Create Account'}
          </h3>
          <p className="text-slate-500 mb-8">
            {role === 'SELLER' ? 'Enter your business credentials to continue.' : 'Access the global catalog and AI agent.'}
          </p>

          {error && (
            <div className="mb-6 p-4 bg-red-50 text-red-600 text-sm font-medium rounded-xl border border-red-100">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {view === 'SIGNUP' && (
              <>
                {role === 'USER' ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Full Name</label>
                    <input 
                      type="text" required
                      className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-slate-800 focus:border-indigo-600 outline-none transition-all"
                      placeholder="Jane Doe"
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Business Name</label>
                      <input 
                        type="text" required
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-slate-800 focus:border-indigo-600 outline-none transition-all"
                        placeholder="Nexus Trading Co."
                        value={businessName}
                        onChange={e => setBusinessName(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Tax ID / Reg</label>
                        <input 
                          type="text" required
                          className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-slate-800 focus:border-indigo-600 outline-none transition-all"
                          placeholder="ABC-12345"
                          value={taxId}
                          onChange={e => setTaxId(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Category</label>
                        <select 
                          className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-slate-800 focus:border-indigo-600 outline-none transition-all"
                          value={category}
                          onChange={e => setCategory(e.target.value)}
                        >
                          <option>Electronics</option>
                          <option>Fashion</option>
                          <option>Home Decor</option>
                          <option>Services</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Headquarters Address</label>
                      <input 
                        type="text" required
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-slate-800 focus:border-indigo-600 outline-none transition-all"
                        placeholder="456 Commerce Blvd, Mumbai"
                        value={address}
                        onChange={e => setAddress(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Business Phone Number</label>
                      <input 
                        type="tel" required
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-slate-800 focus:border-indigo-600 outline-none transition-all"
                        placeholder="+91 90000 00000"
                        value={phoneNumber}
                        onChange={e => setPhoneNumber(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Email Address</label>
              <input 
                type="email" required
                className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-slate-800 focus:border-indigo-600 outline-none transition-all"
                placeholder="name@company.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Password</label>
              <input 
                type="password" required
                className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-slate-800 focus:border-indigo-600 outline-none transition-all"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </div>

            <button 
              type="submit"
              className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all mt-6"
            >
              {view === 'LOGIN' ? 'Sign In' : (role === 'SELLER' ? 'Create Merchant Account' : 'Create Account')}
            </button>
          </form>

          <div className="mt-8 pt-8 border-t border-slate-100 text-center">
            <button 
              onClick={() => setView(view === 'LOGIN' ? 'SIGNUP' : 'LOGIN')}
              className="text-sm font-semibold text-slate-400 hover:text-indigo-600 transition-colors"
            >
              {view === 'LOGIN' ? "Don't have an account? Create one" : "Already have an account? Log in"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
