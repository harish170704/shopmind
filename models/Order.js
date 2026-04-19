const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, default: 1 },
  price: { type: Number, required: true },
  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
});

const orderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  customerName: { type: String },
  cartId: { type: mongoose.Schema.Types.ObjectId, ref: 'CartSession' },
  items: [cartItemSchema],
  totalAmount: { type: Number, required: true },
  timestamp: { type: Number, default: Date.now },
  status: { type: String, default: 'PENDING' },
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
