const User = require('../models/User');
const Settings = require('../models/Settings');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { sendPasswordResetEmail } = require('../utils/emailService');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res) => {
  const { name, email, password } = req.body;
  try {
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) return res.status(400).json({ message: 'User already exists' });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Public registration always creates 'staff' unless no admin exists yet
    const adminCount = await User.countDocuments({ role: 'admin' });
    const assignedRole = adminCount === 0 ? 'admin' : 'staff';

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: assignedRole,
    });

    if (user) {
      res.status(201).json({
        _id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        token: generateToken(user._id),
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
  const { email, password } = req.body;
  try {
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (user && (await bcrypt.compare(password, user.password))) {
      if (!user.isActive) {
        return res.status(403).json({ message: 'Account is deactivated. Contact administrator.' });
      }
      res.json({
        _id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl || '',
        token: generateToken(user._id),
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
const getProfile = async (req, res) => {
  res.json(req.user);
};

// @desc    Update current user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (req.body.name) {
      user.name = String(req.body.name).trim();
    }

    if (req.body.avatarUrl !== undefined) {
      user.avatarUrl = String(req.body.avatarUrl || '').trim();
    }

    if (req.body.password) {
      if (String(req.body.password).length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters' });
      }
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(req.body.password, salt);
    }

    const updated = await user.save();
    res.json({
      _id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      isActive: updated.isActive,
      avatarUrl: updated.avatarUrl || '',
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all staff/users (Admin)
// @route   GET /api/auth/users
// @access  Private/Admin
const getUsers = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const { role, isActive } = req.query;
    const filter = {};

    if (role && ['admin', 'staff'].includes(role)) {
      filter.role = role;
    }
    if (isActive === 'true' || isActive === 'false') {
      filter.isActive = isActive === 'true';
    }
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const { isPaginated, page, limit, skip } = parsePagination(req.query, 10);

    if (isPaginated) {
      const [total, users, allUsers] = await Promise.all([
        User.countDocuments(filter),
        User.find(filter).select('-password').sort({ createdAt: -1 }).skip(skip).limit(limit),
        User.find({}).select('role isActive'),
      ]);

      let activeUsers = 0;
      let inactiveUsers = 0;
      let adminCount = 0;
      let staffCount = 0;
      allUsers.forEach((u) => {
        if (u.isActive) activeUsers += 1;
        else inactiveUsers += 1;
        if (u.role === 'admin') adminCount += 1;
        else staffCount += 1;
      });

      return res.json({
        data: users,
        pagination: buildPaginationMeta(total, page, limit),
        summary: {
          totalUsers: allUsers.length,
          activeUsers,
          inactiveUsers,
          adminCount,
          staffCount,
        },
      });
    }

    const users = await User.find(filter).select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a user by admin
// @route   POST /api/auth/users
// @access  Private/Admin
const createUserByAdmin = async (req, res) => {
  try {
    const { name, email, password, role = 'staff', avatarUrl = '' } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: ['admin', 'staff'].includes(role) ? role : 'staff',
      avatarUrl: String(avatarUrl || '').trim(),
      isActive: true,
    });

    res.status(201).json({
      _id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl || '',
      isActive: user.isActive,
      createdAt: user.createdAt,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update user role / status / password (Admin)
// @route   PUT /api/auth/users/:id
// @access  Private/Admin
const updateUserByAdmin = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (String(user._id) === String(req.user._id) && req.body.isActive === false) {
      return res.status(400).json({ message: 'You cannot deactivate your own account' });
    }
    if (String(user._id) === String(req.user._id) && req.body.role && req.body.role !== 'admin') {
      return res.status(400).json({ message: 'You cannot change your own admin role' });
    }

    if (req.body.name) user.name = String(req.body.name).trim();
    if (req.body.avatarUrl !== undefined) {
      user.avatarUrl = String(req.body.avatarUrl || '').trim();
    }
    if (req.body.role && ['admin', 'staff'].includes(req.body.role)) {
      user.role = req.body.role;
    }
    if (req.body.isActive !== undefined) {
      user.isActive = Boolean(req.body.isActive);
    }
    if (req.body.password) {
      if (String(req.body.password).length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters' });
      }
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(req.body.password, salt);
    }

    const updated = await user.save();
    res.json({
      _id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      avatarUrl: updated.avatarUrl || '',
      isActive: updated.isActive,
      createdAt: updated.createdAt,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Request password reset (code + link)
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const user = await User.findOne({ email });
    if (!user || !user.isActive) {
      return res.json({
        message: 'If an active account with that email exists, password reset instructions have been sent.',
      });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const rawCode = String(crypto.randomInt(100000, 1000000));
    const expiresMinutes = 15;

    user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetPasswordCode = crypto.createHash('sha256').update(rawCode).digest('hex');
    user.resetPasswordExpire = new Date(Date.now() + expiresMinutes * 60 * 1000);
    await user.save();

    const clientOrigin = String(req.headers.origin || process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const resetUrl = `${clientOrigin}/reset-password/${rawToken}`;
    const settings = await Settings.findOne().lean();
    const pharmacyName = settings?.pharmacyName || 'Pharmacy POS';

    const emailResult = await sendPasswordResetEmail({
      email: user.email,
      name: user.name,
      resetUrl,
      resetCode: rawCode,
      pharmacyName,
      expiresMinutes,
    });

    if (emailResult.success) {
      return res.json({
        message: 'Password reset code and link have been sent to your email.',
        emailSent: true,
        expiresInMinutes: expiresMinutes,
      });
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Password Reset DEV] email=${user.email} code=${rawCode} link=${resetUrl}`);
      return res.json({
        message: 'Email service is not configured locally. Use the verification code or reset link below (dev mode).',
        emailSent: false,
        deliveryMode: 'dev-preview',
        devResetCode: rawCode,
        devResetToken: rawToken,
        expiresInMinutes: expiresMinutes,
      });
    }

    return res.status(503).json({
      message: 'Password reset email could not be sent right now. Please contact your pharmacy administrator.',
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Reset password using token or email + 6-digit code
// @route   POST /api/auth/reset-password
// @route   POST /api/auth/reset-password/:token
// @access  Public
const resetPassword = async (req, res) => {
  try {
    const token = String(req.params?.token || req.body?.token || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const password = String(req.body?.password || '');

    if (!password || password.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    const now = new Date();
    let user = null;

    if (token) {
      const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
      user = await User.findOne({
        resetPasswordToken: hashedToken,
        resetPasswordExpire: { $gt: now },
      }).select('+resetPasswordToken +resetPasswordCode +resetPasswordExpire');
    } else if (email && code) {
      const hashedCode = crypto.createHash('sha256').update(code).digest('hex');
      user = await User.findOne({
        email,
        resetPasswordCode: hashedCode,
        resetPasswordExpire: { $gt: now },
      }).select('+resetPasswordToken +resetPasswordCode +resetPasswordExpire');
    } else {
      return res.status(400).json({
        message: 'Please provide a reset token or your email and 6-digit verification code',
      });
    }

    if (!user || !user.isActive) {
      return res.status(400).json({
        message: 'Reset code or link is invalid or has expired. Please request a new one.',
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordCode = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    res.json({
      message: 'Password has been reset successfully. You can now sign in with your new password.',
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  registerUser,
  loginUser,
  getProfile,
  updateProfile,
  getUsers,
  createUserByAdmin,
  updateUserByAdmin,
  forgotPassword,
  resetPassword,
};
