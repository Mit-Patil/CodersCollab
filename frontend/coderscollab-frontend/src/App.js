import { isTokenValid } from './utils/jwt';
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';

import AppLayout          from './components/layout/AppLayout';
import Home               from './components/home/Home';
import Profile            from './components/profile/Profile';
import CreatePost         from './components/post/CreatePost';
import Explore            from './components/explore/Explore';
import UserProfile        from './components/profile/UserProfile';
import NotificationsPage  from './components/notifications/NotificationsPage';
import PostPage           from './components/post/PostPage';
import AuthPage           from './components/auth/AuthPage';
import MessagingPage      from './components/messaging/MessagingPage';
import GroupJoinPage      from './components/messaging/GroupJoinPage';
import PortfolioPage      from './components/portfolio/PortfolioPage';
import ActivityPage       from './components/activity/ActivityPage';
import AdminPage          from './components/admin/AdminPage';
import CompleteProfile    from './components/auth/CompleteProfile';
import ForgotPassword from './components/auth/ForgotPassword';

const ProtectedRoute = ({ children, active = '' }) => {
    const { token, user } = useAuth();

    if (token && !user) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center',
                alignItems: 'center', height: '100vh',
                background: 'var(--bg)' }}>
                <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
            </div>
        );
    }

    if (!token) return <Navigate to="/login" replace />;

    return (
        <AppLayout active={active}>
            {children}
        </AppLayout>
    );
};

const PublicOnlyRoute = ({ children }) => {
    const { token } = useAuth();
    if (token && isTokenValid(token)) return <Navigate to="/home" replace />;
    return children;
};

function App() {
    return (
        <AuthProvider>
            <ThemeProvider>
                <BrowserRouter>
                    <Routes>
                        {/* Public — no sidebar */}
                        <Route path="/"        element={<Navigate to="/login"/>}/>
                        <Route path="/login"   element={<PublicOnlyRoute><AuthPage initialTab="login"/></PublicOnlyRoute>}/>
                        <Route path="/register" element={<PublicOnlyRoute><AuthPage initialTab="register"/></PublicOnlyRoute>}/>
                        <Route path="/groups/join/:inviteCode" element={<GroupJoinPage/>}/>
                        <Route path="/complete-profile" element={<CompleteProfile/>}/>
                        <Route path="/admin"   element={<AdminPage/>}/>
                        <Route path="/forgot-password" element={<ForgotPassword />} />

                        {/* Protected — AppLayout with sidebar rendered inside ProtectedRoute */}
                        <Route path="/home" element={
                            <ProtectedRoute active="Home">
                                <Home/>
                            </ProtectedRoute>}/>

                        <Route path="/explore" element={
                            <ProtectedRoute active="Explore">
                                <Explore/>
                            </ProtectedRoute>}/>

                        <Route path="/messages" element={
                            <ProtectedRoute active="Messages">
                                <MessagingPage/>
                            </ProtectedRoute>}/>

                        <Route path="/messages/:conversationId" element={
                            <ProtectedRoute active="Messages">
                                <MessagingPage/>
                            </ProtectedRoute>}/>

                        <Route path="/notifications" element={
                            <ProtectedRoute active="Notifications">
                                <NotificationsPage/>
                            </ProtectedRoute>}/>

                        <Route path="/requests" element={<Navigate to="/notifications"/>}/>

                        <Route path="/activity" element={
                            <ProtectedRoute active="Activity">
                                <ActivityPage/>
                            </ProtectedRoute>}/>

                        <Route path="/portfolio" element={
                            <ProtectedRoute active="Portfolio">
                                <PortfolioPage/>
                            </ProtectedRoute>}/>

                        <Route path="/user/:username/portfolio" element={
                            <ProtectedRoute active="">
                                <PortfolioPage/>
                            </ProtectedRoute>}/>

                        <Route path="/profile" element={
                            <ProtectedRoute active="Profile">
                                <Profile/>
                            </ProtectedRoute>}/>

                        <Route path="/user/:username" element={
                            <ProtectedRoute active="">
                                <UserProfile/>
                            </ProtectedRoute>}/>

                        <Route path="/create-post" element={
                            <ProtectedRoute active="Create">
                                <CreatePost/>
                            </ProtectedRoute>}/>

                        <Route path="/post/:postId" element={
                            <ProtectedRoute active="">
                                <PostPage/>
                            </ProtectedRoute>}/>
                    </Routes>
                </BrowserRouter>
            </ThemeProvider>
        </AuthProvider>
    );
}

export default App;