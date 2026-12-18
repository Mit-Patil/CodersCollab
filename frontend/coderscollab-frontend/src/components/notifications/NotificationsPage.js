import { API_URL, asset } from '../../config';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getFollowRequests, acceptFollowRequest,
    rejectFollowRequest } from '../../api/followerApi';
import * as M from '../../styles/mixins';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import ConfirmModal from '../common/ConfirmModal';
import VerifiedBadge from '../common/VerifiedBadge';


const BASE = `${API_URL}`;

const timeAgo = (d) => {
    if (!d) return '';
    const s = Math.floor((new Date() - new Date(d)) / 1000);
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s/60)}m ago`;
    if (s < 86400) return `${Math.floor(s/3600)}h ago`;
    return `${Math.floor(s/86400)}d ago`;
};

const NOTIF_ICON = {
    LIKE:         '❤️',
    COMMENT:      '💬',
    FOLLOW:       '👤',
    MENTION:      '📢',
    ANNOUNCEMENT: '📢',
    ADMIN_ACTION: '⚠️',
};

const stripCaption = (content = '') => {
    if (!content) return '';

    return content
        // remove any CAPTION / ENDCAPTION variants with flexible %
        .replace(/%+CAPTION%+/gi, '')
        .replace(/%+ENDCAPTION%+/gi, '')

        // remove broken leftover tokens like %%ENDCAPTION or ENDCAPTION%%
        .replace(/ENDCAPTION/gi, '')

        // remove leftover % symbols if they remain alone
        .replace(/%+/g, '')

        // remove wrapping quotes if backend adds them
        .replace(/^["']+|["']+$/g, '')

        // cleanup extra spaces/newlines
        .replace(/\s+/g, ' ')
        .trim();
};

const NotificationsPage = () => {
    const [tab,           setTab]          = useState('activity');
    const [requests,      setRequests]     = useState([]);
    const [reqLoading,    setReqLoading]   = useState(true);
    const [actionLoading, setActionLoading]= useState({});
    const [notifs,        setNotifs]       = useState([]);
    const [notifLoading,  setNotifLoading] = useState(true);
    const [search,        setSearch]       = useState('');
    const { token, user } = useAuth();
    const [rejectConfirm, setRejectConfirm] = useState(null);

    useEffect(() => {
        loadRequests();
        loadNotifications();
    }, []);

    useEffect(() => {
        if (!token || !user?.id) return;

        const client = new Client({
            webSocketFactory: () => new SockJS(`${BASE}/ws`),
            connectHeaders: { token },
            reconnectDelay: 5000,
            onConnect: () => {
                client.subscribe(
                    `/topic/user/${user.id}/notifications`,
                    (frame) => {
                        try {
                            const notification = JSON.parse(frame.body);

                            if (notification.type === 'ANNOUNCEMENT_UPDATED') {
                                // Update existing notification message in state
                                setNotifs(prev => prev.map(n =>
                                    n.type === 'ANNOUNCEMENT' &&
                                    n.announcementId === notification.announcementId
                                        ? { ...n, message: notification.message }
                                        : n
                                ));
                                return;
                            }

                            if (notification.type === 'ANNOUNCEMENT_DELETED') {
                                setNotifs(prev => prev.filter(n =>
                                    !(n.type === 'ANNOUNCEMENT' &&
                                    n.announcementId === notification.announcementId)
                                ));
                                return;
                            }

                            // Normal new notification — add to top
                            setNotifs(prev => [notification, ...prev]);
                        } catch (e) {
                            // If parse fails, just reload
                            loadNotifications();
                        }
                    }
                );
            },
            onStompError: () => {},
        });

        client.activate();
        return () => client.deactivate();
    }, [token, user?.id]);

    const loadRequests = async () => {
        setReqLoading(true);
        try {
            const data = await getFollowRequests(token);
            setRequests(data || []);
        } catch(e) { console.error(e); }
        finally { setReqLoading(false); }
    };

    const loadNotifications = async () => {
        setNotifLoading(true);
        try {
            const r = await fetch(`${BASE}/api/notifications`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (r.ok) {
                const data = await r.json();
                const arr = Array.isArray(data) ? data : [];
                // Sort by createdAt DESC — works after Jackson fix
                // Fallback: reverse array order (backend returns ASC)
                const sorted = arr.sort((a, b) => {
                    const da = new Date(a.createdAt);
                    const db = new Date(b.createdAt);
                    // If dates are invalid (old format), just reverse array
                    if (isNaN(da) || isNaN(db)) return 0;
                    return db - da;
                });
                // Extra safety — if sort didn't work, reverse
                const allInvalid = sorted.every(n => isNaN(new Date(n.createdAt)));
                setNotifs(allInvalid ? [...arr].reverse() : sorted);
            }
        } catch(e) { console.error(e); }
        finally { setNotifLoading(false); }
    };

    const markAllRead = async () => {
        try {
            await fetch(`${BASE}/api/notifications/read-all`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}` }
            });
            setNotifs(p => p.map(n => ({ ...n, read: true })));
        } catch(e) {}
    };

    const markOneRead = async (notif) => {
        if (!notif.read) {
            await fetch(`${BASE}/api/notifications/${notif.id}/read`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}` }
            }).catch(() => {});
            setNotifs(p => p.map(n =>
                n.id === notif.id ? { ...n, read: true } : n));
        }
        // Navigate
        if (notif.postId) window.location.href = `/post/${notif.postId}`;
        else if (notif.actorUsername)
            window.location.href = `/user/${notif.actorUsername}`;
    };

    const handleAction = async (userId, action) => {
        setActionLoading(p => ({ ...p, [userId]: action }));
        try {
            if (action === 'accept')
                await acceptFollowRequest(token, userId);
            else
                await rejectFollowRequest(token, userId);
            setRequests(p => p.filter(r => r.userId !== userId));
        } catch(e) { console.error(e); }
        finally { setActionLoading(p => ({ ...p, [userId]: null })); }
    };

    const unread = notifs.filter(n => !n.read).length;

    const filteredReqs = requests.filter(r =>
        r.username?.toLowerCase().includes(search.toLowerCase()) ||
        r.fullName?.toLowerCase().includes(search.toLowerCase()));

const TABS = [
    { key: 'activity', label: 'Activity', count: unread },
    { key: 'requests', label: 'Follow Requests', count: requests.length },
];

    return (
        <div style={{ maxWidth: '680px', margin: '0 auto',
            padding: '1.5rem 1.5rem' }}>

            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center',
                justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0, fontSize: '22px',
                    fontWeight: '700', color: 'var(--text-primary)' }}>
                    Notifications
                </h2>
                {tab === 'activity' && unread > 0 && (
                    <button onClick={markAllRead}
                        className="btn-secondary"
                        style={{ fontSize: '13px', padding: '6px 14px' }}>
                        Mark all read
                    </button>
                )}
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex',
                borderBottom: '1px solid var(--border)',
                marginBottom: '1.5rem' }}>
                {TABS.map(t => (
                    <button key={t.key}
                        onClick={() => { setTab(t.key); setSearch(''); }}
                        style={{
                            padding: '10px 20px', fontSize: '14px',
                            fontWeight: tab === t.key ? '600' : '400',
                            color: tab === t.key
                                ? 'var(--primary)' : 'var(--text-muted)',
                            background: 'transparent', border: 'none',
                            borderBottom: tab === t.key
                                ? '2px solid var(--primary)'
                                : '2px solid transparent',
                            cursor: 'pointer', transition: 'all 0.15s',
                            marginBottom: '-1px',
                            display: 'flex', alignItems: 'center', gap: '8px',
                        }}>
                        {t.label}
                        {t.count > 0 && (
                            <span style={{
                                background: tab === t.key
                                    ? 'var(--primary)' : 'var(--danger)',
                                color: '#fff', borderRadius: '10px',
                                padding: '1px 7px', fontSize: '11px',
                                fontWeight: '700' }}>
                                {t.count > 99 ? '99+' : t.count}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {/* ── ACTIVITY TAB ── */}
            {tab === 'activity' && (
                notifLoading ? (
                    <p style={{ color: 'var(--text-muted)',
                        textAlign: 'center', padding: '3rem' }}>
                        Loading...
                    </p>
                ) : notifs.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '4rem 0' }}>
                        <div style={{ fontSize: '48px', marginBottom: '12px' }}>🔔</div>
                        <p style={{ fontSize: '16px', fontWeight: '600',
                            color: 'var(--text-primary)', margin: '0 0 6px' }}>
                            No activity yet
                        </p>
                        <p style={{ fontSize: '13px',
                            color: 'var(--text-muted)', margin: 0 }}>
                            Likes, comments and new followers will appear here
                        </p>
                    </div>
                ) : (
                    <div style={{ display: 'flex',
                        flexDirection: 'column', gap: '2px' }}>
                        {notifs.map(n => {
                            const pic = n.actorProfilePicture
                                ? `${asset(n.actorProfilePicture)}` : null;
                            return (
                                <div key={n.id}
                                    onClick={() => markOneRead(n)}
                                    style={{
                                        display: 'flex', alignItems: 'center',
                                        gap: '12px', padding: '12px 14px',
                                        borderRadius: 'var(--radius-md)',
                                        cursor: 'pointer',
                                        background: n.read
                                            ? 'transparent' : 'var(--primary-bg)',
                                        borderLeft: n.read
                                            ? '3px solid transparent'
                                            : '3px solid var(--primary)',
                                        transition: 'background 0.15s',
                                    }}
                                    onMouseOver={e =>
                                        e.currentTarget.style.background =
                                        n.read ? 'var(--hover-bg)' : 'var(--primary-bg)'}
                                    onMouseOut={e =>
                                        e.currentTarget.style.background =
                                        n.read ? 'transparent' : 'var(--primary-bg)'}>

                                    {/* Avatar + type icon */}
                                    <div style={{ position: 'relative',
                                        flexShrink: 0 }}>
                                        <div style={M.getAvatar(44, pic)}>
                                            {!pic && n.actorUsername?.[0]?.toUpperCase()}
                                        </div>
                                        <div style={{
                                            position: 'absolute',
                                            bottom: '-3px', right: '-3px',
                                            fontSize: '13px',
                                            lineHeight: 1,
                                        }}>
                                            {NOTIF_ICON[n.type] || '🔔'}
                                        </div>
                                    </div>

                                    {/* Text */}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <p style={{ margin: 0, fontSize: '14px',
                                            color: 'var(--text-primary)',
                                            lineHeight: '1.4' }}>
                                            <span style={{ fontWeight: '600',
                                                display: 'inline-flex', alignItems: 'center',
                                                gap: '3px', verticalAlign: 'middle' }}>
                                                @{n.actorUsername}
                                                {n.actorIsVerified && <VerifiedBadge size={12} />}
                                            </span>
                                            {' '}{stripCaption(String(n.message))}
                                        </p>
                                        {n.postPreview && (
                                            <p style={{ margin: '3px 0 0',
                                                fontSize: '12px',
                                                color: 'var(--text-muted)',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap' }}>
                                                "{stripCaption(n.postPreview)}"
                                            </p>
                                        )}
                                        <p style={{ margin: '3px 0 0',
                                            fontSize: '11px',
                                            color: 'var(--text-faint)' }}>
                                            {timeAgo(n.createdAt)}
                                        </p>
                                    </div>

                                    {/* Unread dot */}
                                    {!n.read && (
                                        <div style={{
                                            width: '8px', height: '8px',
                                            borderRadius: '50%',
                                            background: 'var(--primary)',
                                            flexShrink: 0,
                                        }}/>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )
            )}

            {/* ── FOLLOW REQUESTS TAB ── */}
            {tab === 'requests' && (
                <div>
                    {requests.length > 3 && (
                        <input value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search requests..."
                            className="input"
                            style={{ marginBottom: '1rem', fontSize: '13px' }}/>
                    )}
                    {reqLoading ? (
                        <p style={{ color: 'var(--text-muted)',
                            textAlign: 'center', padding: '3rem' }}>
                            Loading...
                        </p>
                    ) : filteredReqs.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '4rem 0' }}>
                            <div style={{ fontSize: '48px', marginBottom: '12px' }}>
                                🔔
                            </div>
                            <p style={{ fontSize: '16px', fontWeight: '600',
                                color: 'var(--text-primary)', margin: '0 0 6px' }}>
                                No pending requests
                            </p>
                            <p style={{ fontSize: '13px',
                                color: 'var(--text-muted)', margin: 0 }}>
                                {search ? 'No results found'
                                    : 'Follow requests from private accounts appear here'}
                            </p>
                        </div>
                    ) : (
                        <div style={{ display: 'flex',
                            flexDirection: 'column', gap: '10px' }}>
                            {filteredReqs.map(req => {
                                const url = req.profilePictureUrl
                                    ? `${asset(req.profilePictureUrl)}` : null;
                                const busy = actionLoading[req.userId];
                                return (
                                    <div key={req.userId}
                                        className="card-solid"
                                        style={{ display: 'flex',
                                            alignItems: 'center',
                                            gap: '12px',
                                            padding: '14px 16px' }}>
                                        <div
                                            onClick={() =>
                                                window.location.href =
                                                `/user/${req.username}`}
                                            style={{
                                                ...M.getAvatar(48, url),
                                                cursor: 'pointer',
                                                flexShrink: 0,
                                            }}>
                                            {!url && req.username?.[0]?.toUpperCase()}
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <p
                                                onClick={() =>
                                                    window.location.href = `/user/${req.username}`}
                                                style={{
                                                    fontSize: '14px',
                                                    fontWeight: '600',
                                                    margin: 0,
                                                    color: 'var(--text-primary)',
                                                    cursor: 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '4px'
                                                }}
                                            >
                                                @{req.username}
                                                {req.isVerified && <VerifiedBadge size={12} />}
                                            </p>
                                            {req.fullName && (
                                                <p style={{ fontSize: '12px',
                                                    color: 'var(--text-muted)',
                                                    margin: '2px 0 0' }}>
                                                    {req.fullName}
                                                </p>
                                            )}
                                        </div>
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            <button
                                                onClick={() =>
                                                    handleAction(req.userId, 'accept')}
                                                disabled={!!busy}
                                                className="btn-primary"
                                                style={{ padding: '7px 16px',
                                                    fontSize: '13px' }}>
                                                {busy === 'accept' ? '...' : 'Accept'}
                                            </button>
                                            <button
                                                onClick={() => setRejectConfirm(req.userId)}
                                                disabled={!!busy}
                                                className="btn-danger"
                                                style={{ padding: '7px 16px',
                                                    fontSize: '13px' }}>
                                                {busy === 'reject' ? '...' : 'Decline'}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            <ConfirmModal
                show={!!rejectConfirm}
                icon="🔔"
                iconBg="var(--hover-bg)"
                title="Decline Request?"
                message="Are you sure you want to decline this follow request?"
                confirmLabel="Decline"
                confirmClass="btn-danger"
                onConfirm={() => {
                    handleAction(rejectConfirm, 'reject');
                    setRejectConfirm(null);
                }}
                onCancel={() => setRejectConfirm(null)}
            />

        </div>
    );
};

export default NotificationsPage;