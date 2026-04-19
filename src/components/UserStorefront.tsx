import React, { useState, useMemo, useEffect } from 'react';
import type { Product, CartSession, User } from '../types';

const getId = (value: any): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
};

const getDisplayPrice = (product: Product): number => {
  return Number(product.maxPrice ?? product.price ?? 0);
};

const normalizeText = (value: string) => value.toLowerCase().trim();

const getFeatureLines = (product: Product): string[] => {
  if (Array.isArray(product.features) && product.features.length) {
    return product.features.filter(Boolean).slice(0, 6);
  }

  const description = (product.description || '').trim();
  if (!description) return [];

  return description
    .split(/[.;\n]/)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 10)
    .slice(0, 4);
};

const getUsesLines = (product: Product): string[] => {
  if (Array.isArray(product.uses) && product.uses.length) {
    return product.uses.filter(Boolean).slice(0, 6);
  }

  if (product.category) {
    return [`Ideal for ${product.category.toLowerCase()} usage.`];
  }

  return [];
};

interface Props {
  products: Product[];
  groupCart: CartSession | null;
  onCreateGroupCart: () => Promise<void>;
  onJoinCart: (code: string) => Promise<void>;
  currentUserId: string;
  onAddToCart: (id: string, price: number, quantity?: number) => Promise<void>;
  onExitGroupCart?: () => Promise<void>;
  enableGroupCart: boolean;
  onApproveParticipant?: (id: string) => Promise<void>;
  onRejectParticipant?: (id: string) => Promise<void>;
}

const UserStorefront: React.FC<Props> = ({ products, groupCart, onCreateGroupCart, onJoinCart, currentUserId, onAddToCart, onExitGroupCart, enableGroupCart, onApproveParticipant, onRejectParticipant }) => {
  const [joinCode, setJoinCode] = useState('');
  const [addingId, setAddingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const isMember = groupCart?.participants.some(p => getId(p.user) === currentUserId);
  const isPending = groupCart?.participants.some(p => getId(p.user) === currentUserId && !p.approved);
  const parentId = getId(groupCart?.parent);
  const isCreator = parentId === currentUserId;

  const displayProducts = useMemo(() => {
    const query = normalizeText(searchTerm);
    const terms = query.split(/\s+/).filter(Boolean);

    return products
      .filter((p) => {
        if (!terms.length) return true;

        const haystack = normalizeText(`${p.name} ${p.description || ''} ${p.category || ''}`);
        return terms.every((term) => haystack.includes(term));
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, searchTerm]);

  const handleAdd = async (product: Product) => {
    const input = window.prompt(`Enter quantity for ${product.name} (Available: ${product.stock})`, '1');
    if (input === null) return;

    const quantity = Number(input);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return;
    }

    const safeQuantity = Math.min(product.stock, Math.max(1, Math.round(quantity)));

    setAddingId(product._id);
    await onAddToCart(product._id, getDisplayPrice(product), safeQuantity);
    setTimeout(() => setAddingId(null), 1500);
  };

  return (
    <div className="space-y-8 pb-24">
      <div className="bg-indigo-900 rounded-[4rem] p-12 sm:p-20 text-white relative overflow-hidden shadow-2xl animate-in fade-in duration-700">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-600/20 rounded-full blur-[120px] -mr-32 -mt-32"></div>
        <div className="relative z-10 max-w-2xl">
          <h2 className="text-6xl font-black mb-6 tracking-tighter leading-none">Intelligent <br/>Acquisitions.</h2>
          <p className="text-indigo-200 mb-10 text-xl leading-relaxed">Collaborate with your squad. Our AI agent handles the heavy negotiations based on verified market data and buyer sentiment.</p>
          {enableGroupCart ? (
            !groupCart || (!isMember && !isPending) ? (
              <div className="flex flex-col sm:flex-row gap-4">
                <button onClick={onCreateGroupCart} className="bg-white text-indigo-900 px-10 py-5 rounded-[2rem] font-black text-sm uppercase tracking-widest hover:bg-indigo-50 transition-all shadow-xl hover:scale-105 active:scale-95">Create Group Session</button>
                <div className="flex bg-white/10 rounded-[2rem] p-2 border border-white/20 backdrop-blur-md">
                  <input type="text" placeholder="Access Code" className="bg-transparent text-white px-6 py-2 outline-none w-32 text-sm font-black tracking-widest placeholder:text-indigo-400" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))} />
                  <button onClick={() => onJoinCart(joinCode)} className="bg-indigo-600 text-white px-8 py-3 rounded-[1.5rem] text-xs font-black uppercase tracking-widest hover:bg-indigo-500 transition-all">Join</button>
                </div>
              </div>
            ) : (
              <>
                <div className="bg-indigo-800/40 backdrop-blur-xl px-8 py-6 rounded-[3rem] border border-white/10 flex items-center justify-between shadow-2xl">
                  <div className="flex items-center gap-6">
                    <div className={`w-14 h-14 rounded-[1.5rem] flex items-center justify-center font-black text-2xl ${isPending ? 'bg-amber-400 text-amber-900 animate-pulse' : 'bg-green-400 text-green-900'}`}>{isPending ? '!' : '✓'}</div>
                    <div>
                      <span className="block text-[10px] text-indigo-300 font-black uppercase tracking-[0.3em] mb-1">{isPending ? 'Approval Pending' : 'Live Sync Active'}</span>
                      <span className="text-3xl font-black tracking-[0.2em]">{groupCart?.sessionCode}</span>
                    </div>
                  </div>
                  {isMember && !isCreator && (
                    <button
                      onClick={() => onExitGroupCart?.()}
                      className="bg-white/15 hover:bg-white/25 border border-white/30 px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest"
                    >
                      Exit Group
                    </button>
                  )}
                </div>

                {groupCart && (
                  <div className="mt-6 bg-white/20 backdrop-blur-md p-6 rounded-[2rem] space-y-4">
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-black text-white uppercase tracking-widest">
                          Members ({groupCart.participants.length})
                        </span>
                        <span className="text-xs font-black text-white uppercase tracking-widest">
                          Products ({groupCart.items.length})
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-3 mt-2">
                        {groupCart.participants.map(p => (
                          <div key={getId(p.user)} className="flex items-center gap-2 bg-white/80 text-slate-800 px-3 py-1 rounded-full text-sm">
                            <img src={`https://picsum.photos/seed/${getId(p.user)}/24/24`} className="w-6 h-6 rounded-full" alt={p.user.name} />
                            <span>{p.user.name}</span>
                            {getId(p.user) === currentUserId && <span className="text-[10px] font-black text-indigo-600 uppercase">(you)</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                    {groupCart.participants.some(p => !p.approved) && (
                      <div>
                        <span className="text-xs font-black text-white uppercase tracking-widest">Pending Requests</span>
                        <div className="flex flex-wrap gap-3 mt-2">
                          {groupCart.participants.filter(p => !p.approved).map(p => (
                            <div key={getId(p.user)} className="flex items-center gap-2 bg-amber-50 px-3 py-1 rounded-full text-sm">
                              <span>{p.user.name}</span>
                              {isCreator && (
                                <>
                                  <button onClick={() => onApproveParticipant?.(getId(p.user))} className="text-green-600 hover:text-green-800">✓</button>
                                  <button onClick={() => onRejectParticipant?.(getId(p.user))} className="text-red-600 hover:text-red-800">×</button>
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )
          ) : (
            <></>
          )}
        </div>
      </div>

      <div className="sticky top-28 z-40 bg-slate-50/90 backdrop-blur-lg py-6 border-b border-slate-200/50">
        <div className="relative group max-w-3xl mx-auto">
           <div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none">
              <svg className="w-6 h-6 text-slate-300 group-focus-within:text-indigo-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
           </div>
           <input 
             type="text" 
             placeholder="Search premium catalog..." 
             className="w-full pl-16 pr-6 py-5 bg-white border-2 border-slate-100 rounded-[2.5rem] shadow-sm outline-none focus:border-indigo-600 focus:shadow-2xl focus:shadow-indigo-100 transition-all font-bold text-slate-800"
             value={searchTerm}
             onChange={(e) => setSearchTerm(e.target.value)}
           />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
        {displayProducts.map(p => (
          <div key={p._id} onClick={() => setSelectedProduct(p)} className="bg-white rounded-[4rem] border border-slate-200 overflow-hidden hover:border-indigo-300 transition-all group shadow-sm hover:shadow-2xl flex flex-col cursor-pointer">
            <div className="h-80 overflow-hidden relative">
              <img src={p.imageUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" alt={p.name} />
              <div className="absolute top-8 left-8">
                <div className="bg-white/95 backdrop-blur-md px-5 py-2.5 rounded-[1.5rem] text-2xl font-black shadow-2xl border border-white/20">
                  ₹{getDisplayPrice(p).toLocaleString('en-IN')}
                  <div className="text-[10px] font-bold text-slate-500 mt-1">Min ₹{Number(p.minPrice ?? 0).toLocaleString('en-IN')} · Max ₹{Number(p.maxPrice ?? p.price ?? 0).toLocaleString('en-IN')}</div>
                </div>
              </div>
              <div className="absolute bottom-8 right-8 flex gap-2">
                 {p.avgRating ? (
                   <button className="bg-slate-900/90 backdrop-blur-md text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 cursor-default">
                     <span className="text-amber-400 text-lg">★</span> {p.avgRating.toFixed(1)} ({p.reviewCount})
                   </button>
                 ) : (
                   <div className="bg-slate-900/40 backdrop-blur-md text-white/60 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest">New Arrival</div>
                 )}
              </div>
            </div>

            <div className="p-10 flex-1 flex flex-col">
              <div className="mb-6">
                <h3 className="text-3xl font-black text-slate-900 leading-none mb-2">{p.name}</h3>
                <span className="text-[11px] font-black text-indigo-500 uppercase tracking-[0.2em]">{p.category}</span>
              </div>
              <p className="text-slate-400 font-medium text-sm leading-relaxed line-clamp-2 mb-10">{p.description}</p>
              
                <div className="mt-auto flex items-center justify-between gap-4">
                  <span className="text-[11px] font-bold text-slate-500">Qty Available: {p.stock}</span>
                  <button onClick={(event) => { event.stopPropagation(); handleAdd(p); }} disabled={addingId === p._id || p.stock === 0} className={`px-8 py-5 rounded-[1.5rem] font-black text-xs uppercase tracking-widest transition-all border-2 ${p.stock === 0 ? 'bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed' : addingId === p._id ? 'bg-green-50 border-green-200 text-green-600' : 'bg-slate-50 border-slate-100 text-slate-500 hover:bg-slate-100'}`}
                 >
                   {p.stock === 0 ? 'Out of Stock' : addingId === p._id ? 'Synced!' : 'Add to Cart'}
                 </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {displayProducts.length === 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-slate-500 font-semibold">
          No products found for "{searchTerm}". Try another keyword.
        </div>
      )}

      {selectedProduct && (
        <div className="fixed inset-0 z-[140] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setSelectedProduct(null)}>
          <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-white rounded-3xl border border-slate-200 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="p-6 sm:p-8 border-b border-slate-100 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900">{selectedProduct.name}</h3>
                <p className="mt-1 text-xs font-black uppercase tracking-widest text-indigo-500">{selectedProduct.category || 'General'}</p>
              </div>
              <button onClick={() => setSelectedProduct(null)} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <img src={selectedProduct.imageUrl} alt={selectedProduct.name} className="w-full h-64 sm:h-80 object-cover rounded-2xl border border-slate-100" />

              <section>
                <h4 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-2">Description</h4>
                <p className="text-slate-700 leading-relaxed">{selectedProduct.description || 'No detailed description available yet.'}</p>
              </section>

              <section>
                <h4 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-2">Features</h4>
                {getFeatureLines(selectedProduct).length ? (
                  <ul className="list-disc pl-5 space-y-1 text-slate-700">
                    {getFeatureLines(selectedProduct).map((feature, index) => <li key={`feature-${index}`}>{feature}</li>)}
                  </ul>
                ) : (
                  <p className="text-slate-500">No feature list available yet.</p>
                )}
              </section>

              <section>
                <h4 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-2">Uses</h4>
                {getUsesLines(selectedProduct).length ? (
                  <ul className="list-disc pl-5 space-y-1 text-slate-700">
                    {getUsesLines(selectedProduct).map((use, index) => <li key={`use-${index}`}>{use}</li>)}
                  </ul>
                ) : (
                  <p className="text-slate-500">No usage notes available yet.</p>
                )}
              </section>

              <section>
                <h4 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-2">Reviews</h4>
                {selectedProduct.reviews?.length ? (
                  <div className="space-y-2">
                    {selectedProduct.reviews.slice(0, 5).map((review, index) => (
                      <div key={`review-${index}`} className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                        <p className="text-sm font-bold text-slate-800">{review.userName || 'Customer'} {review.rating ? `· ${review.rating}/5` : ''}</p>
                        <p className="text-sm text-slate-600 mt-1">{review.comment}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500">
                    {selectedProduct.avgRating
                      ? `Rated ${selectedProduct.avgRating.toFixed(1)}/5 from ${selectedProduct.reviewCount || 0} reviews.`
                      : 'No customer reviews yet.'}
                  </p>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal etc... omitted for brevity */}
    </div>
  );
};

export default UserStorefront;
