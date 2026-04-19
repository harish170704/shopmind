const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, default: 1 },
  price: { type: Number, required: true },
  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
});

const participantSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  approved: { type: Boolean, default: false },
  hasConfirmed: { type: Boolean, default: false },
});

const cartSessionSchema = new mongoose.Schema({
  sessionCode: { type: String, required: true, unique: true },
  mode: { type: String, enum: ['GROUP', 'PERSONAL'], default: 'GROUP' },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  participants: [participantSchema],
  items: [cartItemSchema],
  locked: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('CartSession', cartSessionSchema);
