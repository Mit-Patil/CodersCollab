import { API_URL, asset } from '../../config';
// FILE: src/components/common/Sidebar.jsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import useIsMobile from '../../hooks/useIsMobile';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { getProfile } from '../../api/profileApi';
import { getUserPostCount } from '../../api/postApi';
import { getFollowerCount, getPendingRequestCount } from '../../api/followerApi';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import * as M from '../../styles/mixins';
import VerifiedBadge from '../common/VerifiedBadge';

const BASE = `${API_URL}`;

const Sidebar = ({ active = '' }) => {
    const { user, token, logout } = useAuth();
    const { isDark, toggleTheme } = useTheme();
    const [profile,    setProfile]    = useState(null);
    const [counts,     setCounts]     = useState({ posts:0, followers:0, following:0 });
    const [notifCount, setNotifCount] = useState(0);
    const [msgCount,   setMsgCount]   = useState(0);
    const wsClientRef  = useRef(null);

    // ── Load profile + stats once ──────────────────────────────────────────
    useEffect(() => {
        if (!token) return;
        getProfile(token).then(async p => {
            setProfile(p);
            const [postCount, followerData] = await Promise.all([
                getUserPostCount(token),
                getFollowerCount(p.id),
            ]);
            setCounts({
                posts:     postCount,
                followers: followerData.followers,
                following: followerData.following,
            });
        }).catch(() => {});
    }, [token]);

    // ── Poll counts every 10s ──────────────────────────────────────────────
    useEffect(() => {
        if (!token) return;

    const loadCounts = async () => {
        try {
            const [reqCount, notifRes, msgRes, groupRes] = await Promise.all([
                getPendingRequestCount(token).catch(() => 0),
                fetch(`${BASE}/api/notifications/unread-count`, {
                    headers: { Authorization: `Bearer ${token}` }
                }),
                fetch(`${BASE}/api/messages/conversations`, {
                    headers: { Authorization: `Bearer ${token}` }
                }),
                fetch(`${BASE}/api/groups/my`, {
                    headers: { Authorization: `Bearer ${token}` }
                }),
            ]);

            if (notifRes.ok) {
                const d = await notifRes.json();
                setNotifCount(Number(reqCount) + Number(d.count || 0));
            }

            const convUnread = msgRes.ok
                ? ((await msgRes.json()) || []).reduce(
                    (s, c) => s + (c.unreadCount || 0), 0) : 0;
            const groupUnread = groupRes.ok
                ? ((await groupRes.json()) || []).reduce(
                    (s, g) => s + (g.unreadCount || 0), 0) : 0;
            setMsgCount(convUnread + groupUnread);

            // Refresh follower/following counts too
            if (profile?.id) {
                try {
                    const followerData = await getFollowerCount(profile.id);
                    setCounts(prev => ({
                        ...prev,
                        followers: followerData.followers,
                        following: followerData.following,
                    }));
                } catch (e) {}
            }
        } catch(e) {}
    };

        loadCounts();
        const interval = setInterval(loadCounts, 10000);
        return () => clearInterval(interval);
    }, [token]);

    // ── WebSocket for real-time notification + message count ───────────────
    useEffect(() => {
        if (!token || !user?.id) return;

        const client = new Client({
            webSocketFactory: () => new SockJS(`${BASE}/ws`),
            connectHeaders: { token },
            reconnectDelay: 5000,
            onConnect: () => {
                // Subscribe to notification topic
                client.subscribe(
                    `/topic/user/${user.id}/notifications`,
                    () => {
                        // New notification arrived — increment count
                        setNotifCount(n => n + 1);
                    }
                );
                client.subscribe(
                    `/topic/user/${user.id}/inbox`,
                    (frame) => {
                        try {
                            const msg = JSON.parse(frame.body);

                            if (msg.eventType === 'FOLLOWER_COUNT_CHANGED') {
                                setCounts(prev => ({ ...prev, followers: msg.followerCount }));
                                return;
                            }
                            if (msg.eventType === 'FOLLOWING_COUNT_CHANGED') {
                                setCounts(prev => ({ ...prev, following: msg.followingCount }));
                                return;
                            }

                            if (msg.eventType === 'EDIT' ||
                                msg.eventType === 'DELETE' ||
                                msg.eventType === 'READ' ||
                                msg.eventType === 'TYPING' ||
                                msg.eventType === 'GROUP_UPDATED' ||
                                msg.eventType === 'MEMBER_JOINED' ||
                                msg.eventType === 'MEMBER_LEFT' ||
                                msg.eventType === 'JOIN_REQUEST') return;

                            // This is a new message (1-1 or group) — re-fetch counts
                            Promise.all([
                                fetch(`${BASE}/api/messages/conversations`, {
                                    headers: { Authorization: `Bearer ${token}` }
                                }).then(r => r.ok ? r.json() : []),
                                fetch(`${BASE}/api/groups/my`, {
                                    headers: { Authorization: `Bearer ${token}` }
                                }).then(r => r.ok ? r.json() : []),
                            ]).then(([convs, grps]) => {
                                const convUnread = (convs || []).reduce(
                                    (s, c) => s + (c.unreadCount || 0), 0);
                                const groupUnread = (grps || []).reduce(
                                    (s, g) => s + (g.unreadCount || 0), 0);
                                setMsgCount(convUnread + groupUnread);
                            }).catch(() => {});
                        } catch(e) {}
                    }
                );
            },
            onStompError: () => {},
        });

        client.activate();
        wsClientRef.current = client;

        return () => {
            client.deactivate();
            wsClientRef.current = null;
        };
    }, [token, user?.id]);

    // Clear notification badge when user visits notifications page
    useEffect(() => {
        const path = window.location.pathname;
        if (path === '/notifications' || path === '/activity') {
            setNotifCount(0);
        }
        if (path === '/messages' || path.startsWith('/messages/')) {
            setMsgCount(0);
        }
    }, []);

    const isMobile = useIsMobile();
    const [moreOpen, setMoreOpen] = useState(false);

    const avatarUrl = (user?.profilePictureUrl || profile?.profilePictureUrl)
        ? `${asset(user?.profilePictureUrl || profile?.profilePictureUrl)}` : null;
    const isAdmin = user?.role === 'ADMIN';
    const currentPath = window.location.pathname;

    const NAV = [
        {
            label: 'Home', path: '/home',
            icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
        },
        {
            label: 'Explore', path: '/explore',
            icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        },
        {
            label: 'Messages', path: '/messages',
            badge: msgCount,
            icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
        },
        {
            label: 'Notifications', path: '/notifications',
            badge: notifCount,
            icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>
        },
        {
            label: 'Activity', path: '/activity',
            icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
        },
        {
            label: 'Portfolio', path: '/portfolio',
            icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
        },
        ...(isAdmin ? [{
            label: 'Dashboard', path: '/admin',
            icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
        }] : []),
    ];

    // FIX: simple isActive — each item only highlights for its own path
    const isActiveItem = (item) => {
        if (active === item.label) return true;
        if (currentPath === item.path) return true;
        // /messages/:id should highlight Messages
        if (item.path === '/messages' && currentPath.startsWith('/messages')) return true;
        // /user/:username/portfolio highlights Portfolio
        if (item.path === '/portfolio' && currentPath.includes('/portfolio')) return true;
        return false;
    };

    const handleNavClick = (item) => {
        // Clear badge when navigating to that section
        if (item.label === 'Notifications' || item.label === 'Activity') {
            setNotifCount(0);
        }
        if (item.label === 'Messages') {
            setMsgCount(0);
        }
        window.location.href = item.path;
    };

    if (isMobile) {
        const plusIcon = (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>
            </svg>
        );
        const bar = [
            NAV[0], NAV[1],
            { label: 'Create', path: '/create-post', icon: plusIcon },
            NAV[2], NAV[3],
        ];
        const more = NAV.filter(n => !bar.includes(n));
        const rowStyle = {
            display: 'flex', alignItems: 'center', gap: '14px',
            padding: '12px 10px', borderRadius: 'var(--radius-lg)',
            color: 'var(--text-primary)', fontSize: '15px', cursor: 'pointer',
        };
        return (
            <>
                {moreOpen && (
                    <div onClick={() => setMoreOpen(false)}
                        style={{ position: 'fixed', inset: 0, zIndex: 998, background: 'rgba(0,0,0,0.5)' }}>
                        <div onClick={e => e.stopPropagation()}
                            style={{
                                position: 'absolute', left: 0, right: 0,
                                bottom: 'calc(60px + env(safe-area-inset-bottom))',
                                background: 'var(--card-bg-solid)',
                                borderTop: '1px solid var(--border)',
                                padding: '8px 12px 12px', maxHeight: '70vh', overflowY: 'auto',
                            }}>
                            <div style={rowStyle}
                                onClick={() => { window.location.href = `/user/${user?.username}`; }}>
                                <div style={M.getAvatar(30, avatarUrl)}>
                                    {!avatarUrl && user?.username?.[0]?.toUpperCase()}
                                </div>
                                <span>My profile</span>
                            </div>
                            {more.map(item => (
                                <div key={item.label} style={rowStyle} onClick={() => handleNavClick(item)}>
                                    {item.icon}<span>{item.label}</span>
                                </div>
                            ))}
                            <div style={{ ...rowStyle, justifyContent: 'space-between' }}>
                                <span>{isDark ? '🌙 Dark mode' : '☀️ Light mode'}</span>
                                <button
                                    className={`theme-toggle ${!isDark ? 'active' : ''}`}
                                    onClick={toggleTheme} />
                            </div>
                            <div style={{ ...rowStyle, color: 'var(--danger)' }} onClick={logout}>
                                <span>Log out</span>
                            </div>
                        </div>
                    </div>
                )}
                <nav style={{
                    position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 999,
                    height: 'calc(60px + env(safe-area-inset-bottom))',
                    paddingBottom: 'env(safe-area-inset-bottom)',
                    display: 'flex', background: 'var(--card-bg-solid)',
                    borderTop: '1px solid var(--border)',
                }}>
                    {bar.map(item => {
                        const on = isActiveItem(item);
                        return (
                            <div key={item.label} onClick={() => handleNavClick(item)}
                                style={{
                                    flex: 1, display: 'flex', flexDirection: 'column',
                                    alignItems: 'center', justifyContent: 'center', gap: '2px',
                                    color: on ? 'var(--primary)' : 'var(--text-secondary)',
                                    fontSize: '10px', cursor: 'pointer', position: 'relative',
                                }}>
                                <div style={{ position: 'relative', display: 'flex' }}>
                                    {item.icon}
                                    {item.badge > 0 && (
                                        <div style={{
                                            position: 'absolute', top: '-6px', right: '-8px',
                                            background: 'var(--danger)', color: '#fff', borderRadius: '50%',
                                            minWidth: '16px', height: '16px', fontSize: '10px', fontWeight: 700,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        }}>{item.badge > 99 ? '99+' : item.badge}</div>
                                    )}
                                </div>
                                <span>{item.label === 'Notifications' ? 'Alerts' : item.label}</span>
                            </div>
                        );
                    })}
                    <div onClick={() => setMoreOpen(o => !o)}
                        style={{
                            flex: 1, display: 'flex', flexDirection: 'column',
                            alignItems: 'center', justifyContent: 'center', gap: '2px',
                            color: moreOpen ? 'var(--primary)' : 'var(--text-secondary)',
                            fontSize: '10px', cursor: 'pointer',
                        }}>
                        <div style={{ fontSize: '22px', lineHeight: '22px' }}>⋯</div>
                        <span>More</span>
                    </div>
                </nav>
            </>
        );
    }


    return (
        <div style={{
            width: '270px', flexShrink: 0,
            height: '100vh', position: 'sticky', top: 0,
            display: 'flex', flexDirection: 'column',
            padding: '12px 10px',
            borderRight: '1px solid var(--border)',
            background: 'var(--card-bg-solid)',
            overflowY: 'auto',
        }}>
            {/* Logo */}
            <div style={{ padding: '10px 12px 20px', cursor: 'pointer' }}
                onClick={() => window.location.href = '/home'}>
                <p style={{
                    margin: 0, fontSize: '20px', fontWeight: '800',
                    background: 'var(--btn-gradient)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                }}>
                    CodersCollab
                </p>
            </div>

            {/* Nav items */}
            <nav style={{ display: 'flex', flexDirection: 'column',
                gap: '2px', flex: 1 }}>
                {NAV.map(item => {
                    const isActive = isActiveItem(item);
                    return (
                        <div key={item.label}
                            onClick={() => handleNavClick(item)}
                            style={{
                                display: 'flex', alignItems: 'center',
                                gap: '14px', padding: '11px 12px',
                                borderRadius: 'var(--radius-lg)',
                                cursor: 'pointer',
                                background: isActive ? 'var(--primary-bg)' : 'transparent',
                                color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                                fontWeight: isActive ? '600' : '400',
                                fontSize: '15px',
                                transition: 'background 0.15s, color 0.15s',
                            }}
                            onMouseOver={e => {
                                if (!isActive) e.currentTarget.style.background = 'var(--hover-bg)';
                            }}
                            onMouseOut={e => {
                                if (!isActive) e.currentTarget.style.background = 'transparent';
                            }}>
                            {/* Icon with badge */}
                            <div style={{ flexShrink: 0, position: 'relative',
                                display: 'flex', alignItems: 'center' }}>
                                {item.icon}
                                {item.badge > 0 && (
                                    <div style={{
                                        position: 'absolute', top: '-6px', right: '-6px',
                                        background: 'var(--danger)', color: '#fff',
                                        borderRadius: '50%', minWidth: '16px', height: '16px',
                                        fontSize: '10px', fontWeight: '700',
                                        display: 'flex', alignItems: 'center',
                                        justifyContent: 'center', padding: '0 3px',
                                    }}>
                                        {item.badge > 99 ? '99+' : item.badge}
                                    </div>
                                )}
                            </div>
                            <span>{item.label}</span>
                        </div>
                    );
                })}

                {/* Create Post */}
                <div onClick={() => window.location.href = '/create-post'}
                    style={{
                        display: 'flex', alignItems: 'center',
                        gap: '14px', padding: '11px 12px', marginTop: '8px',
                        borderRadius: 'var(--radius-lg)', cursor: 'pointer',
                        background: active === 'Create' ? 'var(--btn-gradient)' : 'var(--primary-bg)',
                        color: active === 'Create' ? '#fff' : 'var(--primary)',
                        fontWeight: '600', fontSize: '15px',
                        border: '1px solid var(--primary-border)',
                        transition: 'all 0.15s',
                    }}
                    onMouseOver={e => {
                        e.currentTarget.style.background = 'var(--btn-gradient)';
                        e.currentTarget.style.color = '#fff';
                        e.currentTarget.style.border = '1px solid transparent';
                    }}
                    onMouseOut={e => {
                        if (active !== 'Create') {
                            e.currentTarget.style.background = 'var(--primary-bg)';
                            e.currentTarget.style.color = 'var(--primary)';
                            e.currentTarget.style.border = '1px solid var(--primary-border)';
                        }
                    }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="12" y1="8" x2="12" y2="16"/>
                        <line x1="8" y1="12" x2="16" y2="12"/>
                    </svg>
                    <span>Create Post</span>
                </div>
            </nav>

            {/* Bottom */}
            <div style={{ marginTop: 'auto', paddingTop: '12px',
                borderTop: '1px solid var(--border)' }}>

                {/* Theme toggle */}
                <div style={{
                    display: 'flex', alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px', marginBottom: '4px',
                }}>
                    <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        {isDark ? '🌙 Dark mode' : '☀️ Light mode'}
                    </span>
                    <button
                        className={`theme-toggle ${!isDark ? 'active' : ''}`}
                        onClick={toggleTheme}
                        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                    />
                </div>

                {/* Profile row */}
                <div onClick={() => window.location.href = `/user/${user?.username}`}
                    style={{
                        display: 'flex', alignItems: 'center', gap: '10px',
                        padding: '10px 12px', borderRadius: 'var(--radius-lg)',
                        cursor: 'pointer', marginBottom: '4px',
                        transition: 'background 0.15s',
                    }}
                    onMouseOver={e => e.currentTarget.style.background = 'var(--hover-bg)'}
                    onMouseOut={e => e.currentTarget.style.background = 'transparent'}>
                    <div style={M.getAvatar(38, avatarUrl)}>
                        {!avatarUrl && user?.username?.[0]?.toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: 0, fontSize: '13px', fontWeight: '600',
                            color: 'var(--text-primary)', overflow: 'hidden',
                            textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap' }}>
                                    {profile?.fullName || user?.username}
                                </span>
                                {(user?.isVerified ?? profile?.isVerified) && <VerifiedBadge size={13} />}
                            </span>
                        </p>
                        <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-muted)',
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            @{user?.username}
                        </p>
                    </div>
                </div>

                {/* Stats */}
                <div style={{ display: 'flex', marginBottom: '8px', padding: '6px 4px' }}>
                    {[
                        { label: 'Posts',     value: counts.posts },
                        { label: 'Followers', value: counts.followers },
                        { label: 'Following', value: counts.following },
                    ].map((s, i) => (
                        <div key={s.label} style={{
                            flex: 1, textAlign: 'center',
                            borderRight: i < 2 ? '1px solid var(--border-light)' : 'none',
                        }}>
                            <p style={{ margin: 0, fontSize: '14px', fontWeight: '700',
                                color: 'var(--text-primary)' }}>{s.value}</p>
                            <p style={{ margin: 0, fontSize: '10px',
                                color: 'var(--text-faint)' }}>{s.label}</p>
                        </div>
                    ))}
                </div>

                {/* Logout */}
                <div onClick={logout}
                    style={{
                        display: 'flex', alignItems: 'center', gap: '14px',
                        padding: '10px 12px', borderRadius: 'var(--radius-lg)',
                        cursor: 'pointer', color: 'var(--danger)',
                        fontSize: '14px', fontWeight: '500',
                        transition: 'background 0.15s',
                    }}
                    onMouseOver={e => e.currentTarget.style.background = 'var(--hover-bg)'}
                    onMouseOut={e => e.currentTarget.style.background = 'transparent'}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
                        <polyline points="16 17 21 12 16 7"/>
                        <line x1="21" y1="12" x2="9" y2="12"/>
                    </svg>
                    <span>Logout</span>
                </div>
            </div>
        </div>
    );
};

export default Sidebar;