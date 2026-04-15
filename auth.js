const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./db');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key_for_dev';

const protect = (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;
      next();
    } catch (error) {
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }
};

const adminOnly = (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        return res.status(403).json({ message: 'Forbidden: Admin access required.' });
    }
};

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
router.post('/register', async (req, res) => {
    const { first_name, last_name, email, password } = req.body;
    let { username } = req.body;

    // Generate username from names if not provided
    if (!username && first_name && last_name) {
        username = (first_name + last_name).toLowerCase().replace(/\s/g, '');
    }

    if (!username || !email || !password) {
        return res.status(400).json({ message: 'Please provide username, email, and password.' });
    }

    try {
        const [users] = await db.execute('SELECT id FROM users WHERE username = ? OR email = ?', [username, email]);
        if (users.length > 0) {
            return res.status(400).json({ message: 'User with that username or email already exists.' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const [result] = await db.execute(
            'INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
            [username, email, hashedPassword, 'employee']
        );

        // Create employee record linked to the user
        if (first_name && last_name) {
            await db.execute(
                'INSERT INTO employees (user_id, first_name, last_name, email) VALUES (?, ?, ?, ?)',
                [result.insertId, first_name, last_name, email]
            );
        }

        res.status(201).json({ success: true, message: 'User registered successfully.', userId: result.insertId });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error during registration.' });
    }
});

// @route   POST /api/auth/login
// @desc    Authenticate user and get token
// @access  Public
router.post('/login', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: 'Please provide username and password.' });
    }

    try {
        // Allow login via username or email
        const [users] = await db.execute('SELECT * FROM users WHERE username = ? OR email = ?', [username, username]);
        if (users.length === 0) {
            return res.status(401).json({ message: 'Invalid credentials.' });
        }
        const user = users[0];

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials.' });
        }

        const payload = { userId: user.id, role: user.role };
        const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });

        res.json({ success: true, message: 'Login successful.', token: `Bearer ${token}`, role: user.role });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error during login.' });
    }
});

// @route   POST /api/auth/forgot-password
// @desc    Request a password reset link
// @access  Public
router.post('/forgot-password', async (req, res) => {
    const { email } = req.body;
    if (!email) {
        return res.status(400).json({ message: 'Please provide an email address.' });
    }

    try {
        const [users] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length === 0) {
            return res.status(200).json({ message: 'If a user with that email exists, a password reset link has been sent.' });
        }
        const user = users[0];

        const resetToken = crypto.randomBytes(20).toString('hex');
        const passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
        const passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

        await db.execute('UPDATE users SET reset_token = ?, reset_token_expires = ? WHERE id = ?', [passwordResetToken, passwordResetExpires, user.id]);

        // In a real app, you would email a link like `http://your-frontend.com/reset-password?token=${resetToken}`
        // For this example, we send the token in the response for easy testing.
        console.log(`Password Reset Token for ${user.email}: ${resetToken}`);
        res.status(200).json({ message: 'Password reset token generated. In a real app, this would be emailed.', resetToken });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error.' });
    }
});

// @route   PUT /api/auth/reset-password/:token
// @desc    Reset password using token
// @access  Public
router.put('/reset-password/:token', async (req, res) => {
    const passwordResetToken = crypto.createHash('sha256').update(req.params.token).digest('hex');
    const { password } = req.body;

    if (!password) {
        return res.status(400).json({ message: 'Please provide a new password.' });
    }

    try {
        const [users] = await db.execute('SELECT * FROM users WHERE reset_token = ? AND reset_token_expires > ?', [passwordResetToken, new Date()]);

        if (users.length === 0) {
            return res.status(400).json({ message: 'Invalid or expired token.' });
        }
        const user = users[0];

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        await db.execute('UPDATE users SET password = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ?', [hashedPassword, user.id]);

        res.status(200).json({ message: 'Password has been reset successfully.' });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error.' });
    }
});

// @route   GET /api/auth/me
// @desc    Get current user info
router.get('/me', protect, async (req, res) => {
    try {
        const [users] = await db.execute('SELECT id, username, email, role FROM users WHERE id = ?', [req.user.userId]);
        if (users.length === 0) return res.status(404).json({ message: 'User not found' });
        res.json({ success: true, role: users[0].role, user: users[0] });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   GET /api/auth/employees
// @desc    Get list of employees
router.get('/employees', protect, async (req, res) => {
    try {
        const [employees] = await db.execute('SELECT id, first_name, last_name FROM employees');
        res.json({ success: true, employees });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   GET /api/auth/logs
// @desc    Get activity logs (Admin)
router.get('/logs', protect, adminOnly, async (req, res) => {
    try {
        const [logs] = await db.execute(`
            SELECT l.*, u.username 
            FROM activity_logs l 
            LEFT JOIN users u ON l.user_id = u.id 
            ORDER BY l.timestamp DESC LIMIT 50
        `);
        res.json({ success: true, logs });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   GET /api/auth/profile
// @desc    Get user profile
router.get('/profile', protect, async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT u.email, e.first_name, e.last_name 
            FROM users u 
            LEFT JOIN employees e ON u.id = e.user_id 
            WHERE u.id = ?
        `, [req.user.userId]);
        
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'User not found' });
        
        res.json({ success: true, user: rows[0] });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   POST /api/auth/profile
// @desc    Update user profile
router.post('/profile', protect, async (req, res) => {
    const { first_name, last_name, email, password } = req.body;
    const userId = req.user.userId;
    
    try {
        if (email) await db.execute('UPDATE users SET email = ? WHERE id = ?', [email, userId]);
        if (password) {
             const salt = await bcrypt.genSalt(10);
             const hashedPassword = await bcrypt.hash(password, salt);
             await db.execute('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);
        }
        if (first_name && last_name) {
            await db.execute('UPDATE employees SET first_name = ?, last_name = ? WHERE user_id = ?', [first_name, last_name, userId]);
        }
        res.json({ success: true, message: 'Profile updated' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = { router, protect, adminOnly };