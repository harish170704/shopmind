const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  role: { type: String, enum: ['USER', 'SELLER'], default: 'USER' },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true },
  // seller-specific fields
  businessName: { type: String },
  taxId: { type: String },
  category: { type: String },
  address: { type: String },
  phoneNumber: { type: String },
  // user-specific field
  fullName: { type: String },
}, { timestamps: true });

// hash password before save
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
