const jwt = require('jsonwebtoken');
const User = require('../models/User');
const dotenv = require('dotenv');

dotenv.config();

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRY || '30d',
  });
};

exports.register = async (req, res) => {
  const { name, email, password, role, businessName, taxId, category, address, phoneNumber, fullName } = req.body;
  try {
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: 'User already exists' });
    }
    const user = await User.create({
      name,
      email,
      password,
      role: role || 'USER',
      businessName,
      taxId,
      category,
      address,
      phoneNumber,
      fullName,
    });
    res.status(201).json({
      _id: user._id,
      name: user.name,
      role: user.role,
      email: user.email,
      businessName: user.businessName,
      taxId: user.taxId,
      category: user.category,
      address: user.address,
      phoneNumber: user.phoneNumber,
      fullName: user.fullName,
      token: generateToken(user._id),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });
    if (user && (await user.matchPassword(password))) {
      res.json({
        _id: user._id,
        name: user.name,
        role: user.role,
        email: user.email,
        businessName: user.businessName,
        taxId: user.taxId,
        category: user.category,
        address: user.address,
        phoneNumber: user.phoneNumber,
        fullName: user.fullName,
        token: generateToken(user._id),
      });
    } else {
      res.status(401).json({ message: 'Invalid credentials' });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
