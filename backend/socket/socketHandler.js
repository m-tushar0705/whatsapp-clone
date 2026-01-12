const pool = require('../config/db');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// Store online users
const onlineUsers = new Map();
// Store active calls
const activeCalls = new Map();

const socketHandler = (io) => {
    // Middleware for authentication
    io.use((socket, next) => {
        const token = socket.handshake.auth.token;
        if (!token) {
            return next(new Error('Authentication error'));
        }
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            socket.user = decoded;
            next();
        } catch (err) {
            next(new Error('Authentication error'));
        }
    });

    io.on('connection', (socket) => {
        console.log(`✅ User connected: ${socket.user.username} (${socket.id})`);
        
        // Add user to online users
        onlineUsers.set(socket.user.id, {
            socketId: socket.id,
            username: socket.user.username
        });

        // Update user online status in database
        pool.query(
            'UPDATE users SET is_online = TRUE WHERE id = ?',
            [socket.user.id]
        );

        // Broadcast online status to all users
        io.emit('user_online', {
            userId: socket.user.id,
            isOnline: true
        });

        // Send current online users list
        socket.emit('online_users', Array.from(onlineUsers.keys()));

        // ========================
        // MESSAGING EVENTS
        // ========================

        // Send private message
        socket.on('send_message', async (data) => {
            try {
                const { receiverId, message, messageType = 'text', fileUrl = null } = data;

                // Save message to database
                const [result] = await pool.query(
                    `INSERT INTO messages (sender_id, receiver_id, message, message_type, file_url)
                     VALUES (?, ?, ?, ?, ?)`,
                    [socket.user.id, receiverId, message, messageType, fileUrl]
                );

                const messageData = {
                    id: result.insertId,
                    senderId: socket.user.id,
                    senderName: socket.user.username,
                    receiverId,
                    message,
                    messageType,
                    fileUrl,
                    createdAt: new Date(),
                    isRead: false
                };

                // Send to receiver if online
                const receiverSocket = onlineUsers.get(parseInt(receiverId));
                if (receiverSocket) {
                    io.to(receiverSocket.socketId).emit('receive_message', messageData);
                    
                    // Update delivery status
                    await pool.query(
                        'UPDATE messages SET is_delivered = TRUE WHERE id = ?',
                        [result.insertId]
                    );
                    messageData.isDelivered = true;
                }

                // Confirm to sender
                socket.emit('message_sent', messageData);

            } catch (error) {
                console.error('Send message error:', error);
                socket.emit('error', { message: 'Failed to send message' });
            }
        });

        // Typing indicator
        socket.on('typing_start', (data) => {
            const { receiverId } = data;
            const receiverSocket = onlineUsers.get(parseInt(receiverId));
            if (receiverSocket) {
                io.to(receiverSocket.socketId).emit('user_typing', {
                    userId: socket.user.id,
                    username: socket.user.username
                });
            }
        });

        socket.on('typing_stop', (data) => {
            const { receiverId } = data;
            const receiverSocket = onlineUsers.get(parseInt(receiverId));
            if (receiverSocket) {
                io.to(receiverSocket.socketId).emit('user_stopped_typing', {
                    userId: socket.user.id
                });
            }
        });

        // Mark messages as read
        socket.on('mark_read', async (data) => {
            const { senderId } = data;
            
            await pool.query(
                `UPDATE messages SET is_read = TRUE 
                 WHERE sender_id = ? AND receiver_id = ? AND is_read = FALSE`,
                [senderId, socket.user.id]
            );

            const senderSocket = onlineUsers.get(parseInt(senderId));
            if (senderSocket) {
                io.to(senderSocket.socketId).emit('messages_read', {
                    readBy: socket.user.id
                });
            }
        });

        // ========================
        // VIDEO/AUDIO CALL EVENTS
        // ========================

        // Initiate call
        socket.on('call_user', async (data) => {
            const { receiverId, callType, offer } = data;
            
            const receiverSocket = onlineUsers.get(parseInt(receiverId));
            
            if (!receiverSocket) {
                socket.emit('call_error', { message: 'User is offline' });
                return;
            }

            // Save call to database
            const [result] = await pool.query(
                `INSERT INTO calls (caller_id, receiver_id, call_type) VALUES (?, ?, ?)`,
                [socket.user.id, receiverId, callType]
            );

            // Store active call
            activeCalls.set(result.insertId, {
                callerId: socket.user.id,
                receiverId: parseInt(receiverId),
                callType,
                startTime: new Date()
            });

            // Send call to receiver
            io.to(receiverSocket.socketId).emit('incoming_call', {
                callId: result.insertId,
                callerId: socket.user.id,
                callerName: socket.user.username,
                callType,
                offer
            });

            socket.emit('call_initiated', { callId: result.insertId });
        });

        // Answer call
        socket.on('answer_call', async (data) => {
            const { callId, callerId, answer } = data;
            
            const callerSocket = onlineUsers.get(parseInt(callerId));
            if (callerSocket) {
                io.to(callerSocket.socketId).emit('call_answered', {
                    callId,
                    answer
                });
            }

            // Update call status
            await pool.query(
                `UPDATE calls SET call_status = 'answered' WHERE id = ?`,
                [callId]
            );
        });

        // Reject call
        socket.on('reject_call', async (data) => {
            const { callId, callerId } = data;
            
            const callerSocket = onlineUsers.get(parseInt(callerId));
            if (callerSocket) {
                io.to(callerSocket.socketId).emit('call_rejected', { callId });
            }

            await pool.query(
                `UPDATE calls SET call_status = 'rejected' WHERE id = ?`,
                [callId]
            );

            activeCalls.delete(callId);
        });

        // End call
        socket.on('end_call', async (data) => {
            const { callId, receiverId } = data;
            
            const activeCall = activeCalls.get(callId);
            if (activeCall) {
                const duration = Math.floor((new Date() - activeCall.startTime) / 1000);
                
                await pool.query(
                    `UPDATE calls SET ended_at = NOW(), duration = ? WHERE id = ?`,
                    [duration, callId]
                );

                activeCalls.delete(callId);
            }

            const otherSocket = onlineUsers.get(parseInt(receiverId));
            if (otherSocket) {
                io.to(otherSocket.socketId).emit('call_ended', { callId });
            }
        });

        // ICE candidate exchange
        socket.on('ice_candidate', (data) => {
            const { receiverId, candidate } = data;
            
            const receiverSocket = onlineUsers.get(parseInt(receiverId));
            if (receiverSocket) {
                io.to(receiverSocket.socketId).emit('ice_candidate', {
                    senderId: socket.user.id,
                    candidate
                });
            }
        });

        // ========================
        // GROUP CHAT EVENTS
        // ========================

        // Join group room
        socket.on('join_group', (groupId) => {
            socket.join(`group_${groupId}`);
        });

        // Send group message
        socket.on('send_group_message', async (data) => {
            const { groupId, message, messageType = 'text' } = data;

            const [result] = await pool.query(
                `INSERT INTO group_messages (group_id, sender_id, message, message_type)
                 VALUES (?, ?, ?, ?)`,
                [groupId, socket.user.id, message, messageType]
            );

            const messageData = {
                id: result.insertId,
                groupId,
                senderId: socket.user.id,
                senderName: socket.user.username,
                message,
                messageType,
                createdAt: new Date()
            };

            io.to(`group_${groupId}`).emit('receive_group_message', messageData);
        });

        // ========================
        // DISCONNECT EVENT
        // ========================

        socket.on('disconnect', async () => {
            console.log(`❌ User disconnected: ${socket.user.username}`);
            
            // Remove from online users
            onlineUsers.delete(socket.user.id);

            // Update database
            await pool.query(
                'UPDATE users SET is_online = FALSE, last_seen = NOW() WHERE id = ?',
                [socket.user.id]
            );

            // Broadcast offline status
            io.emit('user_offline', {
                userId: socket.user.id,
                lastSeen: new Date()
            });
        });
    });
};

module.exports = socketHandler;