import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';

const PrivateRoute = ({ children }) => {
    const { user, loading } = useAuth();
    
    if (loading) {
        return (
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100vh',
                background: '#111b21',
                color: '#00a884'
            }}>
                Loading...
            </div>
        );
    }
    
    return user ? children : <Navigate to="/login" />;
};

const PublicRoute = ({ children }) => {
    const { user, loading } = useAuth();
    
    if (loading) return null;
    
    return !user ? children : <Navigate to="/" />;
};

function App() {
    return (
        <Router>
            <AuthProvider>
                <SocketProvider>
                    <Routes>
                        <Route path="/login" element={
                            <PublicRoute><Login /></PublicRoute>
                        } />
                        <Route path="/register" element={
                            <PublicRoute><Register /></PublicRoute>
                        } />
                        <Route path="/" element={
                            <PrivateRoute><Home /></PrivateRoute>
                        } />
                    </Routes>
                </SocketProvider>
            </AuthProvider>
        </Router>
    );
}

export default App;