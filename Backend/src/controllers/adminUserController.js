const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const { invalidateAccountCache } = require('../middleware/auth');

const ROLES = ['SUPER_ADMIN', 'ARENA_ADMIN', 'RECEPTIONIST', 'COACH', 'CUSTOMER'];

async function listAdminUsers(req, res) {
  const q = {};
  const role = (req.query.role || '').trim();
  if (role && ROLES.includes(role)) q.role = role;
  const search = (req.query.q || '').trim();
  if (search) {
    q.$or = [
      { email: new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      { name: new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
    ];
  }
  const skip = Math.min(500, Math.max(0, parseInt(req.query.skip, 10) || 0));
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
  const [users, total] = await Promise.all([
    User.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(q),
  ]);
  return res.json({
    users: users.map((u) => User.toPublic(u)),
    total,
  });
}

async function patchAdminUser(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ error: 'Invalid user id' });
  }
  const user = await User.findById(id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const { name, email, role, assignedArenaId, isActive, phone, jobTitle } = req.body;
  if (jobTitle !== undefined) {
    user.jobTitle = String(jobTitle || '').trim();
  }
  if (name != null && String(name).trim()) {
    user.name = String(name).trim();
  }
  if (email != null && String(email).trim()) {
    const nextEmail = String(email).trim().toLowerCase();
    if (nextEmail !== user.email) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        return res.status(400).json({ error: 'Enter a valid email address' });
      }
      if (await User.exists({ email: nextEmail, _id: { $ne: user._id } })) {
        return res.status(409).json({ error: 'Another account already uses this email' });
      }
      user.email = nextEmail;
      // Set by an admin, so treat it as verified — the person signs in with it straight away.
      user.isEmailVerified = true;
    }
  }
  if (phone != null) {
    user.phone = String(phone).trim();
  }
  if (role != null) {
    if (!ROLES.includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    if (String(user._id) === String(req.auth.sub) && role !== user.role) {
      return res.status(400).json({ error: 'Cannot change your own role' });
    }
    user.role = role;
  }
  if (assignedArenaId !== undefined) {
    user.assignedArenaId = assignedArenaId ? String(assignedArenaId) : null;
  }
  if (isActive !== undefined) {
    if (String(user._id) === String(req.auth.sub) && isActive === false) {
      return res.status(400).json({ error: 'Cannot deactivate yourself' });
    }
    user.isActive = Boolean(isActive);
  }
  const roleChanged = user.isModified('role');
  const deactivated = user.isModified('isActive') && user.isActive === false;
  await user.save();
  invalidateAccountCache(user._id);

  // Deactivated users / changed roles must sign in again (refresh tokens carry the old state).
  if (roleChanged || deactivated) {
    await RefreshToken.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }
  return res.json({ user: User.toPublic(user) });
}

async function createAdminUser(req, res) {
  const { name, email, password, role, assignedArenaId, phone } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: 'Name, email, password, and role are required' });
  }

  if (!ROLES.includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      passwordHash,
      role,
      assignedArenaId: assignedArenaId ? String(assignedArenaId) : null,
      phone: phone ? String(phone).trim() : '',
      isActive: true,
      isEmailVerified: true,
    });

    return res.status(201).json({ user: User.toPublic(user) });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    throw err;
  }
}

module.exports = { listAdminUsers, patchAdminUser, createAdminUser };
