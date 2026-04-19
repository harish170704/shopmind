const Product = require('../models/Product');

exports.createProduct = async (req, res) => {
  const { name, description, category, minPrice, maxPrice, stock, imageUrl } = req.body;
  try {
    if (!req.user || req.user.role !== 'SELLER') {
      return res.status(403).json({ message: 'Only sellers can create products' });
    }

    const parsedMin = Number(minPrice);
    const parsedMax = Number(maxPrice);

    if (!name || !Number.isFinite(parsedMin) || !Number.isFinite(parsedMax)) {
      return res.status(400).json({ message: 'Name, minPrice and maxPrice are required' });
    }

    if (parsedMin <= 0 || parsedMax <= 0) {
      return res.status(400).json({ message: 'minPrice and maxPrice must be greater than 0' });
    }

    if (parsedMin >= parsedMax) {
      return res.status(400).json({ message: 'minPrice must be less than maxPrice' });
    }

    const prod = await Product.create({
      name,
      description,
      category: category || 'General',
      minPrice: parsedMin,
      maxPrice: parsedMax,
      price: parsedMax,
      stock: typeof stock === 'number' ? stock : 0,
      imageUrl,
      sellerId: req.user._id,
    });
    res.status(201).json(prod);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getProducts = async (req, res) => {
  try {
    const prods = await Product.find();
    res.json(prods);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// update product (seller only)
exports.updateProduct = async (req, res) => {
  const { id } = req.params;
  const updates = req.body;
  try {
    if (!req.user || req.user.role !== 'SELLER') {
      return res.status(403).json({ message: 'Only sellers can update products' });
    }

    const existing = await Product.findById(id);
    if (!existing) return res.status(404).json({ message: 'Product not found' });

    if (existing.sellerId && existing.sellerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only update your own products' });
    }

    const allowed = {
      name: updates.name,
      description: updates.description,
      category: updates.category,
      minPrice: updates.minPrice,
      maxPrice: updates.maxPrice,
      stock: updates.stock,
      imageUrl: updates.imageUrl,
    };

    if (typeof allowed.minPrice !== 'undefined' || typeof allowed.maxPrice !== 'undefined') {
      const nextMin = Number(typeof allowed.minPrice !== 'undefined' ? allowed.minPrice : existing.minPrice);
      const nextMax = Number(typeof allowed.maxPrice !== 'undefined' ? allowed.maxPrice : existing.maxPrice);

      if (!Number.isFinite(nextMin) || !Number.isFinite(nextMax) || nextMin <= 0 || nextMax <= 0 || nextMin >= nextMax) {
        return res.status(400).json({ message: 'Valid minPrice/maxPrice required, and minPrice must be less than maxPrice' });
      }

      allowed.minPrice = nextMin;
      allowed.maxPrice = nextMax;
      allowed.price = nextMax;
    }

    const prod = await Product.findByIdAndUpdate(id, allowed, { new: true, runValidators: true });
    if (!prod) return res.status(404).json({ message: 'Product not found' });
    res.json(prod);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// delete product (seller only)
exports.deleteProduct = async (req, res) => {
  const { id } = req.params;
  try {
    if (!req.user || req.user.role !== 'SELLER') {
      return res.status(403).json({ message: 'Only sellers can delete products' });
    }

    const existing = await Product.findById(id);
    if (!existing) return res.status(404).json({ message: 'Product not found' });

    if (existing.sellerId && existing.sellerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only delete your own products' });
    }

    const prod = await Product.findByIdAndDelete(id);
    if (!prod) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
