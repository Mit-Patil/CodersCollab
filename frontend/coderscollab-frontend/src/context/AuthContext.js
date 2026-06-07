import React, { createContext, useState, useContext, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [token, setToken] = useState(() => {
        const oauthToken = new URLSearchParams(window.location.search).get('token');
        if (oauthToken) return oauthToken; // OAuth redirect — use URL token immediately
        return localStorage.getItem('cc_token') || null;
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

        // Fetch profile with the OAuth token
        fetch('http://localhost:8080/api/profile', {
            headers: { Authorization: `Bearer ${oauthToken}` }
        })
        .then(r => r.json())
        .then(profile => {
            const userData = {
                id: profile.id,
                username: profile.username,
                email: profile.email,
            };
            // FIX: use cc_token and cc_user — same keys the rest of the app uses
            localStorage.setItem('cc_token', oauthToken);
            localStorage.setItem('cc_user', JSON.stringify(userData));
            setToken(oauthToken);
            setUser(userData);
        })
        .catch(console.error);
    }, []);

    useEffect(() => {
        if (!token || !user) return;
        // Run if id OR role is missing
        if (user.id && user.role) return;

        const fetchUserData = async () => {
            try {
                const res = await axios.get(
                    'http://localhost:8080/api/profile/me',
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                const id   = res.data?.id || res.data?.userId;
                const role = res.data?.role;
                if (id || role) {
                    const patched = {
                        ...user,
                        ...(id   ? { id }   : {}),
                        ...(role ? { role } : {}),
                    };
                    setUser(patched);
                    localStorage.setItem('cc_user',
                        JSON.stringify(patched));
                }
            } catch (e) {
                console.warn('[Auth] Could not patch user data:', e);
            }
        };
        fetchUserData();
    }, [token]);

    const login = (userData, jwtToken) => {
        setUser(userData);
        setToken(jwtToken);
        localStorage.setItem('cc_user', JSON.stringify(userData));
        localStorage.setItem('cc_token', jwtToken);
    };

    const logout = async () => {
        try {
            const res = await fetch('http://localhost:8080/api/auth/logout', {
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
        <AuthContext.Provider value={{ user, token, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);