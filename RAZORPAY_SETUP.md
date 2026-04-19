# 💳 Razorpay Integration Guide for ShopMind

## What is Razorpay?

Razorpay is India's leading payment gateway that allows businesses to accept online payments. **It's FREE to integrate and test**, you only pay transaction fees when processing real payments.

## 🚀 Quick Setup (5 minutes)

### Step 1: Create Razorpay Account

1. Go to [https://razorpay.com/](https://razorpay.com/)
2. Click **Sign Up** (it's completely FREE)
3. Complete the registration with your email
4. You'll get instant access to **Test Mode** (no business verification needed)

### Step 2: Get Your API Keys

1. Login to [Razorpay Dashboard](https://dashboard.razorpay.com/)
2. Make sure you're in **Test Mode** (toggle at top of dashboard)
3. Go to **Settings** → **API Keys** → **Generate Test Key**
4. You'll see:
   - **Key ID**: Starts with `rzp_test_...`
   - **Key Secret**: Click "Show" to reveal it

### Step 3: Configure Backend

1. Open `backend/.env` file
2. Add your Razorpay credentials:

```env
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=yyyyyyyyyyyyyyyyyyy
```

### Step 4: Restart Backend Server

```bash
cd backend
npm start
```

### Step 5: Test the Payment

1. Start your frontend (`npm run dev` from root)
2. Add items to cart and click **Finalize & Complete Order**
3. Payment modal will open with Razorpay checkout
4. Use **test credentials** (Razorpay provides them in test mode):
   - **Test Card**: 4111 1111 1111 1111
   - **Expiry**: Any future date (e.g., 12/28)
   - **CVV**: Any 3 digits (e.g., 123)
   - **Test UPI**: success@razorpay

## ✅ What's Included

### Backend Features

- ✅ Razorpay order creation endpoint
- ✅ Payment signature verification (security)
- ✅ Error handling and validation
- ✅ User authentication required
- ✅ Environment-based configuration

### Frontend Features

- ✅ Professional payment modal UI
- ✅ Multiple payment methods (UPI, Card, Wallet)
- ✅ Real-time payment verification
- ✅ Loading states and error messages
- ✅ Razorpay SDK integration
- ✅ Responsive design

## 🧪 Testing Cards (Test Mode)

Razorpay provides free test cards:

| Card Number         | Result               |
| ------------------- | -------------------- |
| 4111 1111 1111 1111 | Success              |
| 4012 8888 8888 1881 | Success              |
| 5555 5555 5555 4444 | Success (Mastercard) |

**For failures testing:**

- Card: 4000 0000 0000 0002 (Declined)

**Test UPI IDs:**

- `success@razorpay` → Success
- `failure@razorpay` → Failure

## 📁 File Structure

```
backend/
├── controllers/
│   └── paymentController.js    # Order creation & verification
├── routes/
│   └── paymentRoutes.js        # /api/payments endpoints
└── .env                        # Add RAZORPAY_KEY_ID & SECRET here

src/
├── components/
│   └── PaymentGateway.tsx      # Razorpay checkout UI
└── services/
    └── api.ts                  # Payment API calls
```

## 🔒 Security Features

1. **Server-side order creation**: Orders created on backend prevent tampering
2. **Payment signature verification**: Every payment is verified using HMAC SHA256
3. **Protected routes**: All payment endpoints require authentication
4. **Environment variables**: Secrets never exposed to frontend

## 💰 Pricing (After Going Live)

**Test Mode**: 100% FREE forever
**Live Mode**:

- Transaction Fee: ~2% per transaction
- No setup fees, no annual fees
- Pay only when you receive payments

## 🚀 Going Live (Production)

When ready for real payments:

1. Complete KYC verification on Razorpay Dashboard
2. Switch to **Live Mode** in dashboard
3. Generate **Live API Keys** (start with `rzp_live_...`)
4. Update `.env` with live keys
5. Test with small real transaction
6. You're ready to accept real payments!

## 🐛 Troubleshooting

### "Razorpay is not configured on server"

- Check if RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are in `backend/.env`
- Restart backend server after adding keys

### Payment modal doesn't open

- Check browser console for errors
- Ensure Razorpay script loaded (check Network tab)
- Verify backend is running and API returns orderId

### Payment succeeds but verification fails

- Check RAZORPAY_KEY_SECRET is correct
- Ensure no extra spaces in .env file
- Check backend console for verification errors

## 📞 Support

- [Razorpay Documentation](https://razorpay.com/docs/)
- [Razorpay Support](https://razorpay.com/support/)
- [Test Credentials](https://razorpay.com/docs/payments/payments/test-card-details/)

## ✨ Ready to Test!

Your payment gateway is fully configured! Just add the API keys and start testing. No credit card required for testing! 🎉
