import useIsMobile from '../../hooks/useIsMobile';
import { API_URL, asset } from '../../config';
// src/components/admin/AdminPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import axios from 'axios';
import {
    getDashboardStats, getAdminUsers, banUser, unbanUser,
    toggleVerified, deleteAdminUser,
    getAdminPosts, togglePinPost, toggleFeaturePost,
    deleteAdminPost,
    getAdminComments, deleteAdminComment,
    getAdminGroups, deleteAdminGroup,
    getReports, resolveReport,
    sendAnnouncement, getAnnouncements
} from '../../api/adminApi';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, BarChart, Bar
} from 'recharts';
import Sidebar from '../common/Sidebar';
import VerifiedBadge from '../common/VerifiedBadge';
import ConfirmModal from '../common/ConfirmModal';

const BASE = `${API_URL}`;

const timeAgo = (d) => {
    if (!d) return '';
    const s = Math.floor((new Date() - new Date(d)) / 1000);
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
};

// ── Stat Card ──────────────────────────────────────
const StatCard = ({ label, value, icon, color, sub }) => (
    <div style={{
        background: 'var(--card-bg-solid)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        padding: '20px',
        display: 'flex', alignItems: 'center',
        gap: '16px' }}>
        <div style={{
            width: '52px', height: '52px',
            borderRadius: '14px',
            background: color + '22',
            display: 'flex', alignItems: 'center',
            justifyContent: 'center',
            fontSize: '24px', flexShrink: 0 }}>
            {icon}
        </div>
        <div>
            <p style={{ margin: 0, fontSize: '28px',
                fontWeight: '700',
                color: 'var(--text-primary)' }}>
                {value?.toLocaleString() ?? '—'}
            </p>
            <p style={{ margin: '2px 0 0', fontSize: '12px',
                color: 'var(--text-muted)' }}>
                {label}
            </p>
            {sub && (
                <p style={{ margin: '2px 0 0', fontSize: '11px',
                    color: color }}>
                    {sub}
                </p>
            )}
        </div>
    </div>
);

const PopularPostCard = ({ id, content, likes, rank }) => {
    const [hovered, setHovered] = useState(false);
    const isCode = content?.startsWith('print')
        || content?.includes('{')
        || content?.includes('<');

    return (
        <div
            onClick={() => window.location.href = `/post/${id}`}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            style={{
                position: 'relative',
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                cursor: 'pointer',
                background: 'var(--hover-bg)',
                border: '1px solid var(--border)',
                transition: 'transform .2s, box-shadow .2s',
                transform: hovered ? 'scale(1.03)' : 'none',
                boxShadow: hovered
                    ? '0 8px 24px rgba(0,0,0,0.3)' : 'none',
                aspectRatio: '1' }}>

            {/* Content preview */}
            <div style={{
                width: '100%', height: '100%',
                display: 'flex', alignItems: 'center',
                justifyContent: 'center', padding: '10px',
                background: isCode ? '#0d1117' : 'var(--hover-bg)',
                overflow: 'hidden' }}>
                <p style={{
                    margin: 0,
                    fontSize: isCode ? '9px' : '11px',
                    color: isCode ? '#d4d4d4'
                        : 'var(--text-secondary)',
                    fontFamily: isCode ? 'monospace' : 'inherit',
                    lineHeight: '1.4', overflow: 'hidden',
                    display: '-webkit-box',
                    WebkitLineClamp: 5,
                    WebkitBoxOrient: 'vertical',
                    textAlign: isCode ? 'left' : 'center' }}>
                    {stripCaption(content) || '📷 Media post'}
                </p>
            </div>

            {/* Rank badge */}
            <div style={{
                position: 'absolute', top: '6px', left: '6px',
                width: '20px', height: '20px',
                borderRadius: '50%',
                background: rank === 1 ? '#f59e0b'
                    : rank === 2 ? '#9ca3af'
                    : rank === 3 ? '#cd7f32'
                    : 'rgba(0,0,0,0.5)',
                display: 'flex', alignItems: 'center',
                justifyContent: 'center',
                fontSize: '10px', fontWeight: '700',
                color: '#fff' }}>
                {rank}
            </div>

            {/* Hover overlay */}
            {hovered && (
                <div style={{
                    position: 'absolute', inset: 0,
                    background: 'rgba(0,0,0,0.65)',
                    display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center',
                    gap: '6px' }}>
                    <span style={{ color: '#fff',
                        fontSize: '13px', fontWeight: '700' }}>
                        ❤️ {likes}
                    </span>
                    <span style={{ color: 'rgba(255,255,255,0.7)',
                        fontSize: '10px' }}>
                        View Post
                    </span>
                </div>
            )}
        </div>
    );
};

// ── Search + Pagination bar ────────────────────────
const TableToolbar = ({ search, onSearch,
        placeholder, page, onPage, hasMore }) => (
    <div style={{ display: 'flex', gap: '10px',
        alignItems: 'center', marginBottom: '16px',
        flexWrap: 'wrap' }}>
        <input
            value={search}
            onChange={e => onSearch(e.target.value)}
            placeholder={placeholder}
            className="input"
            style={{ flex: 1, minWidth: '200px',
                fontSize: '13px' }} />
        <div style={{ display: 'flex',
            gap: '6px', alignItems: 'center' }}>
            <button
                onClick={() => onPage(p => Math.max(0, p - 1))}
                disabled={page === 0}
                className="btn-secondary"
                style={{ padding: '6px 12px',
                    fontSize: '12px' }}>
                ← Prev
            </button>
            <span style={{ fontSize: '12px',
                color: 'var(--text-muted)',
                padding: '0 6px' }}>
                Page {page + 1}
            </span>
            <button
                onClick={() => onPage(p => p + 1)}
                disabled={!hasMore}
                className="btn-secondary"
                style={{ padding: '6px 12px',
                    fontSize: '12px' }}>
                Next →
            </button>
        </div>
    </div>
);



// ══════════════════════════════════════════════════
// ── DASHBOARD TAB ─────────────────────────────────
// ══════════════════════════════════════════════════
const DashboardTab = ({ token }) => {
    const isMobile = useIsMobile();
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        getDashboardStats(token)
            .then(setStats)
            .catch(console.error)
            .finally(() => setLoading(false));
    }, [token]);

    if (loading) return (
        <div style={{ textAlign: 'center',
            padding: '4rem',
            color: 'var(--text-muted)' }}>
            Loading stats...
        </div>
    );

    // Format daily chart data
    const signupData = (stats?.dailySignups || []).map(
        ([day, count]) => ({
            day: day?.split('T')[0] || day,
            signups: Number(count)
        }));

    const postData = (stats?.dailyPosts || []).map(
        ([day, count]) => ({
            day: day?.split('T')[0] || day,
            posts: Number(count)
        }));

    return (
        <div style={{ display: 'flex',
            flexDirection: 'column', gap: '24px' }}>

            {/* Stat cards */}
            <div style={{ display: 'grid',
                gridTemplateColumns:
                    'repeat(auto-fill, minmax(200px, 1fr))',
                gap: '16px' }}>
                <StatCard label="Total Users"
                    value={stats?.totalUsers}
                    icon="👥" color="#4a9eff"
                    sub={`+${stats?.recentSignups || 0} this week`} />
                <StatCard label="Total Posts"
                    value={stats?.totalPosts}
                    icon="📝" color="#3fb950"
                    sub={`+${stats?.recentPosts || 0} this week`} />
                <StatCard label="Total Groups"
                    value={stats?.totalGroups}
                    icon="👥" color="#8b5cf6" />
                <StatCard label="Messages"
                    value={(stats?.totalMessages || 0)
                        + (stats?.totalGroupMessages || 0)}
                    icon="💬" color="#f59e0b" />
                <StatCard label="Pending Reports"
                    value={stats?.pendingReports}
                    icon="🚨" color="#f87171" />
                <StatCard label="Banned Users"
                    value={stats?.bannedUsers}
                    icon="🚫" color="#f87171" />
            </div>

            {/* Charts */}
            <div style={{ display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
                gap: '16px' }}>

                {/* Signups chart */}
                <div style={{
                    background: 'var(--card-bg-solid)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-lg)',
                    padding: '20px' }}>
                    <p style={{ margin: '0 0 16px',
                        fontSize: '14px', fontWeight: '600',
                        color: 'var(--text-primary)' }}>
                        New Users (14 days)
                    </p>
                    <ResponsiveContainer
                        width="100%" height={180}>
                        <LineChart data={signupData}>
                            <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="var(--border)" />
                            <XAxis dataKey="day"
                                tick={{ fontSize: 10,
                                    fill: 'var(--text-faint)' }}
                                tickFormatter={d =>
                                    d?.slice(5)} />
                            <YAxis
                                tick={{ fontSize: 10,
                                    fill: 'var(--text-faint)' }} />
                            <Tooltip
                                contentStyle={{
                                    background:
                                        'var(--modal-bg)',
                                    border:
                                        '1px solid var(--border)',
                                    borderRadius: '8px',
                                    fontSize: '12px' }} />
                            <Line type="monotone"
                                dataKey="signups"
                                stroke="#4a9eff"
                                strokeWidth={2}
                                dot={false} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>

                {/* Posts chart */}
                <div style={{
                    background: 'var(--card-bg-solid)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-lg)',
                    padding: '20px' }}>
                    <p style={{ margin: '0 0 16px',
                        fontSize: '14px', fontWeight: '600',
                        color: 'var(--text-primary)' }}>
                        New Posts (14 days)
                    </p>
                    <ResponsiveContainer
                        width="100%" height={180}>
                        <BarChart data={postData}>
                            <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="var(--border)" />
                            <XAxis dataKey="day"
                                tick={{ fontSize: 10,
                                    fill: 'var(--text-faint)' }}
                                tickFormatter={d =>
                                    d?.slice(5)} />
                            <YAxis
                                tick={{ fontSize: 10,
                                    fill: 'var(--text-faint)' }} />
                            <Tooltip
                                contentStyle={{
                                    background:
                                        'var(--modal-bg)',
                                    border:
                                        '1px solid var(--border)',
                                    borderRadius: '8px',
                                    fontSize: '12px' }} />
                            <Bar dataKey="posts"
                                fill="#3fb950"
                                radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Popular posts + active users */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

                {/* Popular Posts */}
                <div style={{
                    background: 'var(--card-bg-solid)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-lg)',
                    padding: '20px' }}>

                    <p style={{ margin: '0 0 16px', fontSize: '14px',
                        fontWeight: '600', color: 'var(--text-primary)' }}>
                        🔥 Popular Posts
                    </p>

                    {(stats?.popularPosts || []).length === 0 ? (
                        <p style={{ color: 'var(--text-faint)', fontSize: '13px',
                            textAlign: 'center', padding: '1rem 0' }}>
                            No posts yet
                        </p>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {(stats?.popularPosts || []).map(([id, content, likes], i) => (
                                <div key={id}
                                    onClick={() => window.location.href = `/post/${id}`}
                                    style={{
                                        display: 'flex', alignItems: 'center',
                                        gap: '12px', padding: '12px 14px',
                                        borderRadius: 'var(--radius-md)',
                                        cursor: 'pointer',
                                        background: 'var(--hover-bg)',
                                        border: '1px solid var(--border)',
                                        transition: 'all 0.15s',
                                        borderLeft: `3px solid ${
                                            i === 0 ? '#f59e0b'
                                            : i === 1 ? '#9ca3af'
                                            : i === 2 ? '#cd7f32'
                                            : 'var(--border)'}` }}
                                    onMouseOver={e => {
                                        e.currentTarget.style.background = 'var(--input-bg)';
                                        e.currentTarget.style.borderColor = 'var(--primary)';
                                    }}
                                    onMouseOut={e => {
                                        e.currentTarget.style.background = 'var(--hover-bg)';
                                        e.currentTarget.style.borderColor = 'var(--border)';
                                    }}>

                                    {/* Rank */}
                                    <div style={{
                                        width: '28px', height: '28px', flexShrink: 0,
                                        borderRadius: '50%', display: 'flex',
                                        alignItems: 'center', justifyContent: 'center',
                                        fontSize: i < 3 ? '16px' : '12px',
                                        fontWeight: '700',
                                        background: i === 0 ? 'rgba(245,158,11,0.15)'
                                            : i === 1 ? 'rgba(156,163,175,0.15)'
                                            : i === 2 ? 'rgba(205,127,50,0.15)'
                                            : 'var(--border)',
                                        color: i === 0 ? '#f59e0b'
                                            : i === 1 ? '#9ca3af'
                                            : i === 2 ? '#cd7f32'
                                            : 'var(--text-faint)' }}>
                                        {i === 0 ? '🥇' : i === 1 ? '🥈'
                                            : i === 2 ? '🥉' : i + 1}
                                    </div>

                                    {/* Content */}
                                    <div style={{ flex: '1 1 170px', minWidth: 0 }}>
                                        <p style={{ margin: '0 0 2px', fontSize: '13px',
                                            fontWeight: '500',
                                            color: 'var(--text-primary)', overflow: 'hidden',
                                            textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {stripCaption(content) || '📷 Media post'}
                                        </p>
                                        <p style={{ margin: 0, fontSize: '11px',
                                            color: 'var(--text-faint)' }}>
                                            Post #{id}
                                        </p>
                                    </div>

                                    {/* Likes + bar */}
                                    <div style={{ display: 'flex', flexDirection: 'column',
                                        alignItems: 'flex-end', gap: '4px', flexShrink: 0 }}>
                                        <div style={{ display: 'flex', alignItems: 'center',
                                            gap: '4px', padding: '3px 8px',
                                            background: 'rgba(248,113,113,0.1)',
                                            borderRadius: 'var(--radius-xl)',
                                            border: '1px solid rgba(248,113,113,0.2)' }}>
                                            <span style={{ fontSize: '11px' }}>❤️</span>
                                            <span style={{ fontSize: '12px',
                                                fontWeight: '700', color: '#f87171' }}>
                                                {likes}
                                            </span>
                                        </div>
                                        {/* Mini bar */}
                                        <div style={{ width: '60px', height: '3px',
                                            background: 'var(--border)',
                                            borderRadius: '2px', overflow: 'hidden' }}>
                                            <div style={{
                                                height: '100%',
                                                width: `${Math.min(100, (likes / (stats?.popularPosts?.[0]?.[2] || 1)) * 100)}%`,
                                                background: i === 0 ? '#f59e0b'
                                                    : i === 1 ? '#9ca3af'
                                                    : i === 2 ? '#cd7f32'
                                                    : 'var(--primary)',
                                                borderRadius: '2px',
                                                transition: 'width 0.5s ease'
                                            }} />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Most Active Users — below popular posts */}
                <div style={{
                    background: 'var(--card-bg-solid)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-lg)',
                    padding: '20px' }}>
                    <p style={{ margin: '0 0 14px', fontSize: '14px',
                        fontWeight: '600', color: 'var(--text-primary)' }}>
                        ⚡ Most Active Users
                    </p>
                    {(stats?.activeUsers || []).map(
                        ([id, username, count, profilePictureUrl, isVerified], i) => (
                        <div key={id} style={{
                            display: 'flex', alignItems: 'center',
                            gap: '10px', padding: '8px 10px',
                            borderRadius: 'var(--radius-md)',
                            marginBottom: '4px',
                            background: 'var(--hover-bg)',
                            cursor: 'pointer',
                            transition: 'background 0.15s' }}
                            onClick={() => window.location.href = `/user/${username}`}
                            onMouseOver={e => e.currentTarget.style.background = 'var(--input-bg)'}
                            onMouseOut={e => e.currentTarget.style.background = 'var(--hover-bg)'}>

                            {/* Rank badge */}
                            <div style={{
                                width: '22px', height: '22px', borderRadius: '50%',
                                background: i === 0 ? '#f59e0b22' : i === 1 ? '#9ca3af22'
                                    : i === 2 ? '#cd7f3222' : 'var(--border)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: '11px', fontWeight: '700', flexShrink: 0,
                                color: i === 0 ? '#f59e0b' : i === 1 ? '#9ca3af'
                                    : i === 2 ? '#cd7f32' : 'var(--text-faint)' }}>
                                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}
                            </div>

                            {/* Avatar */}
                            <div style={{
                                width: '36px', height: '36px', borderRadius: '50%',
                                background: 'var(--primary)', display: 'flex',
                                alignItems: 'center', justifyContent: 'center',
                                fontSize: '14px', fontWeight: '700', color: '#fff',
                                overflow: 'hidden', flexShrink: 0 }}>
                                {profilePictureUrl ? (
                                    <img src={`${asset(profilePictureUrl)}`}
                                        alt={username}
                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : username?.[0]?.toUpperCase()}
                            </div>

                            {/* Name + verified */}
                            <div style={{ flex: '1 1 170px', minWidth: 0 }}>
                                <p style={{ margin: 0, fontSize: '13px', fontWeight: '600',
                                    color: 'var(--text-primary)', display: 'flex',
                                    alignItems: 'center', gap: '4px' }}>
                                    @{username}
                                    {isVerified && <VerifiedBadge size={13} />}
                                </p>
                            </div>

                            <span style={{ fontSize: '11px', color: 'var(--primary)',
                                fontWeight: '600', flexShrink: 0 }}>
                                {count} posts
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

// ══════════════════════════════════════════════════
// ── USERS TAB ─────────────────────────────────────
// ══════════════════════════════════════════════════
const UsersTab = ({ token }) => {
    const [users, setUsers] = useState([]);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(0);
    const [loading, setLoading] = useState(false);
    const [confirm, setConfirm] = useState(null);
    const [banModal, setBanModal] = useState(null);
    const [banReason, setBanReason] = useState('');
    const [banUntil, setBanUntil] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = await getAdminUsers(
                token, search, page);
            setUsers(data);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }, [token, search, page]);

    useEffect(() => {
        const t = setTimeout(load, 400);
        return () => clearTimeout(t);
    }, [load]);

    const handleBan = async () => {
        try {
            await banUser(token, banModal.id,
                banReason,
                banUntil || null);
            setBanModal(null);
            setBanReason('');
            setBanUntil('');
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        }
    };

    const handleUnban = async (userId) => {
        try {
            await unbanUser(token, userId);
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        }
    };

    const handleVerify = async (userId) => {
        try {
            await toggleVerified(token, userId);
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        }
    };

    const handleDelete = async (userId) => {
        try {
            await deleteAdminUser(token, userId);
            setConfirm(null);
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        }
    };


    return (
        <div>
            <TableToolbar
                search={search}
                onSearch={v => { setSearch(v); setPage(0); }}
                placeholder="Search users by name or email..."
                page={page} onPage={setPage}
                hasMore={users.length === 20} />

            {loading ? (
                <div style={{ textAlign: 'center',
                    padding: '3rem',
                    color: 'var(--text-muted)' }}>
                    Loading...
                </div>
            ) : (
                <div style={{ display: 'flex',
                    flexDirection: 'column', gap: '8px' }}>
                    {users.map(u => (
                        <div key={u.id} style={{
                            background: 'var(--card-bg-solid)',
                            border: '1px solid var(--border)',
                            borderRadius: 'var(--radius-md)',
                            padding: '14px 16px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px 14px', flexWrap: 'wrap',
                            opacity: u.isBanned ? 0.7 : 1 }}>

                            {/* Avatar */}
                            <div style={{
                                width: '42px', height: '42px',
                                borderRadius: '50%',
                                background: 'var(--primary)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '16px',
                                fontWeight: '700',
                                color: '#fff',
                                overflow: 'hidden',
                                flexShrink: 0 }}>
                                {u.profilePictureUrl ? (
                                    <img
                                        src={`${asset(u.profilePictureUrl)}`}
                                        alt={u.username}
                                        style={{ width: '100%',
                                            height: '100%',
                                            objectFit: 'cover' }} />
                                ) : u.username?.[0]?.toUpperCase()}
                            </div>

                            {/* Info */}
                            <div style={{ flex: '1 1 170px',
                                minWidth: 0 }}>
                                <div style={{ display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    flexWrap: 'wrap' }}>
                                    <span style={{
                                        fontSize: '14px',
                                        fontWeight: '600',
                                        color: 'var(--text-primary)' }}>
                                        {u.fullName || u.username}
                                    </span>
                                    <span style={{
                                        fontSize: '11px',
                                        color: 'var(--text-muted)' }}>
                                        @{u.username}
                                    </span>
                                        {u.isVerified && <VerifiedBadge size={14} />}
                                    {u.isBanned && (
                                        <span style={{
                                            fontSize: '10px',
                                            padding: '2px 6px',
                                            background:
                                                'var(--danger-bg)',
                                            color: 'var(--danger)',
                                            borderRadius: '6px' }}>
                                            BANNED
                                        </span>
                                    )}
                                    {u.role === 'ADMIN' && (
                                        <span style={{
                                            fontSize: '10px',
                                            padding: '2px 6px',
                                            background:
                                                'rgba(139,92,246,0.15)',
                                            color: '#8b5cf6',
                                            borderRadius: '6px' }}>
                                            ADMIN
                                        </span>
                                    )}
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap',
                                    gap: '2px 12px',
                                    marginTop: '3px' }}>
                                    <span style={{
                                        fontSize: '11px',
                                        color: 'var(--text-faint)', wordBreak: 'break-all' }}>
                                        {u.email}
                                    </span>
                                    <span style={{
                                        fontSize: '11px',
                                        color: 'var(--text-faint)' }}>
                                        {u.postCount} posts
                                    </span>
                                    <span style={{
                                        fontSize: '11px',
                                        color: 'var(--text-faint)' }}>
                                        {u.followerCount} followers
                                    </span>
                                    <span style={{
                                        fontSize: '11px',
                                        color: 'var(--text-faint)' }}>
                                        Joined {timeAgo(u.createdAt)}
                                    </span>
                                </div>
                                {u.isBanned && u.banReason && (
                                    <p style={{ margin: '4px 0 0',
                                        fontSize: '11px',
                                        color: 'var(--danger)' }}>
                                        Reason: {u.banReason}
                                    </p>
                                )}
                            </div>

                            {/* Actions */}
                            {u.role !== 'ADMIN' && (
                                <div style={{ display: 'flex',
                                    gap: '6px', flexShrink: 0,
                                    flexWrap: 'wrap',
                                    justifyContent: 'flex-end' }}>
                                    <button
                                        onClick={() =>
                                            handleVerify(u.id)}
                                        style={{
                                            padding: '5px 10px',
                                            fontSize: '11px',
                                            cursor: 'pointer',
                                            background: u.isVerified
                                                ? 'transparent'
                                                : 'rgba(63,185,80,0.1)',
                                            color: u.isVerified
                                                ? 'var(--text-muted)'
                                                : '#3fb950',
                                            border: `1px solid ${u.isVerified
                                                ? 'var(--border)'
                                                : '#3fb950'}`,
                                            borderRadius: '6px' }}>
                                        {u.isVerified
                                            ? 'Unverify' :  <><VerifiedBadge size={14} /> Verify </>}
                                    </button>
                                    {u.isBanned ? (
                                        <button
                                            onClick={() =>
                                                handleUnban(u.id)}
                                            style={{
                                                padding: '5px 10px',
                                                fontSize: '11px',
                                                cursor: 'pointer',
                                                background:
                                                    'rgba(63,185,80,0.1)',
                                                color: '#3fb950',
                                                border:
                                                    '1px solid #3fb950',
                                                borderRadius: '6px' }}>
                                            Unban
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() =>
                                                setBanModal(u)}
                                            style={{
                                                padding: '5px 10px',
                                                fontSize: '11px',
                                                cursor: 'pointer',
                                                background:
                                                    'var(--danger-bg)',
                                                color: 'var(--danger)',
                                                border:
                                                    '1px solid var(--danger)',
                                                borderRadius: '6px' }}>
                                            🚫 Ban
                                        </button>
                                    )}
                                    <button
                                        onClick={() => setConfirm({
                                            title: 'Delete User',
                                            message: `Permanently delete @${u.username}? This cannot be undone.`,
                                            onConfirm: () =>
                                                handleDelete(u.id)
                                        })}
                                        style={{
                                            padding: '5px 10px',
                                            fontSize: '11px',
                                            cursor: 'pointer',
                                            background: 'transparent',
                                            color: 'var(--danger)',
                                            border:
                                                '1px solid var(--border)',
                                            borderRadius: '6px' }}>
                                        🗑️
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Ban Modal */}
            {banModal && (
                <div className="modal-overlay"
                    onClick={() => setBanModal(null)}>
                    <div className="modal-box"
                        style={{ maxWidth: '400px' }}
                        onClick={e => e.stopPropagation()}>
                        <h3 style={{ margin: '0 0 16px',
                            fontSize: '16px',
                            color: 'var(--text-primary)' }}>
                            Ban @{banModal.username}
                        </h3>
                        <div style={{ display: 'flex',
                            flexDirection: 'column',
                            gap: '12px' }}>
                            <div>
                                <label style={{
                                    fontSize: '12px',
                                    color: 'var(--text-muted)',
                                    display: 'block',
                                    marginBottom: '6px' }}>
                                    Reason *
                                </label>
                                <input
                                    value={banReason}
                                    onChange={e =>
                                        setBanReason(e.target.value)}
                                    placeholder="e.g. Spam, Harassment..."
                                    className="input"
                                    style={{ fontSize: '13px' }} />
                            </div>
                            <div>
                                <label style={{
                                    fontSize: '12px',
                                    color: 'var(--text-muted)',
                                    display: 'block',
                                    marginBottom: '6px' }}>
                                    Ban until (leave empty for permanent)
                                </label>
                                <input
                                    type="datetime-local"
                                    value={banUntil}
                                    onChange={e =>
                                        setBanUntil(e.target.value)}
                                    className="input"
                                    style={{ fontSize: '13px' }} />
                            </div>
                            <div style={{ display: 'flex',
                                gap: '8px',
                                justifyContent: 'flex-end',
                                marginTop: '8px' }}>
                                <button
                                    onClick={() => setBanModal(null)}
                                    className="btn-secondary"
                                    style={{ padding: '8px 16px' }}>
                                    Cancel
                                </button>
                                <button
                                    onClick={handleBan}
                                    disabled={!banReason.trim()}
                                    className="btn-danger"
                                    style={{ padding: '8px 16px' }}>
                                    Ban User
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {confirm && (
                <ConfirmModal
                    show={true}
                    icon="🗑️"
                    iconBg="var(--danger-bg)"
                    title={confirm.title}
                    message={confirm.message}
                    confirmLabel="Confirm"
                    confirmClass="btn-danger"
                    onConfirm={confirm.onConfirm}
                    onCancel={() => setConfirm(null)} />
            )}
        </div>
    );
};

// ══════════════════════════════════════════════════
// ── POSTS TAB ─────────────────────────────────────
// ══════════════════════════════════════════════════
const PostsTab = ({ token }) => {
    const [posts, setPosts] = useState([]);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('');
    const [page, setPage] = useState(0);
    const [loading, setLoading] = useState(false);
    const [confirm, setConfirm] = useState(null);
    const [typeFilter, setTypeFilter] = useState('');
    const [stackFilter, setStackFilter] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = await getAdminPosts(
                token, search, filter, page,
                typeFilter, stackFilter);
            setPosts(data);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }, [token, search, filter, page, typeFilter, stackFilter]);

    useEffect(() => {
        const t = setTimeout(load, 400);
        return () => clearTimeout(t);
    }, [load]);

    const handlePin = async (postId) => {
        try {
            await togglePinPost(token, postId);
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        }
    };

    const handleFeature = async (postId) => {
        try {
            await toggleFeaturePost(token, postId);
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        }
    };

    const handleDelete = async (postId) => {
        try {
            await deleteAdminPost(token, postId);
            setConfirm(null);
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        }
    };

    return (
        <div>
        <div style={{ display: 'flex', flexDirection: 'column',
            gap: '10px', marginBottom: '16px' }}>

            {/* Search row */}
            <div style={{ display: 'flex', gap: '8px' }}>
                <input
                    value={search}
                    onChange={e => {
                        setSearch(e.target.value);
                        setPage(0);
                    }}
                    placeholder="Search by content or @username..."
                    className="input"
                    style={{ flex: 1, fontSize: '13px' }} />
                <input
                    value={stackFilter}
                    onChange={e => {
                        setStackFilter(e.target.value);
                        setPage(0);
                    }}
                    placeholder="Filter by stack (e.g. React)..."
                    className="input"
                    style={{ width: '200px', fontSize: '13px' }} />
            </div>

            {/* Filter chips row */}
            <div style={{ display: 'flex', gap: '6px',
                flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: '11px',
                    color: 'var(--text-muted)',
                    fontWeight: '600' }}>Type:</span>
                {[
                    { val: '', label: 'All' },
                    { val: 'TEXT', label: '📝 Text' },
                    { val: 'CODE', label: '💻 Code' },
                    { val: 'IMAGE', label: '🖼️ Image' },
                ].map(f => (
                    <button key={f.val}
                        onClick={() => {
                            setTypeFilter(f.val);
                            setPage(0);
                        }}
                        className={typeFilter === f.val
                            ? 'btn-primary' : 'btn-secondary'}
                        style={{ padding: '5px 12px',
                            fontSize: '11px' }}>
                        {f.label}
                    </button>
                ))}

                <span style={{ fontSize: '11px',
                    color: 'var(--text-muted)',
                    fontWeight: '600',
                    marginLeft: '8px' }}>
                    Status:
                </span>
                {['', 'pinned', 'featured'].map(f => (
                    <button key={f}
                        onClick={() => {
                            setFilter(f); setPage(0);
                        }}
                        className={filter === f
                            ? 'btn-primary' : 'btn-secondary'}
                        style={{ padding: '5px 12px',
                            fontSize: '11px' }}>
                        {f === '' ? 'All'
                            : f === 'pinned' ? '📌 Pinned'
                            : '⭐ Featured'}
                    </button>
                ))}

                <div style={{ marginLeft: 'auto',
                    display: 'flex', gap: '6px',
                    alignItems: 'center' }}>
                    <button
                        onClick={() =>
                            setPage(p => Math.max(0, p - 1))}
                        disabled={page === 0}
                        className="btn-secondary"
                        style={{ padding: '5px 10px',
                            fontSize: '11px' }}>
                        ← Prev
                    </button>
                    <span style={{ fontSize: '12px',
                        color: 'var(--text-muted)' }}>
                        Page {page + 1}
                    </span>
                    <button
                        onClick={() => setPage(p => p + 1)}
                        disabled={posts.length < 20}
                        className="btn-secondary"
                        style={{ padding: '5px 10px',
                            fontSize: '11px' }}>
                        Next →
                    </button>
                </div>
            </div>
        </div>

            {loading ? (
                <div style={{ textAlign: 'center',
                    padding: '3rem',
                    color: 'var(--text-muted)' }}>
                    Loading...
                </div>
            ) : (
                <div style={{ display: 'flex',
                    flexDirection: 'column', gap: '8px' }}>
                    {posts.map(p => (
                        <div key={p.id} style={{
                            background: 'var(--card-bg-solid)',
                            border: `1px solid ${
                                p.isPinned
                                    ? 'var(--primary)'
                                    : 'var(--border)'}`,
                            borderRadius: 'var(--radius-md)',
                            padding: '14px 16px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px 14px', flexWrap: 'wrap' }}>

                            <div style={{ flex: '1 1 170px',
                                minWidth: 0 }}>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    marginBottom: '4px',
                                    flexWrap: 'wrap' }}>
                                    <span style={{
                                        fontSize: '12px', fontWeight: '600',
                                        color: 'var(--primary)',
                                        display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        @{p.username}
                                        {p.isVerified && <VerifiedBadge size={12} />}
                                    </span>
                                    <span style={{
                                        fontSize: '10px',
                                        padding: '1px 6px',
                                        background:
                                            'var(--input-bg)',
                                        color:
                                            'var(--text-secondary)',
                                        borderRadius: '6px' }}>
                                        {p.postType}
                                    </span>
                                    {p.isPinned && (
                                        <span style={{
                                            fontSize: '10px',
                                            padding: '1px 6px',
                                            background:
                                                'rgba(74,158,255,0.15)',
                                            color: 'var(--primary)',
                                            borderRadius: '6px' }}>
                                            📌 Pinned
                                        </span>
                                    )}
                                    {p.isFeatured && (
                                        <span style={{
                                            fontSize: '10px',
                                            padding: '1px 6px',
                                            background:
                                                'rgba(245,158,11,0.15)',
                                            color: '#f59e0b',
                                            borderRadius: '6px' }}>
                                            ⭐ Featured
                                        </span>
                                    )}
                                    <span style={{
                                        fontSize: '10px',
                                        color:
                                            'var(--text-faint)' }}>
                                        {timeAgo(p.createdAt)}
                                    </span>
                                </div>
                                <p style={{ margin: 0,
                                    fontSize: '13px',
                                    color: 'var(--text-primary)',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap' }}>
                                    {stripCaption(p.content) || '(media post)'}
                                </p>
                                <div style={{
                                    display: 'flex',
                                    gap: '10px',
                                    marginTop: '4px' }}>
                                    <span style={{
                                        fontSize: '11px',
                                        color:
                                            'var(--text-faint)' }}>
                                        ❤️ {p.likeCount} likes
                                    </span>
                                    <span style={{
                                        fontSize: '11px',
                                        color:
                                            'var(--text-faint)' }}>
                                        💬 {p.commentCount} comments
                                    </span>
                                </div>
                            </div>

                            <div style={{ display: 'flex',
                                gap: '6px', flexShrink: 0 }}>
                                <button
                                    onClick={() =>
                                        handleFeature(p.id)}
                                    style={{
                                        padding: '5px 10px',
                                        fontSize: '11px',
                                        cursor: 'pointer',
                                        background: p.isFeatured
                                            ? 'rgba(245,158,11,0.1)'
                                            : 'transparent',
                                        color: p.isFeatured
                                            ? '#f59e0b'
                                            : 'var(--text-muted)',
                                        border: `1px solid ${
                                            p.isFeatured
                                                ? '#f59e0b'
                                                : 'var(--border)'}`,
                                        borderRadius: '6px' }}>
                                    ⭐ {p.isFeatured
                                        ? 'Unfeature'
                                        : 'Feature'}
                                </button>
                                <a href={`/post/${p.id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                        padding: '5px 10px',
                                        fontSize: '11px',
                                        cursor: 'pointer',
                                        background: 'transparent',
                                        color: 'var(--text-muted)',
                                        border: '1px solid var(--border)',
                                        borderRadius: '6px',
                                        textDecoration: 'none',
                                        display: 'flex',
                                        alignItems: 'center' }}>
                                    View &#8599;
                                </a>
                                <button
                                    onClick={() =>
                                        setConfirm({
                                            title:
                                                'Delete Post',
                                            message:
                                                'Permanently delete this post?',
                                            onConfirm: () =>
                                                handleDelete(
                                                    p.id)
                                        })}
                                    style={{
                                        padding: '5px 10px',
                                        fontSize: '11px',
                                        cursor: 'pointer',
                                        background:
                                            'var(--danger-bg)',
                                        color: 'var(--danger)',
                                        border:
                                            '1px solid var(--danger)',
                                        borderRadius: '6px' }}>
                                    🗑️
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {confirm && (
                <ConfirmModal
                    show={true}
                    icon="🗑️"
                    iconBg="var(--danger-bg)"
                    title={confirm.title}
                    message={confirm.message}
                    confirmLabel="Confirm"
                    confirmClass="btn-danger"
                    onConfirm={confirm.onConfirm}
                    onCancel={() => setConfirm(null)} />
            )}
        </div>
    );
};

// ══════════════════════════════════════════════════
// ── COMMENTS TAB ──────────────────────────────────
// ══════════════════════════════════════════════════
const CommentsTab = ({ token }) => {
    const [comments, setComments] = useState([]);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(0);
    const [loading, setLoading] = useState(false);
    const [confirm, setConfirm] = useState(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = await getAdminComments(
                token, search, page);
            setComments(data);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }, [token, search, page]);

    useEffect(() => {
        const t = setTimeout(load, 400);
        return () => clearTimeout(t);
    }, [load]);

    const handleDelete = async (id) => {
        try {
            await deleteAdminComment(token, id);
            setConfirm(null);
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        }
    };

    return (
        <div>
            <TableToolbar search={search}
                onSearch={v => { setSearch(v); setPage(0); }}
                placeholder="Search comments..."
                page={page} onPage={setPage}
                hasMore={comments.length === 20} />

            {loading ? (
                <div style={{ textAlign: 'center', padding: '3rem',
                    color: 'var(--text-muted)' }}>Loading...</div>
            ) : (
                <div>
                    {comments.map(c => (
                        <div key={c.id} style={{
                            display: 'flex', gap: '0',
                            border: '1px solid var(--border)',
                            borderRadius: 'var(--radius-md)',
                            overflow: 'hidden',
                            marginBottom: '10px',
                            background: 'var(--card-bg-solid)',
                            transition: 'border-color .15s' }}
                            onMouseOver={e =>
                                e.currentTarget.style.borderColor = 'var(--primary)'}
                            onMouseOut={e =>
                                e.currentTarget.style.borderColor = 'var(--border)'}>

                            {/* Left: post preview */}
                            <div onClick={() => window.open(`/post/${c.postId}`, '_blank')}
                                style={{
                                    width: '52%', minWidth: 0,
                                    padding: '12px 14px',
                                    borderRight: '1px solid var(--border)',
                                    background: 'var(--hover-bg)',
                                    display: 'flex', flexDirection: 'column',
                                    gap: '6px', cursor: 'pointer' }}>

                                {/* Post author with avatar */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                                    <div style={{
                                        width: '28px', height: '28px', borderRadius: '50%',
                                        background: 'var(--primary-bg)',
                                        border: '1px solid var(--primary-border)',
                                        display: 'flex', alignItems: 'center',
                                        justifyContent: 'center', fontSize: '11px',
                                        fontWeight: '600', color: 'var(--primary)',
                                        overflow: 'hidden', flexShrink: 0
                                    }}>
                                        {c.postProfilePictureUrl ? (
                                            <img src={`${asset(c.postProfilePictureUrl)}`}
                                                alt="" style={{ width: '100%', height: '100%',
                                                    objectFit: 'cover' }} />
                                        ) : c.postUsername?.[0]?.toUpperCase()}
                                    </div>
                                    <div style={{ minWidth: 0 }}>
                                        <p style={{ margin: 0, fontSize: '12px', fontWeight: '600',
                                            color: 'var(--text-primary)', overflow: 'hidden',
                                            textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                            display: 'flex', alignItems: 'center', gap: '3px' }}>
                                            @{c.postUsername || 'Unknown'}
                                            {c.postIsVerified && <VerifiedBadge size={11} />}
                                        </p>
                                        <div style={{ display: 'flex', gap: '4px',
                                            alignItems: 'center', marginTop: '2px', flexWrap: 'wrap' }}>
                                            <span style={{ fontSize: '9px', padding: '1px 5px',
                                                background: 'var(--primary-bg)', color: 'var(--primary)',
                                                borderRadius: '4px',
                                                border: '1px solid var(--primary-border)' }}>
                                                {c.postType || 'TEXT'}
                                            </span>
                                            {c.postLanguage && (
                                                <span style={{ fontSize: '9px',
                                                    color: 'var(--text-faint)' }}>
                                                    {c.postLanguage}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Post content preview */}
                                <p style={{ margin: 0, fontSize: '12px',
                                    color: 'var(--text-secondary)', lineHeight: '1.5',
                                    overflow: 'hidden', display: '-webkit-box',
                                    WebkitLineClamp: 3, WebkitBoxOrient: 'vertical',
                                    fontFamily: c.postType === 'CODE' ? 'monospace' : 'inherit',
                                    flex: 1 }}>
                                    {stripCaption(c.postContent) || '(Media post)'}
                                </p>

                                <p style={{ margin: 0, fontSize: '10px',
                                    color: 'var(--primary)', fontWeight: '500' }}>
                                    View post →
                                </p>
                            </div>

                            {/* Right: comment + delete  */}
                            <div style={{ flex: 1, padding: '12px 14px',
                                display: 'flex', flexDirection: 'column',
                                justifyContent: 'space-between', gap: '8px' }}>
                                <div>
                                    <div style={{ display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center', marginBottom: '6px' }}>
                                        <span style={{ fontSize: '11px', fontWeight: '600',
                                            color: 'var(--primary)',
                                            display: 'flex', alignItems: 'center', gap: '3px' }}>
                                            @{c.username}
                                            {c.commentIsVerified && <VerifiedBadge size={11} />}
                                        </span>
                                        <span style={{ fontSize: '10px',
                                            color: 'var(--text-faint)' }}>
                                            {timeAgo(c.createdAt)}
                                        </span>
                                    </div>
                                    <p style={{ margin: 0, fontSize: '13px',
                                        color: 'var(--text-primary)', lineHeight: '1.5',
                                        overflow: 'hidden', display: '-webkit-box',
                                        WebkitLineClamp: 4, WebkitBoxOrient: 'vertical' }}>
                                        {c.content}
                                    </p>
                                </div>

                                <button
                                    onClick={() => setConfirm({
                                        title: 'Delete Comment',
                                        message: 'Delete this comment permanently?',
                                        onConfirm: () => handleDelete(c.id)
                                    })}
                                    style={{
                                        alignSelf: 'flex-start', background: 'transparent',
                                        border: '1px solid var(--danger)', color: 'var(--danger)',
                                        cursor: 'pointer', fontSize: '11px', padding: '4px 10px',
                                        borderRadius: 'var(--radius-md)', transition: 'all .15s',
                                        display: 'flex', alignItems: 'center', gap: '4px' }}
                                    onMouseOver={e => {
                                        e.currentTarget.style.background = 'var(--danger)';
                                        e.currentTarget.style.color = '#fff';
                                    }}
                                    onMouseOut={e => {
                                        e.currentTarget.style.background = 'transparent';
                                        e.currentTarget.style.color = 'var(--danger)';
                                    }}>
                                    🗑 Delete
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {confirm && (
                <ConfirmModal
                    show={true}
                    icon="🗑️"
                    iconBg="var(--danger-bg)"
                    title={confirm.title}
                    message={confirm.message}
                    confirmLabel="Delete"
                    confirmClass="btn-danger"
                    onConfirm={confirm.onConfirm}
                    onCancel={() => setConfirm(null)} />
            )}
        </div>
    );
};

// ══════════════════════════════════════════════════
// ── GROUPS TAB ────────────────────────────────────
// ══════════════════════════════════════════════════
const GroupsTab = ({ token }) => {
    const [groups, setGroups] = useState([]);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(0);
    const [loading, setLoading] = useState(false);
    const [confirm, setConfirm] = useState(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = await getAdminGroups(
                token, search, page);
            setGroups(data);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }, [token, search, page]);

    useEffect(() => {
        const t = setTimeout(load, 400);
        return () => clearTimeout(t);
    }, [load]);

    const handleDelete = async (id) => {
        try {
            await deleteAdminGroup(token, id);
            setConfirm(null);
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        }
    };

    return (
        <div>
            <TableToolbar search={search}
                onSearch={v => {
                    setSearch(v); setPage(0);
                }}
                placeholder="Search groups..."
                page={page} onPage={setPage}
                hasMore={groups.length === 20} />

            {loading ? (
                <div style={{ textAlign: 'center',
                    padding: '3rem',
                    color: 'var(--text-muted)' }}>
                    Loading...
                </div>
            ) : (
                <div style={{ display: 'flex',
                    flexDirection: 'column', gap: '8px' }}>
                    {groups.map(g => (
                        <div key={g.id} style={{
                            background: 'var(--card-bg-solid)',
                            border: '1px solid var(--border)',
                            borderRadius: 'var(--radius-md)',
                            padding: '14px 16px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px 14px', flexWrap: 'wrap' }}>

                            <div style={{
                                width: '42px', height: '42px',
                                borderRadius: '12px',
                                background: 'var(--primary-bg)',
                                border:
                                    '1px solid var(--primary-border)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '20px',
                                overflow: 'hidden',
                                flexShrink: 0 }}>
                                {g.avatarUrl ? (
                                    <img
                                        src={`${asset(g.avatarUrl)}`}
                                        alt={g.name}
                                        style={{ width: '100%',
                                            height: '100%',
                                            objectFit: 'cover' }} />
                                ) : '👥'}
                            </div>

                            <div style={{ flex: '1 1 170px',
                                minWidth: 0 }}>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    flexWrap: 'wrap' }}>
                                    <span style={{
                                        fontSize: '14px',
                                        fontWeight: '600',
                                        color:
                                            'var(--text-primary)' }}>
                                        {g.name}
                                    </span>
                                    {g.isPrivate && (
                                        <span style={{
                                            fontSize: '10px',
                                            padding: '1px 6px',
                                            background:
                                                'var(--primary-bg)',
                                            color:
                                                'var(--primary)',
                                            borderRadius: '6px' }}>
                                            🔒 Private
                                        </span>
                                    )}
                                </div>
                                <div style={{
                                    display: 'flex', flexWrap: 'wrap',
                                    gap: '2px 12px',
                                    marginTop: '3px' }}>
                                    <span style={{
                                        fontSize: '11px',
                                        color:
                                            'var(--text-faint)' }}>
                                        👥 {g.memberCount} members
                                    </span>
                                    <span style={{
                                        fontSize: '11px',
                                        color:
                                            'var(--text-faint)' }}>
                                        💬 {g.messageCount} messages
                                    </span>
                                    <span style={{
                                        fontSize: '11px',
                                        color:
                                            'var(--text-faint)' }}>
                                        by @{g.creatorUsername}
                                    </span>
                                    <span style={{
                                        fontSize: '11px',
                                        color:
                                            'var(--text-faint)' }}>
                                        {timeAgo(g.createdAt)}
                                    </span>
                                </div>
                            </div>

                            <button
                                onClick={() => setConfirm({
                                    title: 'Delete Group',
                                    message: `Delete "${g.name}"? All messages will be lost.`,
                                    onConfirm: () =>
                                        handleDelete(g.id)
                                })}
                                style={{
                                    padding: '6px 12px',
                                    fontSize: '12px',
                                    cursor: 'pointer',
                                    background:
                                        'var(--danger-bg)',
                                    color: 'var(--danger)',
                                    border:
                                        '1px solid var(--danger)',
                                    borderRadius: '6px',
                                    flexShrink: 0 }}>
                                🗑️ Delete
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {confirm && (
                <ConfirmModal
                    show={true}
                    icon="🗑️"
                    iconBg="var(--danger-bg)"
                    title={confirm.title}
                    message={confirm.message}
                    confirmLabel="Confirm"
                    confirmClass="btn-danger"
                    onConfirm={confirm.onConfirm}
                    onCancel={() => setConfirm(null)} />
            )}
        </div>
    );
};

// ══════════════════════════════════════════════════
// ── REPORTS TAB ───────────────────────────────────
// ══════════════════════════════════════════════════
const ReportsTab = ({ token }) => {
    const [reports, setReports] = useState([]);
    const [statusFilter, setStatusFilter] = useState('PENDING');
    const [loading, setLoading] = useState(false);
    const [resolveModal, setResolveModal] = useState(null);
    const [adminNote, setAdminNote] = useState('');
    const [typeFilter, setTypeFilter] = useState('');

    const [groupPreview, setGroupPreview] = useState(null);
    const [groupPreviewData, setGroupPreviewData] = useState(null);
    const [groupPreviewLoading, setGroupPreviewLoading] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = await getReports(
                token, statusFilter);
            setReports(data);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }, [token, statusFilter]);

    useEffect(() => { load(); }, [load]);

    useEffect(() => {
        if (!groupPreview) { setGroupPreviewData(null); return; }
        setGroupPreviewLoading(true);
        fetch(`${BASE}/api/admin/groups/${groupPreview}/preview`,
            { headers: { Authorization: `Bearer ${token}` }})
            .then(r => r.json())
            .then(setGroupPreviewData)
            .catch(() => setGroupPreviewData(null))
            .finally(() => setGroupPreviewLoading(false));
    }, [groupPreview, token]);

    const handleResolve = async (action) => {
        try {
            await resolveReport(token,
                resolveModal.id, action, adminNote);
            setResolveModal(null);
            setAdminNote('');
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        }
    };

    const targetLabel = (r) => {
        if (r.reportedUser)      return `👤 User: @${r.reportedUser}`;
        if (r.reportedPostId)    return `📝 Post #${r.reportedPostId}`;
        if (r.reportedCommentId) return `💬 Comment #${r.reportedCommentId}`;
        if (r.reportedGroupId)   return `👥 Group #${r.reportedGroupId}`;
        // Content deleted — use stored type
        if (r.reportedType === 'POST')    return '📝 Post (deleted)';
        if (r.reportedType === 'COMMENT') return '💬 Comment (deleted)';
        if (r.reportedType === 'GROUP')   return '👥 Group (deleted)';
        if (r.reportedType === 'USER')    return '👤 User (deleted)';
        return '🗑 Content removed';
    };

    const statusColor = (s) => s === 'PENDING'
        ? '#f59e0b'
        : s === 'RESOLVED' ? '#3fb950' : '#8b949e';

        const groupedCounts = {};
        reports.forEach(r => {
            const key = r.reportedPostId    ? `post-${r.reportedPostId}`
                : r.reportedUserId          ? `user-${r.reportedUserId}`
                : r.reportedCommentId       ? `comment-${r.reportedCommentId}`
                : r.reportedGroupId         ? `group-${r.reportedGroupId}`
                : null;
            if (key) groupedCounts[key] = (groupedCounts[key] || 0) + 1;
        });
        
    return (
        <div>
            <div style={{ display: 'flex',
                flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                {['PENDING', 'RESOLVED', 'DISMISSED', ''].map(
                        s => (
                    <button key={s}
                        onClick={() => setStatusFilter(s)}
                        className={statusFilter === s
                            ? 'btn-primary'
                            : 'btn-secondary'}
                        style={{ padding: '7px 14px',
                            fontSize: '12px' }}>
                        {s || 'All'}
                    </button>
                ))}
            </div>

            <div style={{ display: 'flex', gap: '6px',
                marginBottom: '16px', flexWrap: 'wrap',
                alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)',
                    fontWeight: '600' }}>Filter by:</span>
                {[
                    { val: '', label: 'All Types' },
                    { val: 'user', label: '👤 User' },
                    { val: 'post', label: '📝 Post' },
                    { val: 'comment', label: '💬 Comment' },
                    { val: 'group', label: '👥 Group' },
                ].map(f => (
                    <button key={f.val}
                        onClick={() => setTypeFilter(f.val)}
                        className={typeFilter === f.val
                            ? 'btn-primary' : 'btn-secondary'}
                        style={{ padding: '5px 12px', fontSize: '11px' }}>
                        {f.label}
                    </button>
                ))}
            </div>

            {loading ? (
                <div style={{ textAlign: 'center',
                    padding: '3rem',
                    color: 'var(--text-muted)' }}>
                    Loading...
                </div>
            ) : reports.length === 0 ? (
                <div style={{ textAlign: 'center',
                    padding: '4rem',
                    color: 'var(--text-muted)' }}>
                    <div style={{ fontSize: '40px',
                        marginBottom: '12px' }}>✅</div>
                    <p>No {statusFilter.toLowerCase()} reports</p>
                </div>
            ) : (
                <div style={{ display: 'flex',
                    flexDirection: 'column', gap: '8px' }}>
                   {reports
                    .filter(r => {
                        if (!typeFilter) return true;
                        if (typeFilter === 'user')
                            return r.reportedType === 'USER';
                        if (typeFilter === 'post')
                            return r.reportedType === 'POST';
                        if (typeFilter === 'comment')
                            return r.reportedType === 'COMMENT';
                        if (typeFilter === 'group')
                            return r.reportedType === 'GROUP';
                        return true;
                    })
                    .map(r => (
                        <div key={r.id} style={{
                            background: 'var(--card-bg-solid)',
                            border: '1px solid var(--border)',
                            borderRadius: 'var(--radius-md)',
                            padding: '14px 16px' }}>
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                                gap: '12px',
                                flexWrap: 'wrap' }}>
                                <div style={{ flex: '1 1 170px',
                                    minWidth: 0 }}>
                                    <div style={{
                                        display: 'flex',
                                        gap: '8px',
                                        alignItems: 'center',
                                        flexWrap: 'wrap',
                                        marginBottom: '6px' }}>
                                        <span style={{
                                            fontSize: '11px',
                                            padding: '2px 7px',
                                            borderRadius: '6px',
                                            fontWeight: '600',
                                            background:
                                                statusColor(
                                                    r.status)
                                                + '22',
                                            color:
                                                statusColor(
                                                    r.status) }}>
                                            {r.status}
                                        </span>
                                        <span style={{
                                            fontSize: '12px',
                                            fontWeight: '600',
                                            color:
                                                'var(--text-primary)' }}>
                                            {r.reason}
                                        </span>
                                        <span style={{
                                            fontSize: '11px',
                                            color:
                                                'var(--text-faint)' }}>
                                            by @{r.reporterUsername}
                                        </span>
                                        <span style={{
                                            fontSize: '11px',
                                            color:
                                                'var(--text-faint)' }}>
                                            {timeAgo(r.createdAt)}
                                        </span>
                                        {(() => {
                                            const key = r.reportedPostId    ? `post-${r.reportedPostId}`
                                                : r.reportedUserId          ? `user-${r.reportedUserId}`
                                                : r.reportedCommentId       ? `comment-${r.reportedCommentId}`
                                                : r.reportedGroupId         ? `group-${r.reportedGroupId}`
                                                : null;
                                            const count = key ? (groupedCounts[key] || 1) : 1;
                                            return count > 1 ? (
                                                <span style={{ fontSize: '10px', padding: '2px 7px',
                                                    background: 'rgba(239,68,68,0.15)',
                                                    color: '#f87171', borderRadius: '6px',
                                                    fontWeight: '700' }}>
                                                    🔥 {count} reports
                                                </span>
                                            ) : null;
                                        })()}
                                    </div>
                                    <p style={{ margin: '0 0 4px',
                                        fontSize: '12px',
                                        color:
                                            'var(--primary)',
                                        fontWeight: '600' }}>
                                        🎯 {targetLabel(r)}
                                    </p>
                                        {r.description && (
                                            <p style={{ margin: 0, fontSize: '12px',
                                                color: 'var(--text-muted)',
                                                fontStyle: 'italic' }}>
                                                Reporter says: "{r.description}"
                                            </p>
                                        )}
                                    {r.adminNote && (
                                        <p style={{
                                            margin: '4px 0 0',
                                            fontSize: '11px',
                                            color:
                                                'var(--text-faint)',
                                            fontStyle: 'italic' }}>
                                            Admin note: {r.adminNote}
                                        </p>
                                    )}
                                </div>
                                {r.status === 'PENDING' && (
                                    <button
                                        onClick={() =>
                                            setResolveModal(r)}
                                        className="btn-primary"
                                        style={{
                                            padding: '7px 14px',
                                            fontSize: '12px',
                                            flexShrink: 0 }}>
                                        Review →
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Resolve Modal */}
            {resolveModal && (
                <div className="modal-overlay"
                    onClick={() => setResolveModal(null)}>
                    <div className="modal-box"
                        style={{ maxWidth: '420px' }}
                        onClick={e => e.stopPropagation()}>

                        <h3 style={{ margin: '0 0 8px', fontSize: '16px',
                            fontWeight: '700', color: 'var(--text-primary)' }}>
                            Review Report
                        </h3>
                        <p style={{ fontSize: '13px', color: 'var(--text-muted)',
                            margin: '0 0 4px' }}>
                            <strong>Reason:</strong> {resolveModal.reason}
                        </p>
                        <p style={{ fontSize: '13px', color: 'var(--primary)',
                            margin: '0 0 4px', fontWeight: '600' }}>
                            Target: {targetLabel(resolveModal)}
                        </p>
                        {resolveModal.description && (
                            <p style={{ fontSize: '12px',
                                color: 'var(--text-muted)',
                                margin: '0 0 16px',
                                fontStyle: 'italic',
                                background: 'var(--hover-bg)',
                                padding: '8px 12px',
                                borderRadius: 'var(--radius-md)' }}>
                                Reporter says: "{resolveModal.description}"
                            </p>
                        )}

                        {/* Quick Actions */}
                        <div style={{ display: 'flex', gap: '6px',
                            marginBottom: '14px', flexWrap: 'wrap' }}>
                            <p style={{ margin: '0 0 8px', fontSize: '12px',
                                color: 'var(--text-muted)', width: '100%',
                                fontWeight: '600' }}>
                                Quick Actions:
                            </p>

                            {/* User reported — ban or unban */}
                            {resolveModal.reportedUser && resolveModal.reportedUserId && (
                                <>
                                    {resolveModal.reportedUserIsBanned ? (
                                        // User is banned — show unban
                                        <button
                                            onClick={async () => {
                                                try {
                                                    await unbanUser(token, resolveModal.reportedUserId);
                                                    handleResolve('resolve');
                                                } catch (e) {
                                                    alert(e.response?.data?.message || e.message);
                                                }
                                            }}
                                            className="btn-secondary"
                                            style={{ padding: '6px 12px', fontSize: '11px',
                                                color: '#3fb950', border: '1px solid #3fb950' }}>
                                            ✅ Unban User
                                        </button>
                                    ) : (
                                        // User is not banned — show ban
                                        <button
                                            onClick={async () => {
                                                try {
                                                    await banUser(token, resolveModal.reportedUserId,
                                                        'Reported: ' + resolveModal.reason, null);
                                                    handleResolve('resolve');
                                                } catch (e) {
                                                    alert(e.response?.data?.message || e.message);
                                                }
                                            }}
                                            className="btn-danger"
                                            style={{ padding: '6px 12px', fontSize: '11px' }}>
                                            🚫 Ban User
                                        </button>
                                    )}
                                    <button
                                        onClick={() => window.open(`/user/${resolveModal.reportedUser}`, '_blank')}
                                        className="btn-secondary"
                                        style={{ padding: '6px 12px', fontSize: '11px' }}>
                                        👤 View Profile
                                    </button>
                                </>
                            )}

                            {/* Post reported */}
                            {resolveModal.reportedPostId && (
                                <>
                                    <button
                                        onClick={async () => {
                                            try {
                                                await deleteAdminPost(token, resolveModal.reportedPostId);
                                                // Resolve the report silently
                                                try {
                                                    await resolveReport(token, resolveModal.id,
                                                        'resolve', 'Post deleted by admin');
                                                } catch (e) { /* ignore if already resolved */ }
                                                setResolveModal(null);
                                                setAdminNote('');
                                                load();
                                            } catch (e) {
                                                alert(e.response?.data?.message || e.message);
                                            }
                                        }}
                                        className="btn-danger"
                                        style={{ padding: '6px 12px', fontSize: '11px' }}>
                                        🗑️ Delete Post
                                    </button>
                                    <button
                                        onClick={() =>
                                            window.open(`/post/${resolveModal.reportedPostId}`,
                                                '_blank')}
                                        className="btn-secondary"
                                        style={{ padding: '6px 12px', fontSize: '11px' }}>
                                        👁️ View Post
                                    </button>
                                </>
                            )}

                            {/* Comment reported */}
                            {resolveModal.reportedCommentId && (
                                <>
                                    <button
                                        onClick={async () => {
                                            try {
                                                await deleteAdminComment(token,
                                                    resolveModal.reportedCommentId);
                                                handleResolve('resolve');
                                            } catch (e) {
                                                alert(e.response?.data?.message || e.message);
                                            }
                                        }}
                                        className="btn-danger"
                                        style={{ padding: '6px 12px', fontSize: '11px' }}>
                                        🗑️ Delete Comment
                                    </button>
                                    <button
                                        onClick={async () => {
                                            // Fetch which post this comment belongs to
                                            try {
                                                const res = await fetch(
                                                    `${BASE}/api/admin/comments/${resolveModal.reportedCommentId}/post`,
                                                    { headers: { Authorization: `Bearer ${token}` }});
                                                if (res.ok) {
                                                    const data = await res.json();
                                                    window.open(`/post/${data.postId}`, '_blank');
                                                } else {
                                                    alert('Could not find post for this comment');
                                                }
                                            } catch (e) {
                                                alert('Could not find post for this comment');
                                            }
                                        }}
                                        className="btn-secondary"
                                        style={{ padding: '6px 12px', fontSize: '11px' }}>
                                        👁️ View on Post
                                    </button>
                                </>
                            )}

                            {/* Group reported */}
                            {resolveModal.reportedGroupId && (
                                <>
                                    <button
                                        onClick={async () => {
                                            try {
                                                await deleteAdminGroup(token,
                                                    resolveModal.reportedGroupId);
                                                handleResolve('resolve');
                                            } catch (e) {
                                                alert(e.response?.data?.message || e.message);
                                            }
                                        }}
                                        className="btn-danger"
                                        style={{ padding: '6px 12px', fontSize: '11px' }}>
                                        🗑️ Delete Group
                                    </button>
                                    <button
                                        onClick={() => setGroupPreview(resolveModal.reportedGroupId)}
                                        className="btn-secondary"
                                        style={{ padding: '6px 12px', fontSize: '11px' }}>
                                        👁️ Preview Group
                                    </button>
                                </>
                            )}

                            {/* No action needed */}
                            <button
                                onClick={() => handleResolve('dismiss')}
                                className="btn-secondary"
                                style={{ padding: '6px 12px', fontSize: '11px' }}>
                                ✅ No Action Needed
                            </button>
                        </div>

                        {/* Admin note */}
                        <textarea
                            value={adminNote}
                            onChange={e => setAdminNote(e.target.value)}
                            placeholder="Admin note (optional)..."
                            className="input"
                            rows={3}
                            style={{ fontSize: '13px', resize: 'vertical',
                                width: '100%', marginBottom: '16px',
                                boxSizing: 'border-box' }} />

                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                                onClick={() => handleResolve('resolve')}
                                className="btn-primary"
                                style={{ flex: 1, padding: '10px' }}>
                                ✅ Resolve
                            </button>
                            <button
                                onClick={() => handleResolve('dismiss')}
                                className="btn-secondary"
                                style={{ flex: 1, padding: '10px' }}>
                                ❌ Dismiss
                            </button>
                        </div>

                        <button
                            onClick={() => setResolveModal(null)}
                            className="btn-secondary btn-full"
                            style={{ marginTop: '8px', padding: '8px' }}>
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* Group Preview Modal */}
            {groupPreview && (
                <div className="modal-overlay"
                    onClick={() => setGroupPreview(null)}>
                    <div className="modal-box"
                        style={{ maxWidth: '420px' }}
                        onClick={e => e.stopPropagation()}>

                        <div style={{ display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '16px' }}>
                            <h3 style={{ margin: 0, fontSize: '16px',
                                fontWeight: '700',
                                color: 'var(--text-primary)' }}>
                                👥 Group Preview
                            </h3>
                            <button onClick={() => setGroupPreview(null)}
                                className="btn-icon"
                                style={{ fontSize: '20px' }}>×</button>
                        </div>

                        {groupPreviewLoading ? (
                            <p style={{ textAlign: 'center',
                                color: 'var(--text-muted)',
                                padding: '2rem 0' }}>
                                Loading...
                            </p>
                        ) : groupPreviewData ? (
                            <div style={{ display: 'flex',
                                flexDirection: 'column', gap: '12px' }}>

                                {/* Group header */}
                                <div style={{ display: 'flex',
                                    alignItems: 'center', gap: '14px',
                                    padding: '14px',
                                    background: 'var(--hover-bg)',
                                    borderRadius: 'var(--radius-md)',
                                    border: '1px solid var(--border)' }}>
                                    <div style={{ width: '52px',
                                        height: '52px',
                                        borderRadius: '14px',
                                        background: 'var(--primary-bg)',
                                        border: '1px solid var(--primary-border)',
                                        display: 'flex', alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '24px', overflow: 'hidden',
                                        flexShrink: 0 }}>
                                        {groupPreviewData.avatarUrl ? (
                                            <img
                                                src={`${asset(groupPreviewData.avatarUrl)}`}
                                                alt="group"
                                                style={{ width: '100%',
                                                    height: '100%',
                                                    objectFit: 'cover' }} />
                                        ) : '👥'}
                                    </div>
                                    <div style={{ flex: '1 1 170px', minWidth: 0 }}>
                                        <p style={{ margin: '0 0 4px',
                                            fontSize: '16px', fontWeight: '700',
                                            color: 'var(--text-primary)' }}>
                                            {groupPreviewData.name}
                                        </p>
                                        <div style={{ display: 'flex',
                                            gap: '6px', flexWrap: 'wrap' }}>
                                            <span style={{ fontSize: '11px',
                                                color: 'var(--text-faint)' }}>
                                                👥 {groupPreviewData.memberCount} members
                                            </span>
                                            <span style={{ fontSize: '11px',
                                                color: 'var(--text-faint)' }}>
                                                💬 {groupPreviewData.messageCount} messages
                                            </span>
                                            {groupPreviewData.isPrivate && (
                                                <span style={{ fontSize: '10px',
                                                    padding: '1px 6px',
                                                    background: 'var(--primary-bg)',
                                                    color: 'var(--primary)',
                                                    borderRadius: '6px' }}>
                                                    🔒 Private
                                                </span>
                                            )}
                                        </div>
                                        <p style={{ margin: '4px 0 0',
                                            fontSize: '11px',
                                            color: 'var(--text-faint)' }}>
                                            by @{groupPreviewData.creatorUsername}
                                            · created {timeAgo(groupPreviewData.createdAt)}
                                        </p>
                                    </div>
                                </div>

                                {/* Description */}
                                {groupPreviewData.description && (
                                    <div style={{ padding: '10px 14px',
                                        background: 'var(--input-bg)',
                                        borderRadius: 'var(--radius-md)',
                                        border: '1px solid var(--border)' }}>
                                        <p style={{ margin: '0 0 4px',
                                            fontSize: '11px',
                                            color: 'var(--text-muted)',
                                            fontWeight: '600' }}>
                                            Description
                                        </p>
                                        <p style={{ margin: 0,
                                            fontSize: '13px',
                                            color: 'var(--text-primary)',
                                            lineHeight: '1.5' }}>
                                            {groupPreviewData.description}
                                        </p>
                                    </div>
                                )}

                                {/* Recent messages preview */}
                                {groupPreviewData.recentMessages?.length > 0 && (
                                    <div>
                                        <p style={{ margin: '0 0 8px',
                                            fontSize: '11px',
                                            color: 'var(--text-muted)',
                                            fontWeight: '600' }}>
                                            Recent Messages
                                        </p>
                                        <div style={{ display: 'flex',
                                            flexDirection: 'column', gap: '4px',
                                            maxHeight: '160px', overflowY: 'auto' }}>
                                            {groupPreviewData.recentMessages.map((m, i) => (
                                                <div key={i} style={{
                                                    padding: '6px 10px',
                                                    background: 'var(--hover-bg)',
                                                    borderRadius: 'var(--radius-md)',
                                                    fontSize: '12px' }}>
                                                    <span style={{ color: 'var(--primary)',
                                                        fontWeight: '600',
                                                        marginRight: '6px' }}>
                                                        @{m.senderUsername}
                                                    </span>
                                                    <span style={{ color: 'var(--text-primary)' }}>
                                                        {m.content?.substring(0, 80) || '(media)'}
                                                    </span>
                                                    <span style={{ color: 'var(--text-faint)',
                                                        fontSize: '10px',
                                                        marginLeft: '6px' }}>
                                                        {timeAgo(m.timestamp)}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <button
                                    onClick={() => setGroupPreview(null)}
                                    className="btn-secondary btn-full"
                                    style={{ padding: '10px' }}>
                                    Close
                                </button>
                            </div>
                        ) : (
                            <p style={{ textAlign: 'center',
                                color: 'var(--danger)', padding: '1rem 0' }}>
                                Could not load group data
                            </p>
                        )}
                    </div>
                </div>
            )}

        </div>
    );
};

// ══════════════════════════════════════════════════
// ── ANNOUNCEMENTS TAB ─────────────────────────────
// ══════════════════════════════════════════════════
const AnnouncementsTab = ({ token }) => {
    const [announcements, setAnnouncements] = useState([]);
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [sending, setSending] = useState(false);
    const [loading, setLoading] = useState(true);

    const [editingAnn, setEditingAnn] = useState(null);
    const [editTitle, setEditTitle] = useState('');
    const [editContent, setEditContent] = useState('');
    const [deleteConfirm, setDeleteConfirm] = useState(null);

    const load = async () => {
        try {
            const data = await getAnnouncements(token);
            setAnnouncements(data);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    useEffect(() => { load(); }, []);

    const handleSend = async () => {
        if (!title.trim() || !content.trim()) return;
        setSending(true);
        try {
            await sendAnnouncement(token, title, content);
            setTitle('');
            setContent('');
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        } finally { setSending(false); }
    };


    const handleEdit = async () => {
        if (!editTitle.trim() || !editContent.trim()) return;
        try {
            await axios.put(
                `${BASE}/api/admin/announcements/${editingAnn.id}`,
                { title: editTitle, content: editContent },
                { headers: { Authorization: `Bearer ${token}` }});
            setEditingAnn(null);
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        }
    };

    const handleDelete = async (id) => {
        try {
            await axios.delete(
                `${BASE}/api/admin/announcements/${id}`,
                { headers: { Authorization: `Bearer ${token}` }});
            setDeleteConfirm(null);
            load();
        } catch (e) {
            alert(e.response?.data?.message || e.message);
        }
    };

    return (
        <div style={{ display: 'flex',
            flexDirection: 'column', gap: '24px' }}>

            {/* Compose */}
            <div style={{
                background: 'var(--card-bg-solid)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-lg)',
                padding: '20px' }}>
                <p style={{ margin: '0 0 16px',
                    fontSize: '15px', fontWeight: '700',
                    color: 'var(--text-primary)' }}>
                    📢 Send Announcement to All Users
                </p>
                <div style={{ display: 'flex',
                    flexDirection: 'column', gap: '12px' }}>
                    <input
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        placeholder="Announcement title..."
                        className="input"
                        style={{ fontSize: '14px',
                            fontWeight: '600' }} />
                    <textarea
                        value={content}
                        onChange={e => setContent(e.target.value)}
                        placeholder="Write your announcement..."
                        className="input"
                        rows={4}
                        style={{ fontSize: '13px',
                            resize: 'vertical',
                            width: '100%',
                            boxSizing: 'border-box' }} />
                    <div style={{ display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center' }}>
                        <p style={{ margin: 0,
                            fontSize: '12px',
                            color: 'var(--text-faint)' }}>
                            ⚠️ This will notify ALL users
                        </p>
                        <button
                            onClick={handleSend}
                            disabled={sending
                                || !title.trim()
                                || !content.trim()}
                            className="btn-primary"
                            style={{ padding: '10px 24px',
                                fontSize: '14px' }}>
                            {sending ? 'Sending...'
                                : '📢 Send to All'}
                        </button>
                    </div>
                </div>
            </div>

            {/* History */}
            <div>
                <p style={{ margin: '0 0 12px',
                    fontSize: '14px', fontWeight: '600',
                    color: 'var(--text-primary)' }}>
                    Announcement History
                </p>
                {loading ? (
                    <div style={{ textAlign: 'center',
                        padding: '2rem',
                        color: 'var(--text-muted)' }}>
                        Loading...
                    </div>
                ) : announcements.length === 0 ? (
                    <div style={{ textAlign: 'center',
                        padding: '2rem',
                        color: 'var(--text-muted)',
                        fontSize: '13px' }}>
                        No announcements yet
                    </div>
                ) : (
                    <div style={{ display: 'flex',
                        flexDirection: 'column',
                        gap: '8px' }}>
                        {announcements.map(a => (
                            <div key={a.id} style={{
                                background: 'var(--card-bg-solid)',
                                border: '1px solid var(--border)',
                                borderRadius: 'var(--radius-md)',
                                padding: '14px 16px' }}>

                                {editingAnn?.id === a.id ? (
                                    // Edit mode
                                    <div style={{ display: 'flex',
                                        flexDirection: 'column', gap: '10px' }}>
                                        <input
                                            value={editTitle}
                                            onChange={e => setEditTitle(e.target.value)}
                                            className="input"
                                            style={{ fontSize: '14px',
                                                fontWeight: '600' }} />
                                        <textarea
                                            value={editContent}
                                            onChange={e => setEditContent(e.target.value)}
                                            rows={3} className="input"
                                            style={{ fontSize: '13px',
                                                resize: 'vertical' }} />
                                        <div style={{ display: 'flex',
                                            gap: '8px', justifyContent: 'flex-end' }}>
                                            <button onClick={() => setEditingAnn(null)}
                                                className="btn-secondary"
                                                style={{ padding: '6px 14px',
                                                    fontSize: '12px' }}>
                                                Cancel
                                            </button>
                                            <button onClick={handleEdit}
                                                className="btn-primary"
                                                style={{ padding: '6px 14px',
                                                    fontSize: '12px' }}>
                                                Save
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    // View mode
                                    <>
                                        <div style={{ display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'flex-start',
                                            marginBottom: '6px' }}>
                                            <p style={{ margin: 0, fontSize: '14px',
                                                fontWeight: '700',
                                                color: 'var(--text-primary)' }}>
                                                📢 {a.title}
                                            </p>
                                            <div style={{ display: 'flex',
                                                gap: '6px', alignItems: 'center',
                                                flexShrink: 0 }}>
                                                <span style={{ fontSize: '11px',
                                                    color: 'var(--text-faint)' }}>
                                                    {timeAgo(a.createdAt)}
                                                </span>
                                                <button
                                                    onClick={() => {
                                                        setEditingAnn(a);
                                                        setEditTitle(a.title);
                                                        setEditContent(a.content);
                                                    }}
                                                    style={{ padding: '4px 8px',
                                                        fontSize: '11px', cursor: 'pointer',
                                                        background: 'transparent',
                                                        color: 'var(--primary)',
                                                        border: '1px solid var(--primary-border)',
                                                        borderRadius: '6px' }}>
                                                    ✏️ Edit
                                                </button>
                                                <button
                                                    onClick={() => setDeleteConfirm(a.id)}
                                                    style={{ padding: '4px 8px',
                                                        fontSize: '11px', cursor: 'pointer',
                                                        background: 'var(--danger-bg)',
                                                        color: 'var(--danger)',
                                                        border: '1px solid var(--danger)',
                                                        borderRadius: '6px' }}>
                                                    🗑️
                                                </button>
                                            </div>
                                        </div>
                                        <p style={{ margin: 0, fontSize: '13px',
                                            color: 'var(--text-muted)',
                                            lineHeight: '1.5' }}>
                                            {a.content}
                                        </p>
                                    </>
                                )}
                            </div>
                        ))}

{/* Delete confirm using shared ConfirmModal */}
<ConfirmModal
    show={!!deleteConfirm}
    icon="🗑️"
    iconBg="var(--danger-bg)"
    title="Delete Announcement"
    message="This will remove the announcement. Users who already received the notification will keep it."
    confirmLabel="Delete"
    confirmClass="btn-danger"
    onConfirm={() => handleDelete(deleteConfirm)}
    onCancel={() => setDeleteConfirm(null)} />
                    </div>
                )}
            </div>
        </div>
    );
};

const stripCaption = (content) => {
    if (!content) return '';
    if (content.startsWith('%%CAPTION%%')) {
        const match = content.match(
            /^%%CAPTION%%[\s\S]*?%%ENDCAPTION%%([\s\S]*)$/);
        return match ? match[1].trim() : content;
    }
    return content;
};

// ══════════════════════════════════════════════════
// ── MAIN ADMIN PAGE ───────────────────────────────
// ══════════════════════════════════════════════════
const AdminPage = () => {
    const { token, user } = useAuth();
    const [activeTab, setActiveTab] = useState('dashboard');
    const isMobile = useIsMobile();


    // Redirect non-admins
    if (user?.role !== 'ADMIN') {
        return (
            <div style={{ display: 'flex', minHeight: '100vh' }}>
                <Sidebar active="Dashboard" />
                <div style={{ flex: 1, display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                    flexDirection: 'column', gap: '12px' }}>
                    <div style={{ fontSize: '48px' }}>🚫</div>
                    <p style={{ fontSize: '18px', fontWeight: '600',
                        color: 'var(--text-primary)' }}>
                        Access Denied
                    </p>
                    <p style={{ color: 'var(--text-muted)',
                        fontSize: '14px' }}>
                        You don't have admin privileges
                    </p>
                </div>
            </div>
        );
    }

    const tabs = [
        { key: 'dashboard', label: '📊 Dashboard' },
        { key: 'users',     label: '👥 Users' },
        { key: 'posts',     label: '📝 Posts' },
        { key: 'comments',  label: '💬 Comments' },
        { key: 'groups',    label: '👥 Groups' },
        { key: 'reports',   label: '🚨 Reports' },
        { key: 'announcements', label: '📢 Announce' },
    ];

    return (
        <div style={{ display: 'flex',
            minHeight: '100vh' }}>
            <Sidebar active="Dashboard" />

            <div style={{ flex: 1, overflowY: 'auto',
                minWidth: 0,
                padding: isMobile ? '1rem 1rem calc(84px + env(safe-area-inset-bottom))' : '1.5rem' }}>
                <div style={{ maxWidth: '1100px',
                    margin: '0 auto',
                    display: 'flex', flexDirection: 'column',
                    gap: '20px' }}>

                    {/* Header */}
                    <div>
                        <h1 style={{ margin: 0,
                            fontSize: '22px', fontWeight: '700',
                            color: 'var(--text-primary)' }}>
                            ⚙️ Admin Dashboard
                        </h1>
                        <p style={{ margin: '4px 0 0',
                            fontSize: '13px',
                            color: 'var(--text-muted)' }}>
                            Manage CodersCollab platform
                        </p>
                    </div>

                    {/* Tabs */}
                    <div style={{ display: 'flex',
                        gap: '4px',
                        background: 'var(--input-bg)',
                        borderRadius: 'var(--radius-md)',
                        padding: '3px',
                        flexWrap: 'wrap' }}>
                        {tabs.map(t => (
                            <button key={t.key}
                                onClick={() => setActiveTab(t.key)}
                                style={{
                                    padding: '8px 14px',
                                    fontSize: '12px',
                                    fontWeight: '600',
                                    border: 'none',
                                    borderRadius: 'var(--radius-sm)',
                                    cursor: 'pointer',
                                    background: activeTab === t.key
                                        ? 'var(--card-bg-solid)'
                                        : 'transparent',
                                    color: activeTab === t.key
                                        ? 'var(--text-primary)'
                                        : 'var(--text-muted)',
                                    transition: 'all 0.15s' }}>
                                {t.label}
                            </button>
                        ))}
                    </div>

                    {/* Tab content */}
                    <div>
                        {activeTab === 'dashboard' && <DashboardTab token={token} />}
                        {activeTab === 'users'     && <UsersTab token={token} />}
                        {activeTab === 'posts'     && <PostsTab token={token} />}
                        {activeTab === 'comments'  && <CommentsTab token={token} />}
                        {activeTab === 'groups'    && <GroupsTab token={token} />}
                        {activeTab === 'reports'   && <ReportsTab token={token} />}
                        {activeTab === 'announcements' && <AnnouncementsTab token={token} />}
                    </div>

                </div>
            </div>
        </div>
    );
};

export default AdminPage;