import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { format } from 'date-fns';
import { FiSend, FiPhone, FiVideo, FiSmile, FiPaperclip } from 'react-icons/fi';
import { BsCheck2All, BsCheck2 } from 'react-icons/bs';
import './ChatWindow.css';

const ChatWindow = ({ chat, onStartCall }) => {
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [typingUser, setTypingUser] = useState(null);
    const messagesEndRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const { user, token } = useAuth();
    const { socket, onlineUsers } = useSocket();

    useEffect(() => {
        if (chat) {
            fetchMessages();
        }
    }, [chat]);

    useEffect(() => {
        if (socket) {
            socket.on('receive_message', (message) => {
                if (message.senderId === chat?.id) {
                    setMessages(prev => [...prev, message]);
                    socket.emit('mark_read', { senderId: chat.id });
                }
            });

            socket.on('message_sent', (message) => {
                setMessages(prev => [...prev, message]);
            });

            socket.on('user_typing', (data) => {
                if (data.userId === chat?.id) {
                    setTypingUser(data.username);
                }
            });

            socket.on('user_stopped_typing', (data) => {
                if (data.userId === chat?.id) {
                    setTypingUser(null);
                }
            });

            socket.on('messages_read', () => {
                setMessages(prev => prev.map(msg => ({
                    ...msg,
                    isRead: true
                })));
            });
        }

        return () => {
            if (socket) {
                socket.off('receive_message');
                socket.off('message_sent');
                socket.off('user_typing');
                socket.off('user_stopped_typing');
                socket.off('messages_read');
            }
        };
    }, [socket, chat]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const fetchMessages = async () => {
        try {
            const res = await axios.get(
                `http://localhost:5000/api/messages/chat/${chat.id}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setMessages(res.data.messages);
        } catch (error) {
            console.error('Error fetching messages:', error);
        }
    };

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const handleTyping = (e) => {
        setNewMessage(e.target.value);

        if (!isTyping) {
            setIsTyping(true);
            socket.emit('typing_start', { receiverId: chat.id });
        }

        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
            setIsTyping(false);
            socket.emit('typing_stop', { receiverId: chat.id });
        }, 1000);
    };

    const sendMessage = (e) => {
        e.preventDefault();
        if (!newMessage.trim()) return;

        socket.emit('send_message', {
            receiverId: chat.id,
            message: newMessage.trim(),
            messageType: 'text'
        });

        setNewMessage('');
        setIsTyping(false);
        socket.emit('typing_stop', { receiverId: chat.id });
    };

    if (!chat) {
        return (
            <div className="chat-window empty">
                <div className="empty-state">
                    <img src="/whatsapp-web.png" alt="WhatsApp" />
                    <h2>WhatsApp Clone</h2>
                    <p>Send and receive messages. Select a chat to start messaging.</p>
                </div>
            </div>
        );
    }

    const isOnline = onlineUsers.includes(chat.id);

    return (
        <div className="chat-window">
            <div className="chat-header">
                <div className="chat-user-info">
                    <div className="avatar">
                        {chat.username.charAt(0).toUpperCase()}
                        {isOnline && <span className="online-dot"></span>}
                    </div>
                    <div className="user-details">
                        <h3>{chat.username}</h3>
                        <p>
                            {typingUser ? 'typing...' : isOnline ? 'online' : 'offline'}
                        </p>
                    </div>
                </div>
                <div className="chat-actions">
                    <button onClick={() => onStartCall('video')} className="action-btn">
                        <FiVideo />
                    </button>
                    <button onClick={() => onStartCall('audio')} className="action-btn">
                        <FiPhone />
                    </button>
                </div>
            </div>

            <div className="messages-container">
                {messages.map((msg, index) => (
                    <div
                        key={msg.id || index}
                        className={`message ${msg.sender_id === user.id || msg.senderId === user.id ? 'sent' : 'received'}`}
                    >
                        <div className="message-content">
                            <p>{msg.message}</p>
                            <div className="message-meta">
                                <span className="time">
                                    {format(new Date(msg.created_at || msg.createdAt), 'HH:mm')}
                                </span>
                                {(msg.sender_id === user.id || msg.senderId === user.id) && (
                                    <span className="status">
                                        {msg.is_read || msg.isRead ? (
                                            <BsCheck2All className="read" />
                                        ) : (
                                            <BsCheck2 />
                                        )}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
                <div ref={messagesEndRef} />
            </div>

            <form className="message-input" onSubmit={sendMessage}>
                <button type="button" className="emoji-btn">
                    <FiSmile />
                </button>
                <button type="button" className="attach-btn">
                    <FiPaperclip />
                </button>
                <input
                    type="text"
                    placeholder="Type a message"
                    value={newMessage}
                    onChange={handleTyping}
                />
                <button type="submit" className="send-btn" disabled={!newMessage.trim()}>
                    <FiSend />
                </button>
            </form>
        </div>
    );
};

export default ChatWindow;