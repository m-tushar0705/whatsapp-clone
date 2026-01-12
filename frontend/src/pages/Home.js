import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import ChatList from '../components/ChatList';
import ChatWindow from '../components/ChatWindow';
import VideoCall from '../components/VideoCall';
import './Home.css';

const Home = () => {
    const [selectedChat, setSelectedChat] = useState(null);
    const [callData, setCallData] = useState(null);
    const [isOutgoingCall, setIsOutgoingCall] = useState(false);
    const { user, logout } = useAuth();
    const { socket } = useSocket();

    useEffect(() => {
        if (socket) {
            socket.on('incoming_call', (data) => {
                setCallData(data);
                setIsOutgoingCall(false);
            });
        }

        return () => {
            if (socket) {
                socket.off('incoming_call');
            }
        };
    }, [socket]);

    const handleStartCall = (callType) => {
        if (selectedChat) {
            setCallData({
                receiverId: selectedChat.id,
                receiverName: selectedChat.username,
                callType
            });
            setIsOutgoingCall(true);
        }
    };

    const handleEndCall = () => {
        setCallData(null);
        setIsOutgoingCall(false);
    };

    return (
        <div className="home">
            {callData && (
                <VideoCall
                    callData={callData}
                    isOutgoing={isOutgoingCall}
                    onEndCall={handleEndCall}
                />
            )}
            
            <ChatList
                onSelectChat={setSelectedChat}
                selectedChat={selectedChat}
            />
            
            <ChatWindow
                chat={selectedChat}
                onStartCall={handleStartCall}
            />
        </div>
    );
};

export default Home;