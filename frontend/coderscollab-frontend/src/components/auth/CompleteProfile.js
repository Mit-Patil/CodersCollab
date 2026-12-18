import { API_URL } from '../../config';
// FILE: src/components/auth/CompleteProfile.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const BASE = `${API_URL}`;

const CompleteProfile = () => {
    const [searchParams] = useSearchParams();
    const { login } = useAuth();
    const navigate   = useNavigate();

    const [username,  setUsername]  = useState('');
    const [available, setAvailable] = useState(null); // null | true | false
    const [checking,  setChecking]  = useState(false);
    const [loading,   setLoading]   = useState(false);
    const [error,     setError]     = useState('');

    // Get token from URL — set in auth context immediately
    const token = searchParams.get('token');

    useEffect(() => {
        if (!token) { navigate('/login'); return; }
        // Store token temporarily so API calls work
        localStorage.setItem('temp_oauth_token', token);
    }, [token]);

    // Debounce username availability check
    useEffect(() => {
        if (username.length < 3) { setAvailable(null); return; }
        setChecking(true);
        const t = setTimeout(async () => {
            try {
                const r = await fetch(
                    `${BASE}/api/auth/check-username?username=${username}`);
                const d = await r.json();
                setAvailable(d.available);
            } catch(e) { setAvailable(null); }
            finally { setChecking(false); }
        }, 500);
        return () => clearTimeout(t);
    }, [username]);

    const handleSubmit = async () => {
        if (!username.trim() || !available || loading) return;
        setLoading(true);
        setError('');
        try {
            const r = await fetch(`${BASE}/api/auth/complete-profile`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ username: username.trim() }),
            });
            const data = await r.json();
            if (!r.ok) {
                setError(data.message || 'Failed to set username');
                return;
            }
            // Log in with the new token and user data
            localStorage.removeItem('temp_oauth_token');
            login(
                { id: data.id, username: data.username, email: data.email,role: data.role },
                data.token
            );
            navigate('/home');
        } catch(e) {
            setError('Something went wrong. Please try again.');
        } finally { setLoading(false); }
    };

    const statusColor = available === null ? 'var(--text-faint)'
        : available ? '#3fb950' : 'var(--danger)';
    const statusText = checking ? 'Checking...'
        : available === null ? ''
        : available ? '✓ Available'
        : '✗ Already taken';

    return (
        <div style={{
            minHeight: '100vh', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            background: 'var(--bg)', padding: '1rem',
        }}>
            <div className="card-solid" style={{
                width: '100%', maxWidth: '440px',
                padding: '2.5rem', textAlign: 'center',
            }}>
                {/* Icon */}
                <div style={{ fontSize: '48px', marginBottom: '16px' }}>
                    👋
                </div>

                <h2 style={{ margin: '0 0 8px', fontSize: '22px',
                    fontWeight: '700', color: 'var(--text-primary)' }}>
                    One last step
                </h2>
                <p style={{ margin: '0 0 28px', fontSize: '14px',
                    color: 'var(--text-muted)', lineHeight: '1.6' }}>
                    Choose a username for your CodersCollab profile.
                    This is how other developers will find you.
                </p>

                {/* Username input */}
                <div style={{ marginBottom: '8px', position: 'relative' }}>
                    <div style={{ display: 'flex', alignItems: 'center',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-md)',
                        overflow: 'hidden',
                        background: 'var(--input-bg)' }}>
                        <span style={{ padding: '10px 12px',
                            color: 'var(--text-muted)', fontSize: '14px',
                            borderRight: '1px solid var(--border)',
                            background: 'var(--hover-bg)' }}>
                            @
                        </span>
                        <input
                            value={username}
                            onChange={e => {
                                setError('');
                                setUsername(e.target.value
                                    .toLowerCase()
                                    .replace(/[^a-z0-9_]/g, ''));
                            }}
                            onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                            placeholder="your_username"
                            autoFocus
                            style={{
                                flex: 1, padding: '10px 12px',
                                border: 'none', outline: 'none',
                                background: 'transparent',
                                color: 'var(--text-primary)',
                                fontSize: '15px', fontWeight: '500',
                            }}
                        />
                    </div>
                </div>

                {/* Availability status */}
                <div style={{ minHeight: '20px', marginBottom: '20px',
                    textAlign: 'left' }}>
                    {username.length >= 3 && (
                        <p style={{ margin: 0, fontSize: '12px',
                            color: statusColor, fontWeight: '500' }}>
                            {statusText}
                        </p>
                    )}
                    {username.length > 0 && username.length < 3 && (
                        <p style={{ margin: 0, fontSize: '12px',
                            color: 'var(--text-faint)' }}>
                            At least 3 characters required
                        </p>
                    )}
                    {error && (
                        <p style={{ margin: 0, fontSize: '12px',
                            color: 'var(--danger)' }}>
                            {error}
                        </p>
                    )}
                </div>

                {/* Rules */}
                <div style={{ background: 'var(--hover-bg)',
                    borderRadius: 'var(--radius-md)', padding: '12px 14px',
                    marginBottom: '20px', textAlign: 'left' }}>
                    <p style={{ margin: '0 0 6px', fontSize: '12px',
                        fontWeight: '600', color: 'var(--text-secondary)' }}>
                        Username rules:
                    </p>
                    {['At least 3 characters',
                      'Only letters, numbers and underscore (_)',
                      'Cannot be changed later without contacting support'
                    ].map((rule, i) => (
                        <p key={i} style={{ margin: '2px 0', fontSize: '11px',
                            color: 'var(--text-muted)' }}>
                            · {rule}
                        </p>
                    ))}
                </div>

                <button
                    onClick={handleSubmit}
                    disabled={!available || loading || username.length < 3}
                    className="btn-primary btn-full"
                    style={{ fontSize: '15px', padding: '12px',
                        fontWeight: '600',
                        opacity: (!available || username.length < 3) ? 0.5 : 1 }}>
                    {loading ? 'Setting up your account...' : 'Continue to CodersCollab →'}
                </button>
            </div>
        </div>
    );
};

export default CompleteProfile;