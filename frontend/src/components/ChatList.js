import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { formatDistanceToNow } from 'date-fns';
import { FiSearch, FiMoreVertical } from 'react-icons/fi';
import { BsChatDots } from 'react-icons/bs';
import './ChatList.css';

const ChatList = ({ onSelectChat, selectedChat }) => {
    const [chats, setChats] = useState([]);
    const [users, setUsers] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [showNewChat, setShowNewChat] = useState(false);
    const { token } = useAuth();
    const { onlineUsers, socket } = useSocket();

    useEffect(() => {
        fetchRecentChats();
    }, []);

    useEffect(() => {
        if (socket) {
            socket.on('receive_message', (message) => {
                fetchRecentChats();
            });
        }
    }, [socket]);

    const fetchRecentChats = async () => {
        try {
            const res = await axios.get('http://localhost:5000/api/messages/recent', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setChats(res.data.chats);
        } catch (error) {
            console.error('Error fetching chats:', error);
        }
    };

    const fetchAllUsers = async () => {
        try {
            const res = await axios.get('http://localhost:5000/api/users', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setUsers(res.data.users);
            setShowNewChat(true);
        } catch (error) {
            console.error('Error fetching users:', error);
        }
    };

    const filteredChats = chats.filter(chat =>
        chat.username.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="chat-list">
            <div className="chat-list-header">
                <h2>Chats</h2>
                <div className="header-actions">
                    <button onClick={fetchAllUsers} className="new-chat-btn">
                        <BsChatDots />
                    </button>
                    <button className="menu-btn">
                        <FiMoreVertical />
                    </button>
                </div>
            </div>

            <div className="search-box">
                <FiSearch className="search-icon" />
                <input
                    type="text"
                    placeholder="Search or start new chat"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            {showNewChat && (
                <div className="new-chat-modal">
                    <div className="modal-header">
                        <h3>New Chat</h3>
                        <button onClick={() => setShowNewChat(false)}>×</button>
                    </div>
                    <div className="users-list">
                        {users.map(user => (
                            <div
                                key={user.id}
                                className="user-item"
                                onClick={() => {
                                    onSelectChat(user);
                                    setShowNewChat(false);
                                }}
                            >
                                <div className="avatar">
                                    {user.username.charAt(0).toUpperCase()}
                                    {onlineUsers.includes(user.id) && (
                                        <span className="online-dot"></span>
                                    )}
                                </div>
                                <div className="user-info">
                                    <h4>{user.username}</h4>
                                    <p>{user.status}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="chats">
                {filteredChats.length === 0 ? (
                    <div className="no-chats">
                        <p>No chats yet</p>
                        <button onClick={fetchAllUsers}>Start a new chat</button>
                    </div>
                ) : (
                    filteredChats.map(chat => (
                        <div
                            key={chat.id}
                            className={`chat-item ${selectedChat?.id === chat.id ? 'active' : ''}`}
                            onClick={() => onSelectChat(chat)}
                        >
                            <div className="avatar">
                                {chat.username.charAt(0).toUpperCase()}
                                {onlineUsers.includes(chat.id) && (
                                    <span className="online-dot"></span>
                                )}
                            </div>
                            <div className="chat-info">
                                <div className="chat-top">
                                    <h4>{chat.username}</h4>
                                    <span className="time">
                                        {formatDistanceToNow(new Date(chat.last_message_time), { addSuffix: true })}
                                    </span>
                                </div>
                                <div className="chat-bottom">
                                    <p className="last-message">{chat.last_message}</p>
                                    {chat.unread_count > 0 && (
                                        <span className="unread-badge">{chat.unread_count}</span>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default ChatList;