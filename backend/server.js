const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const server = http.createServer(app);

// Socket.io setup
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files for uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/messages', require('./routes/messages'));

// Socket handler
require('./socket/socketHandler')(io);

// Health check
app.get('/', (req, res) => {
    res.json({ 
        message: '🚀 WhatsApp Clone API is running!',
        status: 'active',
        timestamp: new Date()
    });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, '0.0.0.0', () => {
    console.log(`
    ╔═══════════════════════════════════════╗
    ║   🚀 WhatsApp Clone Server Started    ║
    ║   📡 Port: ${PORT}                        ║
    ║   🌐 http://localhost:${PORT}             ║
    ╚═══════════════════════════════════════╝
    `);
});