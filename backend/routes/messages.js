const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');

// Get chat history between two users
router.get('/chat/:userId', auth, async (req, res) => {
    try {
        const { userId } = req.params;
        const currentUserId = req.user.id;

        const [messages] = await pool.query(
            `SELECT m.*, u.username as sender_name, u.avatar as sender_avatar
             FROM messages m
             JOIN users u ON m.sender_id = u.id
             WHERE (m.sender_id = ? AND m.receiver_id = ?)
                OR (m.sender_id = ? AND m.receiver_id = ?)
             ORDER BY m.created_at ASC`,
            [currentUserId, userId, userId, currentUserId]
        );

        // Mark messages as read
        await pool.query(
            `UPDATE messages SET is_read = TRUE 
             WHERE sender_id = ? AND receiver_id = ? AND is_read = FALSE`,
            [userId, currentUserId]
        );

        res.json({
            success: true,
            messages
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Get recent chats (last message with each user)
router.get('/recent', auth, async (req, res) => {
    try {
        const userId = req.user.id;

        const [chats] = await pool.query(
            `SELECT 
                u.id, u.username, u.avatar, u.is_online, u.last_seen,
                m.message as last_message, 
                m.created_at as last_message_time,
                m.message_type,
                (SELECT COUNT(*) FROM messages 
                 WHERE sender_id = u.id AND receiver_id = ? AND is_read = FALSE) as unread_count
             FROM users u
             INNER JOIN messages m ON (
                 (m.sender_id = u.id AND m.receiver_id = ?) OR
                 (m.sender_id = ? AND m.receiver_id = u.id)
             )
             WHERE u.id != ?
             AND m.created_at = (
                 SELECT MAX(created_at) FROM messages
                 WHERE (sender_id = u.id AND receiver_id = ?)
                    OR (sender_id = ? AND receiver_id = u.id)
             )
             ORDER BY m.created_at DESC`,
            [userId, userId, userId, userId, userId, userId]
        );

        res.json({
            success: true,
            chats
        });
    } catch (error) {
        console.error('Recent chats error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Get call history
router.get('/calls', auth, async (req, res) => {
    try {
        const userId = req.user.id;

        const [calls] = await pool.query(
            `SELECT c.*, 
                caller.username as caller_name, caller.avatar as caller_avatar,
                receiver.username as receiver_name, receiver.avatar as receiver_avatar
             FROM calls c
             JOIN users caller ON c.caller_id = caller.id
             JOIN users receiver ON c.receiver_id = receiver.id
             WHERE c.caller_id = ? OR c.receiver_id = ?
             ORDER BY c.started_at DESC`,
            [userId, userId]
        );

        res.json({
            success: true,
            calls
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

module.exports = router;