// not much needed here since parent check is in controller
exports.onlyParent = (req, res, next) => {
  if (!req.session || !req.session.parent) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  if (req.user._id.toString() !== req.session.parent.toString()) {
    return res.status(403).json({ message: 'Only parent can perform this action' });
  }
  next();
};
