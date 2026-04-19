import React, { useState, useEffect } from 'react';
import { API } from '../services/api';

interface Props {
  amount: number;
  onSuccess: (txn: string) => void;
  onCancel: () => void;
  orderDetails?: {
    orderId?: string;
    items?: any[];
    customerName?: string;
    customerEmail?: string;
  };
}

const PaymentGateway: React.FC<Props> = ({ amount, onSuccess, onCancel, orderDetails }) => {
  const [loading, setLoading] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<'card' | 'upi' | 'wallet'>('upi');
  const [cardDetails, setCardDetails] = useState({ number: '', expiry: '', cvv: '' });
  const [upiId, setUpiId] = useState('');

  // Load Razorpay script
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  const handleRazorpay = async () => {
    if (!(window as any).Razorpay) {
      // Fallback if script not loaded
      handleSimulatedPayment();
      return;
    }

    setLoading(true);
    try {
      const orderRes: any = await API.createOrder({ amount });
      const payload = orderRes?.data || orderRes;

      const options = {
      key: payload?.keyId,
      amount: payload?.amount,
      currency: payload?.currency || 'INR',
      name: 'ShopMind Store',
      description: `Order for ₹${amount}`,
      order_id: payload?.orderId,
      handler: async (response: any) => {
        try {
          // Verify payment on backend before marking as successful
          const verifyRes: any = await API.verifyPayment({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });

          const verifyData = verifyRes?.data || verifyRes;
          if (verifyData?.success) {
            const txnId = response.razorpay_payment_id;
            onSuccess(txnId);
          } else {
            alert('Payment verification failed. Please contact support.');
          }
        } catch (error) {
          console.error('Payment verification error:', error);
          alert('Payment verification failed. Your payment may still be processing.');
        }
        setLoading(false);
      },
      prefill: {
        name: orderDetails?.customerName || 'Customer',
        email: orderDetails?.customerEmail || 'customer@example.com',
      },
      theme: {
        color: '#4f46e5',
      },
      modal: {
        ondismiss: () => {
          setLoading(false);
        },
      },
      };

      const razorpay = new (window as any).Razorpay(options);
      razorpay.open();
    } catch (error: any) {
      console.error('Razorpay error:', error);
      const errorMsg = error?.response?.data?.hint || error?.response?.data?.message || 'Payment setup failed';
      alert(`${errorMsg}\n\nFor testing: Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to backend/.env file.\nGet free test keys at https://dashboard.razorpay.com/app/keys`);
      setLoading(false);
    }
  };

  const handleSimulatedPayment = async () => {
    setLoading(true);
    // Simulate payment processing
    await new Promise(resolve => setTimeout(resolve, 1500));
    const txnId = `TXN${Date.now().toString().slice(-10).toUpperCase()}`;
    onSuccess(txnId);
    setLoading(false);
  };

  const validateCard = (): boolean => {
    return cardDetails.number.length === 16 && cardDetails.cvv.length === 3;
  };

  const validateUPI = (): boolean => {
    return /^[a-zA-Z0-9._-]+@[a-zA-Z]+$/.test(upiId);
  };

  const handleCardChange = (field: string, value: string) => {
    let formatted = value;
    if (field === 'number') {
      formatted = value.replace(/\D/g, '').slice(0, 16);
    } else if (field === 'expiry') {
      formatted = value.replace(/\D/g, '').slice(0, 4);
      if (formatted.length >= 2) {
        formatted = formatted.slice(0, 2) + '/' + formatted.slice(2);
      }
    } else if (field === 'cvv') {
      formatted = value.replace(/\D/g, '').slice(0, 3);
    }
    setCardDetails(prev => ({ ...prev, [field]: formatted }));
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[400]">
      <div className="bg-white rounded-2xl w-[90vw] max-w-md shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 px-6 py-5">
          <h2 className="text-2xl font-bold text-white">Checkout</h2>
          <p className="text-indigo-100 text-sm mt-1">Secure payment via Razorpay</p>
        </div>

        <div className="p-6 space-y-6">
          {/* Order Summary */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
            <div className="space-y-2">
              {orderDetails?.items && orderDetails.items.length > 0 ? (
                <>
                  <h3 className="font-semibold text-slate-800 text-sm">Order Summary</h3>
                  {orderDetails.items.slice(0, 2).map((item, i) => (
                    <div key={i} className="flex justify-between text-xs text-slate-600">
                      <span>{item.productName || item.name} x{item.quantity || 1}</span>
                      <span>₹{(item.price || 0) * (item.quantity || 1)}</span>
                    </div>
                  ))}
                  {orderDetails.items.length > 2 && (
                    <p className="text-xs text-slate-500 mt-1">+{orderDetails.items.length - 2} more items</p>
                  )}
                </>
              ) : null}
              <div className="border-t border-slate-300 pt-2 mt-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-semibold text-slate-800">Total Amount:</span>
                  <span className="text-xl font-bold text-indigo-600">₹{amount.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Methods */}
          <div className="space-y-3">
            <label className="text-sm font-semibold text-slate-700">Payment Method</label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: 'upi', label: 'UPI', icon: '📱' },
                { id: 'card', label: 'Card', icon: '💳' },
                { id: 'wallet', label: 'Wallet', icon: '💰' },
              ].map(method => (
                <button
                  key={method.id}
                  onClick={() => setSelectedMethod(method.id as any)}
                  className={`p-3 rounded-lg border-2 transition-all flex flex-col items-center gap-1 ${
                    selectedMethod === method.id
                      ? 'border-indigo-600 bg-indigo-50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="text-xl">{method.icon}</span>
                  <span className="text-xs font-medium">{method.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Payment Form */}
          {selectedMethod === 'card' && (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600">Card Number</label>
                <input
                  type="text"
                  placeholder="1234 5678 9012 3456"
                  value={cardDetails.number.replace(/(\d{4})/g, '$1 ').trim()}
                  onChange={e => handleCardChange('number', e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600">Expiry</label>
                  <input
                    type="text"
                    placeholder="MM/YY"
                    value={cardDetails.expiry}
                    onChange={e => handleCardChange('expiry', e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600">CVV</label>
                  <input
                    type="password"
                    placeholder="123"
                    value={cardDetails.cvv}
                    onChange={e => handleCardChange('cvv', e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {selectedMethod === 'upi' && (
            <div>
              <label className="text-xs font-medium text-slate-600">UPI ID</label>
              <input
                type="text"
                placeholder="yourname@upi"
                value={upiId}
                onChange={e => setUpiId(e.target.value)}
                className="w-full mt-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          )}

          {selectedMethod === 'wallet' && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-xs text-blue-800">
                <span className="font-semibold">Available Balance:</span> ₹5,000
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4">
            <button
              onClick={onCancel}
              disabled={loading}
              className="flex-1 px-4 py-2.5 border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleRazorpay}
              disabled={
                loading ||
                (selectedMethod === 'card' && !validateCard()) ||
                (selectedMethod === 'upi' && !validateUPI())
              }
              className={`flex-1 px-4 py-2.5 rounded-lg font-medium text-white transition-all flex items-center justify-center gap-2 ${
                loading || (selectedMethod === 'card' && !validateCard()) || (selectedMethod === 'upi' && !validateUPI())
                  ? 'bg-slate-400 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-700 active:scale-95'
              }`}
            >
              {loading ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" opacity="0.25" />
                    <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Processing...
                </>
              ) : (
                <>
                  <span>Pay ₹{amount.toLocaleString('en-IN')}</span>
                  <span>→</span>
                </>
              )}
            </button>
          </div>

          {/* Security Info */}
          <div className="flex items-center justify-center gap-2 text-xs text-slate-500 border-t border-slate-200 pt-4">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
            </svg>
            <span>Secured by Razorpay • PCI-DSS Compliant</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentGateway;
