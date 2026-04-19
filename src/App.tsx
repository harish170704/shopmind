
import React, { useState, useEffect, useMemo } from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import { Role, Product, CartSession, Order, UserAccount, SellerAccount } from './types';
import { API } from './services/api';
import SellerDashboard from './components/SellerDashboard';
import UserStorefront from './components/UserStorefront';
import UserDashboard from './components/UserDashboard';
import AIAgent from './components/AIAgent';
import GroupCheckout from './components/GroupCheckout';
import PersonalCheckout from './components/PersonalCheckout';
import PaymentGateway from './components/PaymentGateway';
import AuthPage from './pages/AuthPage';
import ProtectedRoute from './components/ProtectedRoute';

const getId = (value: any): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
};

const App: React.FC = () => {
  const [role, setRole] = useState<Role | null>(null);
  const [userProfile, setUserProfile] = useState<UserAccount | SellerAccount | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [activeCartId, setActiveCartId] = useState<string | null>(null);

  // feature flags / user preferences
  const [groupCartEnabled, setGroupCartEnabled] = useState<boolean>(false);

  // REAL-TIME STATE
  const [products, setProducts] = useState<Product[]>([]);
  const [groupCart, setGroupCart] = useState<CartSession | null>(null);
  const [personalCart, setPersonalCart] = useState<CartSession | null>(null);
  const [personalCartId, setPersonalCartId] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]); // order list from backend

  // UI STATE
  const [activeView, setActiveView] = useState<'STORE' | 'CART' | 'DASHBOARD'>('STORE');
  const [dashboardTab, setDashboardTab] = useState<'ANALYTICS' | 'INVENTORY'>('ANALYTICS');
  const [isAIExpanded, setIsAIExpanded] = useState(false);
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' } | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const personalCartItems = useMemo(() => {
    if (!personalCart) return [];
    return personalCart.items.map((item: any) => ({
      product: getId(item.product),
      quantity: item.quantity,
      price: item.price,
      addedBy: getId(item.addedBy),
    }));
  }, [personalCart]);

  const handleToggleGroupCart = () => {
    setGroupCartEnabled(enabled => {
      const next = !enabled;
      if (!next) {
        // clear any active cart when feature is turned off
        updateSessionCartId(null);
        ensurePersonalCartSession();
        if (activeView === 'CART') setActiveView('STORE');
      }
      return next;
    });
  };

  const userName = role === 'USER' 
    ? (userProfile as UserAccount)?.fullName || 'Buyer'
    : (userProfile as SellerAccount)?.businessName || 'Merchant';

  // WRAP API CALLS WITH LOADING STATE
  const execApi = async <T,>(fn: () => Promise<T>): Promise<T> => {
    setIsSyncing(true);
    try {
      return await fn();
    } catch (err: any) {
      const message = err?.response?.data?.message || err?.message || 'Request failed';
      showToast(message, "error");
      throw err;
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    const unsubProds = API.onProductsUpdate(setProducts);
    return () => { unsubProds(); };
  }, []);

  useEffect(() => {
    if (!role) return;
    const unsubOrders = API.onOrdersUpdate(setOrders);
    return () => { unsubOrders(); };
  }, [role]);

  useEffect(() => {
    const unsubCart = API.onCartUpdate(activeCartId, setGroupCart);
    return () => unsubCart();
  }, [activeCartId]);

  useEffect(() => {
    const unsubPersonal = API.onCartUpdate(personalCartId, setPersonalCart);
    return () => unsubPersonal();
  }, [personalCartId]);

  useEffect(() => {
    if (role === 'USER' && !groupCartEnabled) {
      ensurePersonalCartSession();
    }
  }, [role, groupCartEnabled]);

  useEffect(() => {
    if (!groupCartEnabled || !activeCartId || !groupCart) return;

    const me = groupCart.participants.find((p: any) => getId(p.user) === String(currentUserId));

    if (groupCart.locked || !me) {
      updateSessionCartId(null);
      ensurePersonalCartSession();
      if (activeView === 'CART') {
        setActiveView('STORE');
      }
      if (groupCart.locked) {
        showToast('Group checkout completed. Switched back to your personal cart.');
      } else {
        showToast('You are no longer in that group cart.');
      }
    }
  }, [groupCart, groupCartEnabled, activeCartId, currentUserId, activeView]);

  const updateSessionCartId = (id: string | null) => {
    setActiveCartId(id);
  };

  const ensurePersonalCartSession = async () => {
    try {
      const existing = await API.getMyPersonalCart();
      setPersonalCart(existing);
      setPersonalCartId(existing._id);
      return existing;
    } catch (err: any) {
      if (err?.response?.status !== 404) {
        throw err;
      }
      const created = await API.createCart({ mode: 'PERSONAL' });
      setPersonalCart(created);
      setPersonalCartId(created._id);
      return created;
    }
  };

  const handleAuthSuccess = (role: Role, profile: any) => {
    const userId = profile._id || profile.email;
    setRole(role);
    setUserProfile(profile);
    setCurrentUserId(userId);
    if (role === 'SELLER') {
      setActiveView('DASHBOARD');
      setDashboardTab('ANALYTICS');
    } else {
      setActiveView('STORE');
    }
  };

  const handleLogout = () => {
    setRole(null);
    setUserProfile(null);
    setCurrentUserId('');
    setActiveCartId(null);
    setPersonalCart(null);
    setPersonalCartId(null);
    setActiveView('STORE');
    showToast("Session Terminated Securely");
  };

  const handleJoinCart = async (code: string) => {
    if (!groupCartEnabled) {
      showToast("Group cart is disabled", "error");
      return;
    }

    // if the cart already exists in storage (created in another tab), just reattach locally
    // no local cache, always try to join via backend

    // otherwise try joining remotely; API will throw if not found
    try {
      const normalizedCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (!normalizedCode) {
        showToast('Enter a valid session code', 'error');
        return;
      }

      const joined: any = await execApi(() => API.joinCart(normalizedCode, { id: currentUserId, name: userName, hasConfirmed: false }));
      if (joined?._id) updateSessionCartId(joined._id);
      const me = joined?.participants?.find((p: any) => getId(p?.user) === String(currentUserId));
      showToast(me?.approved ? 'Joined session successfully!' : 'Access requested! Waiting for owner approval.');
    } catch (err) {
      // execApi already displays the error message; nothing else to do here
    }
  };

  const handleAddToCart = async (id: string, price: number, quantity = 1) => {
    const safeQuantity = Number.isFinite(quantity) ? Math.max(1, Math.round(quantity)) : 1;

    if (!groupCartEnabled) {
      // personal cart mode (MongoDB-backed)
      await execApi(async () => {
        let cart = personalCart;
        if (!cart) {
          cart = await ensurePersonalCartSession();
        }

        const cartId = getId(cart?._id);
        await API.addItem(cartId, { productId: id, quantity: safeQuantity, price });
      });
      showToast(`Added ${safeQuantity} item${safeQuantity > 1 ? 's' : ''} to personal cart`);
      return;
    }

    await execApi(async () => {
      let cart = groupCart;
      if (!cart) {
        cart = await API.createCart();
        updateSessionCartId(cart._id);
      }

      const updated = await API.addCartItem(cart._id, { productId: id, quantity: safeQuantity, price });
      setGroupCart(updated);
    });
    showToast(`Deal synced to Shared Cart (${safeQuantity} item${safeQuantity > 1 ? 's' : ''})!`);
  };

  const handleApproveParticipant = async (pid: string) => {
    if (!groupCart) return;
    const p = groupCart.participants.find((x: any) => getId(x.user) === pid && !x.approved);
    if (!p) return;
    const updated = await execApi(() => API.approve(groupCart._id, pid));
    if ((updated as any)?.data) {
      setGroupCart((updated as any).data);
    }
    showToast(`${p.user?.name || 'Member'} has joined the group!`, "success");
  };

  const handleExitGroupCart = async () => {
    if (!groupCartEnabled || !groupCart) return;
    const parentId = getId(groupCart.parent);
    if (parentId === String(currentUserId)) {
      showToast('Creator cannot exit group cart. Complete checkout to close session.', 'error');
      return;
    }

    await execApi(async () => {
      await API.leaveCart(groupCart._id);
      updateSessionCartId(null);
      await ensurePersonalCartSession();
    });

    if (activeView === 'CART') {
      setActiveView('STORE');
    }
    showToast('Exited group cart and restored personal cart.');
  };

  const handleRejectParticipant = async (pid: string) => {
    if (!groupCart) return;
    const updated = await execApi(() => API.reject(groupCart._id, pid));
    if ((updated as any)?.data) {
      setGroupCart((updated as any).data);
    }
  };

  const handleToggleConfirmation = async () => {
    if (!groupCart) return;
    const updated = await execApi(() => API.toggleCartConfirmation(groupCart._id));
    setGroupCart(updated as any);
  };

  const handleOrderSuccess = async (txn: string) => {
    if (groupCartEnabled) {
      if (!groupCart) return;
      const total = groupCart.items.reduce((s, i: any) => s + ((i.price || 0) * (i.quantity || 1)), 0);
      await execApi(() => API.processOrder({
        id: 'ORD-' + txn,
        userId: currentUserId,
        customerName: userName,
        cartId: groupCart._id,
        items: [...groupCart.items],
        totalAmount: total,
        timestamp: Date.now(),
        status: 'PAID'
      }));
      updateSessionCartId(null);
    } else {
      // personal cart checkout: create order directly without real cart
      const total = personalCartItems.reduce((s, i) => s + (i.price * i.quantity), 0);
      await execApi(() => API.processOrder({
        id: 'ORD-PER-' + txn,
        userId: currentUserId,
        customerName: userName,
        cartId: 'PERSONAL-' + Date.now(),
        items: [...personalCartItems],
        totalAmount: total,
        timestamp: Date.now(),
        status: 'PAID'
      }));
      if (personalCart) {
        await execApi(() => API.updateCart({ ...personalCart, items: [] }));
      }
    }
    setIsPaymentOpen(false);
    setActiveView('DASHBOARD');
    setDashboardTab('ANALYTICS');
    showToast("Order Dispatched. Digital Receipt Verified.");
  };

  if (!role) return <AuthPage onAuthSuccess={handleAuthSuccess} />;

  return (
    <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <div className="min-h-screen bg-slate-50 flex flex-col relative font-sans overflow-x-hidden">
      {/* Global Sync Bar */}
      <div className={`fixed top-0 left-0 right-0 z-[100] transition-all duration-500 overflow-hidden ${isSyncing ? 'h-6 bg-indigo-600' : 'h-1.5 bg-green-500/10'}`}>
         <div className="flex items-center justify-center h-full gap-2 px-4">
            <span className={`w-1.5 h-1.5 rounded-full ${isSyncing ? 'bg-white animate-ping' : 'bg-green-500 animate-pulse'}`}></span>
            <span className={`text-[8px] font-black uppercase tracking-[0.2em] ${isSyncing ? 'text-white' : 'text-green-700'}`}>
              {isSyncing ? 'Requesting Market Data from ShopMind Node...' : 'ShopMind Cloud Edge: Active Session Synchronized'}
            </span>
         </div>
      </div>

      {toast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[300] animate-in slide-in-from-top duration-300">
          <div className={`px-6 py-3 rounded-2xl shadow-2xl font-bold text-sm flex items-center gap-3 ${toast.type === 'error' ? 'bg-red-600 text-white' : 'bg-slate-900 text-white'}`}>
             {toast.message}
          </div>
        </div>
      )}

      <nav className="sticky top-6 z-50 glass border-b border-slate-200 px-6 py-6 flex justify-between items-center mx-4 rounded-3xl mt-4 shadow-sm">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3 cursor-pointer group" onClick={() => role === 'SELLER' ? setActiveView('DASHBOARD') : setActiveView('STORE')}>
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-black text-xl shadow-xl shadow-indigo-100 group-hover:rotate-12 transition-transform">SM</div>
            <h1 className="text-xl font-black tracking-tight text-slate-900 hidden sm:block">ShopMind</h1>
          </div>
          <div className="h-8 w-px bg-slate-200 mx-2 hidden md:block"></div>
          <div className="hidden md:flex flex-col">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Active Identity</span>
            <span className="text-xs font-bold text-indigo-600 truncate max-w-[150px]">{userName}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-2 sm:gap-4">
          {role === 'USER' && (
            <>
              <button onClick={() => setActiveView('STORE')} className={`px-4 py-2 rounded-xl transition-all font-bold text-xs uppercase tracking-widest ${activeView === 'STORE' ? 'bg-slate-900 text-white shadow-lg' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>Market</button>
              {groupCartEnabled ? (
                <button
                  onClick={() => {
                    if (groupCart) {
                      setActiveView('CART');
                    } else {
                      showToast('No active cart yet', 'error');
                    }
                  }}
                  disabled={!groupCart}
                  className={`p-2.5 rounded-xl relative transition-all ${activeView === 'CART' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'} ${!groupCart ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                  {groupCart && groupCart.items.length > 0 && <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[9px] font-black flex items-center justify-center rounded-full border-2 border-white">{groupCart.items.length}</span>}
                </button>
              ) : (
                <button
                  onClick={() => setActiveView('CART')}
                  disabled={personalCartItems.length === 0}
                  className={`p-2.5 rounded-xl relative transition-all ${activeView === 'CART' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'} ${personalCartItems.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                  {personalCartItems.length > 0 && <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[9px] font-black flex items-center justify-center rounded-full border-2 border-white">{personalCartItems.length}</span>}
                </button>
              )}
              <button onClick={handleToggleGroupCart} className="px-3 py-1 text-xs border rounded-lg ml-2">
                {groupCartEnabled ? 'Disable Cart' : 'Enable Cart'}
              </button>
            </>
          )}
          <button onClick={() => setActiveView('DASHBOARD')} className={`px-4 py-2 rounded-xl transition-all font-bold text-xs uppercase tracking-widest ${activeView === 'DASHBOARD' ? 'bg-slate-900 text-white shadow-lg' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>
            {role === 'SELLER' ? 'Analytics' : 'Portfolio'}
          </button>
          <div className="h-8 w-px bg-slate-200 mx-2 hidden sm:block"></div>
          <button onClick={handleLogout} className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-red-500 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
          </button>
        </div>
      </nav>

      <main className={`flex-1 max-w-7xl mx-auto w-full p-4 sm:p-8 transition-opacity duration-300 ${isSyncing ? 'opacity-50' : 'opacity-100'}`}>
        {/* if the feature is turned off, completely bypass the cart view */}
        {activeView === 'DASHBOARD' ? (
          role === 'SELLER' 
            ? <SellerDashboard products={products} onAddProduct={(p) => execApi(() => API.addProduct(p))} onUpdateProduct={(p) => execApi(() => API.updateProduct(p))} onDeleteProduct={(id) => execApi(() => API.deleteProduct(id))} orders={orders} currentSellerId={currentUserId} activeTab={dashboardTab} setActiveTab={setDashboardTab} />
            : <UserDashboard orders={orders} currentUserId={currentUserId} products={products} userName={userName} />
        ) : activeView === 'STORE' ? (
          <UserStorefront products={products} groupCart={groupCartEnabled ? groupCart : null} onCreateGroupCart={async () => { const newCart: any = await execApi(() => API.createCart()); updateSessionCartId(newCart._id); }} onJoinCart={handleJoinCart} currentUserId={currentUserId} onAddToCart={handleAddToCart} onExitGroupCart={handleExitGroupCart} enableGroupCart={groupCartEnabled} onApproveParticipant={handleApproveParticipant} onRejectParticipant={handleRejectParticipant} />
        ) : activeView === 'CART' ? (
          groupCartEnabled ? (
            groupCart ? (
              <GroupCheckout cart={groupCart} products={products} userId={currentUserId} setCart={(c) => execApi(() => API.updateCart(c))} onRemoveItem={async (itemId) => { const updated = await execApi(() => API.removeCartItem(groupCart._id, itemId)); setGroupCart(updated); }} onApprove={handleApproveParticipant} onReject={handleRejectParticipant} onFinalize={() => setIsPaymentOpen(true)} onToggleConfirm={handleToggleConfirmation} />
            ) : (
              <div className="text-center py-40 text-slate-500 font-bold">No active group cart. Create or join from the Market view.</div>
            )
          ) : (
            personalCartItems.length > 0 ? (
              <PersonalCheckout items={personalCartItems} products={products} userId={currentUserId} onRemoveItem={async (idx) => {
                if (!personalCart) return;
                const items = [...personalCart.items];
                items.splice(idx, 1);
                await execApi(() => API.updateCart({ ...personalCart, items }));
              }} onConfirm={() => setIsPaymentOpen(true)} />
            ) : (
              <div className="text-center py-40 text-slate-500 font-bold">Your cart is empty. Add items from the Market.</div>
            )
          )
        ) : null}
      </main>

      {isPaymentOpen && <PaymentGateway 
        amount={groupCartEnabled ? (groupCart?.items.reduce((s, i: any) => s + ((i.price || 0) * (i.quantity || 1)), 0) || 0) : (personalCart?.items.reduce((s, i: any) => s + ((i.price || 0) * (i.quantity || 1)), 0) || 0)}
        onSuccess={handleOrderSuccess}
        onCancel={() => setIsPaymentOpen(false)}
        orderDetails={{
          orderId: `ORD-${Date.now()}`,
          items: (groupCartEnabled ? groupCart?.items : personalCart?.items) || [],
          customerName: userName,
          customerEmail: userProfile?.email || 'customer@shopmind.com'
        }}
      />}
      
      {role === 'USER' && (
        <div className="fixed bottom-8 right-8 z-[100] flex flex-col items-end gap-6 pointer-events-none">
          {isAIExpanded && <div className="w-[calc(100vw-2rem)] sm:w-[500px] pointer-events-auto shadow-2xl border-4 border-white rounded-[3rem] overflow-hidden"><AIAgent products={products} onNegotiationSuccess={handleAddToCart} hasGroupCart={groupCartEnabled && !!groupCart} userName={userName} onClose={() => setIsAIExpanded(false)} /></div>}
          <button onClick={() => setIsAIExpanded(!isAIExpanded)} className="w-16 h-16 sm:w-[20] sm:h-[20] rounded-3xl bg-indigo-600 text-white shadow-[0_20px_50px_rgba(79,70,229,0.3)] flex items-center justify-center pointer-events-auto hover:scale-110 transition-transform group ring-4 ring-indigo-100">
            <span className="text-2xl sm:text-3xl font-black group-hover:animate-bounce">{isAIExpanded ? '×' : 'AI'}</span>
          </button>
        </div>
      )}
      </div>
    </Router>
  );
};

export default App;
