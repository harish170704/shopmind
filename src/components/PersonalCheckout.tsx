import React from 'react';
import type { Product } from '../types';

interface PersonalItem {
  product: string;
  quantity: number;
  price: number;
  addedBy: string;
}

interface Props {
  items: PersonalItem[];
  products: Product[];
  userId: string;
  onRemoveItem: (index: number) => void;
  onConfirm: () => void;
}

const PersonalCheckout: React.FC<Props> = ({ items, products, onRemoveItem, onConfirm }) => {
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-8 space-y-6">
      <h3 className="text-2xl font-bold text-slate-900">Personal Checkout</h3>
      {items.length === 0 ? (
        <p className="text-slate-500">No items in personal cart.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item, index) => {
            const product = products.find((p) => p._id === item.product);
            return (
              <div key={`${item.product}-${index}`} className="flex justify-between items-center p-4 rounded-xl border border-slate-100 bg-slate-50">
                <div>
                  <p className="font-semibold text-slate-800">{product?.name || 'Product'}</p>
                  <p className="text-sm text-slate-500">Qty: {item.quantity}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-slate-900">₹{(item.price * item.quantity).toLocaleString('en-IN')}</span>
                  <button className="text-red-600 text-sm" onClick={() => onRemoveItem(index)}>Remove</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
        <span className="text-slate-600 font-semibold">Total</span>
        <span className="text-2xl font-black text-slate-900">₹{total.toLocaleString('en-IN')}</span>
      </div>
      <button
        onClick={onConfirm}
        disabled={items.length === 0}
        className="w-full py-3 rounded-xl bg-green-600 text-white font-bold disabled:opacity-50"
      >
        Proceed to Pay
      </button>
    </div>
  );
};

export default PersonalCheckout;
