const CartSession = require('../models/CartSession');
const User = require('../models/User');
const { nanoid } = require('nanoid');

const SESSION_POPULATE_PATHS = [
  { path: 'participants.user', select: 'name email' },
  { path: 'items.product' },
  { path: 'items.addedBy', select: 'name email' },
];

const getSessionId = (sessionOrId) => {
  if (!sessionOrId) return '';
  if (typeof sessionOrId === 'string') return sessionOrId;
  if (sessionOrId._id) return String(sessionOrId._id);
  return String(sessionOrId);
};

const populateSession = async (sessionOrId) => {
  const sessionId = getSessionId(sessionOrId);
  if (!sessionId) return null;
  const session = await CartSession.findById(sessionId);
  if (!session) return null;
  return CartSession.populate(session, SESSION_POPULATE_PATHS);
};

const toId = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
};

// parent creates session
exports.createSession = async (req, res) => {
  const parentId = req.user._id;
  const mode = req.body?.mode === 'PERSONAL' ? 'PERSONAL' : 'GROUP';
  try {
    if (mode === 'PERSONAL') {
      const existingPersonal = await CartSession.findOne({
        parent: parentId,
        mode: 'PERSONAL',
        locked: false,
      })
        .populate('participants.user', 'name email')
        .populate('items.product')
        .populate('items.addedBy', 'name email');

      if (existingPersonal) {
        return res.status(200).json(existingPersonal);
      }
    }

    const sessionCode = nanoid(8).toUpperCase();
    const session = await CartSession.create({
      sessionCode,
      mode,
      parent: parentId,
      participants: [{ user: parentId, approved: true }],
      items: [],
    });
    res.status(201).json(session);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getMyPersonalSession = async (req, res) => {
  try {
    const session = await CartSession.findOne({
      parent: req.user._id,
      mode: 'PERSONAL',
      locked: false,
    })
      .populate('participants.user', 'name email')
      .populate('items.product')
      .populate('items.addedBy', 'name email');

    if (!session) {
      return res.status(404).json({ message: 'Personal session not found' });
    }

    return res.json(session);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// join request
exports.joinSession = async (req, res) => {
  if (!req.user?._id) {
    return res.status(401).json({ message: 'Not authorized' });
  }

  const rawCode = req.body?.sessionCode || req.body?.code || '';
  const sessionCode = String(rawCode).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const userId = req.user._id;
  try {
    if (!sessionCode) {
      return res.status(400).json({ message: 'Session code is required' });
    }

    const session = await CartSession.findOne({ sessionCode });
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.mode !== 'GROUP') {
      return res.status(400).json({ message: 'Only group sessions can be joined' });
    }
    if (session.locked) return res.status(400).json({ message: 'Session is already locked' });
    // cannot rejoin
    if (session.participants.some(p => toId(p.user) === toId(userId))) {
      const populatedExisting = await populateSession(session._id);
      return res.json(populatedExisting);
    }

    const requester = await User.findById(userId).select('_id name email');
    if (!requester) {
      return res.status(404).json({ message: 'Requesting user not found' });
    }

    session.participants.push({ user: userId, approved: false });
    await session.save();
    // return updated session to client
    const populated = await populateSession(session._id);
    res.json(populated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err?.message || 'Server error' });
  }
};

// approve user
exports.approveUser = async (req, res) => {
  const { sessionId, userId } = req.params;
  try {
    const session = await CartSession.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.parent.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only parent can approve' });
    }
    const participant = session.participants.find(p => toId(p.user) === String(userId));
    if (!participant) return res.status(404).json({ message: 'Participant not found' });
    participant.approved = true;
    await session.save();
    const populated = await populateSession(session._id);
    res.json(populated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// reject user request (parent only)
exports.rejectUser = async (req, res) => {
  const { sessionId, userId } = req.params;
  try {
    const session = await CartSession.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.parent.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only parent can reject' });
    }

    session.participants = session.participants.filter((participant) => toId(participant.user) !== String(userId));
    await session.save();

    const populated = await populateSession(session._id);
    res.json(populated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// leave group session (for non-parent members)
exports.leaveSession = async (req, res) => {
  const { sessionId } = req.params;
  const userId = toId(req.user._id);
  try {
    const session = await CartSession.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.mode !== 'GROUP') return res.status(400).json({ message: 'Only group sessions can be left' });

    const parentId = toId(session.parent);
    if (parentId === userId) {
      return res.status(400).json({ message: 'Group creator cannot leave. Creator can checkout to close session.' });
    }

    const beforeCount = session.participants.length;
    session.participants = session.participants.filter((participant) => toId(participant.user) !== userId);

    if (session.participants.length === beforeCount) {
      return res.status(404).json({ message: 'You are not a member of this group session' });
    }

    await session.save();
    const populated = await populateSession(session._id);
    return res.json({ message: 'Left group cart successfully', session: populated });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// add item by approved user
exports.addItem = async (req, res) => {
  const { sessionId } = req.params;
  const { productId, quantity, price } = req.body;
  try {
    const session = await CartSession.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.locked) return res.status(400).json({ message: 'Session locked' });
    const participant = session.participants.find(p => p.user.toString() === req.user._id.toString());
    if (!participant || !participant.approved) {
      return res.status(403).json({ message: 'Not approved to add items' });
    }
    session.items.push({ product: productId, quantity, price, addedBy: req.user._id });
    await session.save();
    const populated = await populateSession(session._id);
    res.json(populated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// remove item by approved user
exports.removeItem = async (req, res) => {
  const { sessionId, itemId } = req.params;
  try {
    const session = await CartSession.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.locked) return res.status(400).json({ message: 'Session locked' });

    const participant = session.participants.find(p => p.user.toString() === req.user._id.toString());
    if (!participant || !participant.approved) {
      return res.status(403).json({ message: 'Not approved to remove items' });
    }

    const beforeCount = session.items.length;
    session.items = session.items.filter((item) => toId(item._id) !== String(itemId));
    if (session.items.length === beforeCount) {
      return res.status(404).json({ message: 'Item not found in cart' });
    }

    await session.save();
    const populated = await populateSession(session._id);
    res.json(populated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// get details
exports.getSession = async (req, res) => {
  const { sessionId } = req.params;
  try {
    const session = await CartSession.findById(sessionId)
      .populate('participants.user', 'name email')
      .populate('items.product')
      .populate('items.addedBy', 'name email');
    if (!session) return res.status(404).json({ message: 'Session not found' });
    res.json(session);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// generic update (used by frontend to patch entire session)
exports.updateSession = async (req, res) => {
  const { sessionId } = req.params;
  try {
    const session = await CartSession.findByIdAndUpdate(sessionId, req.body, { new: true })
      .populate('participants.user', 'name email')
      .populate('items.product')
      .populate('items.addedBy', 'name email');
    if (!session) return res.status(404).json({ message: 'Session not found' });
    res.json(session);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.toggleConfirmation = async (req, res) => {
  const { sessionId } = req.params;
  const userId = toId(req.user?._id);

  try {
    const session = await CartSession.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.locked) return res.status(400).json({ message: 'Session is already locked' });

    const participant = session.participants.find((p) => toId(p.user) === userId);
    if (!participant) return res.status(403).json({ message: 'You are not a participant in this session' });
    if (!participant.approved) return res.status(403).json({ message: 'You are not approved yet' });

    participant.hasConfirmed = !participant.hasConfirmed;
    await session.save();

    const populated = await populateSession(session._id);
    return res.json(populated);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// checkout by parent
exports.checkout = async (req, res) => {
  const { sessionId } = req.params;
  try {
    const session = await CartSession.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.parent.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only parent can checkout' });
    }
    session.locked = true;
    await session.save();
    res.json({ message: 'Checked out', session });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
