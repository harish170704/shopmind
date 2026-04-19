import React, { useMemo, useState } from 'react';
import type { Order, Product } from '../types';

interface SellerDashboardProps {
  products: Product[];
  orders: Order[];
  currentSellerId: string;
  activeTab: 'ANALYTICS' | 'INVENTORY';
  setActiveTab: React.Dispatch<React.SetStateAction<'ANALYTICS' | 'INVENTORY'>>;
  onAddProduct: (product: Partial<Product>) => Promise<any>;
  onUpdateProduct: (product: Partial<Product> & { _id: string }) => Promise<any>;
  onDeleteProduct: (id: string) => Promise<any>;
}

type ProductForm = {
  name: string;
  description: string;
  category: string;
  minPrice: string;
  maxPrice: string;
  stock: string;
  imageUrl: string;
};

const emptyForm: ProductForm = {
  name: '',
  description: '',
  category: 'General',
  minPrice: '',
  maxPrice: '',
  stock: '0',
  imageUrl: '',
};

const SellerDashboard: React.FC<SellerDashboardProps> = ({
  products,
  orders,
  currentSellerId,
  activeTab,
  setActiveTab,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
}) => {
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const sellerProducts = useMemo(() => {
    return products.filter((product) => !product.sellerId || product.sellerId === currentSellerId);
  }, [products, currentSellerId]);

  const sellerOrders = useMemo(() => {
    const sellerProductIds = new Set(sellerProducts.map((product) => product._id));
    return orders.filter((order) =>
      Array.isArray(order.items) &&
      order.items.some((item: any) => {
        const productId = item?.product?._id || item?.product || item?.productId;
        return productId && sellerProductIds.has(productId);
      })
    );
  }, [orders, sellerProducts]);

  const totalRevenue = useMemo(() => {
    return sellerOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0);
  }, [sellerOrders]);

  const lowStockCount = useMemo(() => sellerProducts.filter((product) => product.stock <= 5).length, [sellerProducts]);

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const onChangeField = (key: keyof ProductForm, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const minPrice = Number(form.minPrice);
    const maxPrice = Number(form.maxPrice);
    if (!Number.isFinite(minPrice) || !Number.isFinite(maxPrice)) {
      alert('Minimum Price and Maximum Price must be valid numbers.');
      return;
    }
    if (minPrice <= 0 || maxPrice <= 0) {
      alert('Prices must be greater than zero.');
      return;
    }
    if (minPrice >= maxPrice) {
      alert('Minimum Price must be less than Maximum Price.');
      return;
    }

    setSaving(true);
    try {
      const payload: Partial<Product> = {
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category.trim() || 'General',
        minPrice,
        maxPrice,
        price: maxPrice,
        stock: Number(form.stock),
        imageUrl: form.imageUrl.trim() || 'https://picsum.photos/seed/shopmind-product/800/600',
      };

      if (editingId) {
        await onUpdateProduct({ _id: editingId, ...payload });
      } else {
        await onAddProduct(payload);
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (product: Product) => {
    const safeMax = Number(product.maxPrice ?? product.price ?? 0);
    const safeMin = Number(product.minPrice ?? (safeMax > 0 ? Math.round(safeMax * 0.8) : 0));

    setEditingId(product._id);
    setForm({
      name: product.name || '',
      description: product.description || '',
      category: (product as any).category || 'General',
      minPrice: safeMin > 0 ? String(safeMin) : '',
      maxPrice: safeMax > 0 ? String(safeMax) : '',
      stock: String(product.stock ?? 0),
      imageUrl: product.imageUrl || '',
    });
    setActiveTab('INVENTORY');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => setActiveTab('ANALYTICS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest ${activeTab === 'ANALYTICS' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}
        >
          Analytics
        </button>
        <button
          onClick={() => setActiveTab('INVENTORY')}
          className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest ${activeTab === 'INVENTORY' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}
        >
          Inventory
        </button>
      </div>

      {activeTab === 'ANALYTICS' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-3xl p-6">
            <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">Products</p>
            <p className="mt-2 text-4xl font-black text-slate-900">{sellerProducts.length}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-3xl p-6">
            <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">Orders</p>
            <p className="mt-2 text-4xl font-black text-slate-900">{sellerOrders.length}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-3xl p-6">
            <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">Revenue</p>
            <p className="mt-2 text-4xl font-black text-slate-900">₹{totalRevenue.toLocaleString('en-IN')}</p>
            <p className="mt-2 text-xs text-amber-600 font-bold">Low stock items: {lowStockCount}</p>
          </div>
        </div>
      )}

      {activeTab === 'INVENTORY' && (
        <div className="space-y-6">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-3xl p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              value={form.name}
              onChange={(e) => onChangeField('name', e.target.value)}
              placeholder="Product name"
              required
              className="px-4 py-3 rounded-xl border border-slate-200"
            />
            <input
              value={form.category}
              onChange={(e) => onChangeField('category', e.target.value)}
              placeholder="Category"
              className="px-4 py-3 rounded-xl border border-slate-200"
            />
            <input
              value={form.stock}
              onChange={(e) => onChangeField('stock', e.target.value)}
              placeholder="Stock"
              type="number"
              min={0}
              required
              className="px-4 py-3 rounded-xl border border-slate-200"
            />
            <input
              value={form.minPrice}
              onChange={(e) => onChangeField('minPrice', e.target.value)}
              placeholder="Minimum Price (₹)"
              type="number"
              min={1}
              required
              className="px-4 py-3 rounded-xl border border-slate-200"
            />
            <input
              value={form.maxPrice}
              onChange={(e) => onChangeField('maxPrice', e.target.value)}
              placeholder="Maximum Price (₹)"
              type="number"
              min={1}
              required
              className="px-4 py-3 rounded-xl border border-slate-200"
            />
            <input
              value={form.imageUrl}
              onChange={(e) => onChangeField('imageUrl', e.target.value)}
              placeholder="Image URL"
              className="md:col-span-2 px-4 py-3 rounded-xl border border-slate-200"
            />
            <textarea
              value={form.description}
              onChange={(e) => onChangeField('description', e.target.value)}
              placeholder="Description"
              rows={3}
              className="md:col-span-2 px-4 py-3 rounded-xl border border-slate-200"
            />

            <div className="md:col-span-2 flex gap-3">
              <button disabled={saving} type="submit" className="px-6 py-3 rounded-xl bg-indigo-600 text-white font-bold">
                {editingId ? 'Update Product' : 'Add Product'}
              </button>
              {editingId && (
                <button type="button" onClick={resetForm} className="px-6 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold">
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-widest text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Range</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sellerProducts.map((product) => (
                  (() => {
                    const safeMax = Number(product.maxPrice ?? product.price ?? 0);
                    const safeMin = Number(product.minPrice ?? (safeMax > 0 ? Math.round(safeMax * 0.8) : 0));
                    return (
                  <tr key={product._id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-semibold text-slate-800">{product.name}</td>
                    <td className="px-4 py-3 text-slate-600">{(product as any).category || 'General'}</td>
                    <td className="px-4 py-3 text-slate-600">₹{safeMin.toLocaleString('en-IN')} - ₹{safeMax.toLocaleString('en-IN')}</td>
                    <td className={`px-4 py-3 font-semibold ${product.stock <= 5 ? 'text-amber-600' : 'text-slate-700'}`}>{product.stock}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => startEdit(product)} className="px-3 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">Edit</button>
                        <button onClick={() => onDeleteProduct(product._id)} className="px-3 py-1 rounded-lg bg-red-50 text-red-600 text-xs font-bold">Delete</button>
                      </div>
                    </td>
                  </tr>
                    );
                  })()
                ))}
                {sellerProducts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500 font-medium">No products yet. Add your first listing above.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default SellerDashboard;
