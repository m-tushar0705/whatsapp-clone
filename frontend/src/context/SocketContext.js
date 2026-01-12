import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext();

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);
    const [onlineUsers, setOnlineUsers] = useState([]);
    const { token, user } = useAuth();

    useEffect(() => {
        if (token && user) {
            const newSocket = io('http://localhost:5000', {
                auth: { token }
            });

            newSocket.on('connect', () => {
                console.log('Socket connected!');
            });

            newSocket.on('online_users', (users) => {
                setOnlineUsers(users);
            });

            newSocket.on('user_online', ({ userId }) => {
                setOnlineUsers(prev => [...new Set([...prev, userId])]);
            });

            newSocket.on('user_offline', ({ userId }) => {
                setOnlineUsers(prev => prev.filter(id => id !== userId));
            });

            setSocket(newSocket);

            return () => newSocket.close();
        }
    }, [token, user]);

    return (
        <SocketContext.Provider value={{ socket, onlineUsers }}>
            {children}
        </SocketContext.Provider>
    );
};