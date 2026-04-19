import React from 'react';
import { CartSession, Product } from '../types';

const getId = (value: any): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
};

interface Props {
  cart: CartSession;
  products: Product[];
  userId: string;
  setCart: (cart: CartSession) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onFinalize: () => void;
  onRemoveItem: (itemId: string) => void;
  onToggleConfirm: () => void;
}

const GroupCheckout: React.FC<Props> = ({ cart, products, userId, setCart, onApprove, onReject, onFinalize, onRemoveItem, onToggleConfirm }) => {
  const parentId = getId(cart.parent);
  const isCreator = parentId === userId;
  const me = cart.participants.find((p) => getId(p.user) === userId);
  const isApprovedMember = Boolean(me?.approved);

  const calculateTotal = () => {
    return cart.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  };

  const allConfirmed = cart.participants.every(p => p.hasConfirmed);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-8 space-y-8">
      <div className="flex justify-between items-center border-b border-slate-100 pb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center text-xl shadow-inner">
             <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
          </div>
          <div>
            <h3 className="font-bold text-xl text-slate-800">ShopMind Shared Cart</h3>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black px-2 py-0.5 rounded bg-indigo-600 text-white uppercase tracking-widest">Code: {cart.sessionCode}</span>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Status: Open</span>
            </div>
            <div className="mt-1 text-[10px] text-slate-500 flex gap-4">
              <span>Members: {cart.participants.length}</span>
              <span>Products: {cart.items.length}</span>
            </div>
          </div>
        </div>
      </div>

      {isCreator && cart.participants.some(p => !p.approved) && (
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-800 font-bold text-sm uppercase tracking-wider">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
            Pending Access Requests
          </div>
          <div className="space-y-2">
            {cart.participants.filter(p => !p.approved).map(p => (
              <div key={getId(p.user)} className="flex justify-between items-center bg-white p-3 rounded-xl shadow-sm border border-amber-100">
                <span className="text-sm font-semibold text-slate-700">{p.user.name}</span>
                <div className="flex gap-2">
                  <button onClick={() => onApprove(getId(p.user))} className="px-3 py-1 bg-green-600 text-white text-xs font-bold rounded-lg hover:bg-green-700 transition-colors">Approve</button>
                  <button onClick={() => onReject(getId(p.user))} className="px-3 py-1 bg-slate-200 text-slate-600 text-xs font-bold rounded-lg hover:bg-slate-300 transition-colors">Reject</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest">Items Negotiated</h4>
        {cart.items.length === 0 ? (
          <p className="text-sm text-slate-400 italic text-center py-6 border-2 border-dashed border-slate-100 rounded-2xl">No negotiated items yet.</p>
        ) : (
          <div className="space-y-3">
            {cart.items.map((item, idx) => {
              const product = products.find(p => p._id === item.product._id);
              const canRemove = isApprovedMember || isCreator;
              return (
                <div key={idx} className="flex justify-between items-center bg-slate-50 p-4 rounded-2xl border border-slate-100 group">
                  <div className="flex items-center gap-4">
                    <img src={product?.imageUrl} className="w-12 h-12 rounded-lg object-cover shadow-sm" alt={product?.name} />
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-800">{product?.name}</span>
                      <span className="text-[10px] font-bold text-indigo-500 uppercase">By: {getId(item.addedBy) === userId ? 'You' : cart.participants.find(p => getId(p.user) === getId(item.addedBy))?.user.name || 'Member'}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                     <div className="text-right">
                      <div className="text-lg font-black text-slate-900">₹{(item.price * item.quantity).toLocaleString('en-IN')}</div>
                      <div className="text-[10px] font-bold text-slate-500">₹{item.price.toLocaleString('en-IN')} × {item.quantity}</div>
                     </div>
                     {canRemove && (
                       <button 
                         onClick={() => onRemoveItem(getId(item._id))}
                         className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                         title="Remove from cart"
                       >
                         <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                       </button>
                     )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-6 border-t border-slate-100">
        <div className="flex justify-between items-center mb-8">
          <div>
            <span className="text-slate-500 font-bold text-sm uppercase tracking-wider">Group Total</span>
            <p className="text-[10px] text-slate-400">Collaborative Contribution</p>
          </div>
          <span className="text-4xl font-black text-slate-900">₹{calculateTotal().toLocaleString('en-IN')}</span>
        </div>

        <div className="space-y-4 mb-8">
          <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Active Members</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {cart.participants.map(p => (
              <div key={getId(p.user)} className={`flex justify-between items-center p-3 rounded-2xl border ${p.hasConfirmed ? 'bg-green-50 border-green-200' : 'bg-slate-50 border-slate-100'}`}>
                <div className="flex items-center gap-2">
                  <img src={`https://picsum.photos/seed/${getId(p.user)}/32/32`} className="w-8 h-8 rounded-full border border-white shadow-sm" alt={p.user.name} />
                  <span className="text-sm font-bold text-slate-700">{p.user.name}</span>
                </div>
                {p.hasConfirmed ? <span className="text-[10px] font-black text-green-700 uppercase">Ready</span> : <span className="text-[10px] font-black text-slate-400 uppercase">Pending</span>}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <button onClick={onToggleConfirm} className={`w-full py-5 rounded-2xl font-black text-lg transition-all ${cart.participants.find(p => getId(p.user) === userId)?.hasConfirmed ? 'bg-slate-100 text-slate-500' : 'bg-indigo-600 text-white shadow-2xl shadow-indigo-200'}`}>
            {cart.participants.find(p => getId(p.user) === userId)?.hasConfirmed ? 'Withdraw Confirmation' : 'Confirm My Share'}
          </button>

          {allConfirmed && cart.items.length > 0 && isCreator && (
            <button onClick={onFinalize} className="w-full py-5 rounded-2xl font-black text-lg bg-green-600 text-white shadow-2xl animate-pulse flex items-center justify-center gap-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              Finalize & Complete Order
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default GroupCheckout;
