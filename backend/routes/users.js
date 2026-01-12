const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');

// Get all users (for contacts)
router.get('/', auth, async (req, res) => {
    try {
        const [users] = await pool.query(
            'SELECT id, username, email, phone, avatar, status, is_online, last_seen FROM users WHERE id != ?',
            [req.user.id]
        );

        res.json({
            success: true,
            users
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Search users
router.get('/search', auth, async (req, res) => {
    try {
        const { query } = req.query;
        
        const [users] = await pool.query(
            `SELECT id, username, email, phone, avatar, status, is_online 
             FROM users 
             WHERE (username LIKE ? OR phone LIKE ?) AND id != ?`,
            [`%${query}%`, `%${query}%`, req.user.id]
        );

        res.json({
            success: true,
            users
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Update profile
router.put('/profile', auth, async (req, res) => {
    try {
        const { username, status, avatar } = req.body;

        await pool.query(
            'UPDATE users SET username = ?, status = ?, avatar = ? WHERE id = ?',
            [username, status, avatar, req.user.id]
        );

        res.json({
            success: true,
            message: 'Profile updated successfully'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

module.exports = router;