const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  createSession,
  getMyPersonalSession,
  joinSession,
  approveUser,
  rejectUser,
  leaveSession,
  addItem,
  removeItem,
  getSession,
  checkout,
  toggleConfirmation,
} = require('../controllers/sessionController');

router.post('/', protect, createSession);               // create
router.get('/me/personal', protect, getMyPersonalSession); // current user's personal cart
router.post('/join', protect, joinSession);              // join request
router.post('/:sessionId/approve/:userId', protect, approveUser); // parent approve
router.post('/:sessionId/reject/:userId', protect, rejectUser); // parent reject
router.post('/:sessionId/leave', protect, leaveSession); // member exits group cart
router.post('/:sessionId/item', protect, addItem);       // add item
router.delete('/:sessionId/item/:itemId', protect, removeItem); // remove item
router.get('/:sessionId', protect, getSession);          // details
router.post('/:sessionId/checkout', protect, checkout); // checkout
router.post('/:sessionId/confirm-toggle', protect, toggleConfirmation); // participant confirm toggle
router.put('/:sessionId', protect, require('../controllers/sessionController').updateSession); // generic update
module.exports = router;
