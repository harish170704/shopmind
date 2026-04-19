const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String },
  category: { type: String, default: 'General' },
  minPrice: { type: Number, required: true, min: 1 },
  maxPrice: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true },
  stock: { type: Number, default: 0 },
  imageUrl: { type: String },
  sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

productSchema.pre('validate', function (next) {
  if (typeof this.maxPrice !== 'number' && typeof this.price === 'number') {
    this.maxPrice = this.price;
  }

  if (typeof this.minPrice !== 'number' && typeof this.maxPrice === 'number') {
    this.minPrice = Math.max(1, Math.round(this.maxPrice * 0.8));
  }

  if (typeof this.maxPrice === 'number') {
    this.price = this.maxPrice;
  }

  if (typeof this.minPrice === 'number' && typeof this.maxPrice === 'number' && this.minPrice >= this.maxPrice) {
    return next(new Error('minPrice must be less than maxPrice'));
  }

  return next();
});

module.exports = mongoose.model('Product', productSchema);
