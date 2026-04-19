const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { createOrder, getOrdersByUser, getAllOrders } = require('../controllers/orderController');

router.post('/', protect, createOrder);
router.get('/user/:userId', protect, getOrdersByUser);
router.get('/', protect, getAllOrders);

module.exports = router;
