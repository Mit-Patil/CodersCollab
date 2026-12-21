import { isTokenValid } from '../utils/jwt';
import { API_URL } from '../config';
import React, { createContext, useState, useContext, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [token, setToken] = useState(() => {
        const oauthToken = new URLSearchParams(window.location.search).get('token');
        if (oauthToken) return oauthToken; // OAuth redirect — use URL token immediately
        const saved = localStorage.getItem('cc_token');
        if (saved && !isTokenValid(saved)) {
            localStorage.removeItem('cc_token');
            localStorage.removeItem('cc_user');
            return null;
        }
        return saved || null;
    });

    const [user, setUser] = useState(() => {
        const oauthToken = new URLSearchParams(window.location.search).get('token');
        if (oauthToken) return null; // OAuth — user will be fetched in useEffect
        return JSON.parse(localStorage.getItem('cc_user')) || null;
    });

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const oauthToken = params.get('token');

        if (!oauthToken) return;

        // Clean URL immediately
        window.history.replaceState({}, '', window.location.pathname);

        localStorage.setItem('cc_token', oauthToken);

        fetch(`${API_URL}/api/profile`, {
            headers: { Authorization: `Bearer ${oauthToken}` }
        })
        .then(r => r.json())
        .then(profile => {
            const userData = {
                id: profile.id,
                username: profile.username,
                email: profile.email,
                role: profile.role || 'USER',
            };
            localStorage.setItem('cc_token', oauthToken);
            localStorage.setItem('cc_user', JSON.stringify(userData));
            setToken(oauthToken);
            setUser(userData);
        })
        .catch(console.error);
    }, []);

    useEffect(() => {
        if (!token || !user) return;
        if (user.id && user.role) return;

        fetch(`${API_URL}/api/profile`, {
            headers: { Authorization: `Bearer ${token}` }
        })
        .then(r => r.json())
        .then(profile => {
            if (profile.role) {
                const patched = { ...user, id: profile.id, role: profile.role };
                setUser(patched);
                localStorage.setItem('cc_user', JSON.stringify(patched));
            }
        })
        .catch(e => console.warn('[Auth] Could not patch role:', e));
    }, [token, user?.id]);

    const login = (userData, jwtToken) => {
        setUser(userData);
        setToken(jwtToken);
        localStorage.setItem('cc_user', JSON.stringify(userData));
        localStorage.setItem('cc_token', jwtToken);
    };

    const updateUser = (updatedFields) => {
    setUser(prev => {
            const newUser = { ...prev, ...updatedFields };
            localStorage.setItem('cc_user', JSON.stringify(newUser));
            return newUser;
        });
    };

    const logout = async () => {
        try {
            const res = await fetch(`${API_URL}/api/auth/logout`, {
                method: 'POST',
                credentials: 'include',
            });
            console.log('Logout response status:', res.status);
        } catch (e) {
            console.log('Logout error:', e);
        }
        setUser(null);
        setToken(null);
        localStorage.removeItem('cc_user');
        localStorage.removeItem('cc_token');
        window.location.href = '/login';
    };

    return (
    <AuthContext.Provider value={{ user, token, login, logout, updateUser }}>
        {children}
    </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);