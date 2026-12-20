import useIsMobile from '../../hooks/useIsMobile';
import { API_URL, asset } from '../../config';
// FILE: src/components/profile/UserProfile.jsx
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getUserProfile, getUserPosts } from '../../api/userApi';
import { followUser, unfollowUser, getFollowerCount,
    getFollowStatus } from '../../api/followerApi';
import PostCard from '../home/PostCard';
import FollowListModal from '../common/FollowListModal';
import ConfirmModal from '../common/ConfirmModal';
import * as M from '../../styles/mixins';
import VerifiedBadge from '../common/VerifiedBadge';
import ReportModal from '../common/ReportModal';


const BASE = `${API_URL}`;
const toUrl = (url) => url?.startsWith('http') ? url : `https://${url}`;

const FollowBtn = ({ isFollowing, isPending, loading, onClick }) => {
    const label = loading ? '...'
        : isFollowing ? 'Unfollow'
        : isPending   ? 'Requested'
        : 'Follow';
    return (
        <button onClick={onClick} disabled={loading}
            style={{
                padding: '8px 24px',
                background: isFollowing ? 'transparent'
                    : isPending ? 'var(--text-muted)'
                    : 'var(--btn-gradient)',
                color: isFollowing ? 'var(--text-primary)' : '#fff',
                border: isFollowing ? '1px solid var(--border)' : 'none',
                borderRadius: 'var(--radius-xl)',
                fontSize: '13px', fontWeight: '600',
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s', width: '100%',
            }}>
            {label}
        </button>
    );
};

const UserProfile = () => {
    const isMobile = useIsMobile();
    const { token, user } = useAuth();
    const username     = window.location.pathname.split('/').pop();
    const isOwnProfile = user?.username === username;

    const [profile,       setProfile]       = useState(null);
    const [posts,         setPosts]         = useState([]);
    const [counts,        setCounts]        = useState({ followers: 0, following: 0 });
    const [postCount,     setPostCount]     = useState(0);
    const [isFollowing,   setIsFollowing]   = useState(false);
    const [isPending,     setIsPending]     = useState(false);
    const [followLoading, setFollowLoading] = useState(false);
    const [loading,       setLoading]       = useState(true);
    const [modal,         setModal]         = useState(null);
    const [unfollowConfirm, setUnfollowConfirm] = useState(false);
    const [sortBy, setSortBy] = useState('newest');

    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const [showReportModal, setShowReportModal] = useState(false);

    useEffect(() => { fetchAll(); }, [username]);

    useEffect(() => {
        if (!showProfileMenu) return;
        const close = () => setShowProfileMenu(false);
        document.addEventListener('click', close);
        return () =>
            document.removeEventListener('click', close);
    }, [showProfileMenu]);

    const sortedPosts = [...posts]
    .filter(post => {
        if (sortBy === 'private') return post.visibility === 'PRIVATE';
        if (!isOwnProfile && post.visibility === 'PRIVATE') return false;
        return true;
    })
    .sort((a, b) => {
        if (sortBy === 'private') return new Date(b.createdAt) - new Date(a.createdAt);
        if (sortBy === 'newest') {
            if (a.isPinned && !b.isPinned) return -1;
            if (!a.isPinned && b.isPinned) return 1;
        }
        if (sortBy === 'newest')
            return new Date(b.createdAt) - new Date(a.createdAt);
        if (sortBy === 'oldest')
            return new Date(a.createdAt) - new Date(b.createdAt);
        if (sortBy === 'liked')
            return (b.likesCount || 0) - (a.likesCount || 0);
        if (sortBy === 'commented')
            return (b.commentsCount || 0) - (a.commentsCount || 0);
        return 0;
    });


    const fetchAll = async () => {
        setLoading(true);
        try {
            const [profileData, postsData] = await Promise.all([
                getUserProfile(token, username),
                getUserPosts(token, username)
            ]);
            setProfile(profileData);
            setPosts(postsData);
            setPostCount(postsData.length);
            const countData = await getFollowerCount(profileData.id);
            setCounts({ followers: countData.followers, following: countData.following });
            if (token && !isOwnProfile) {
                const s = await getFollowStatus(token, profileData.id);
                setIsFollowing(s.following);
                setIsPending(s.pending);
            }
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    const handleFollow = async () => {
        if (followLoading) return;
        setFollowLoading(true);
        try {
            if (isFollowing) {
                await unfollowUser(token, profile.id);
                setIsFollowing(false); setIsPending(false);
                setCounts(p => ({ ...p, followers: Math.max(0, p.followers - 1) }));
            } else {
                const data = await followUser(token, profile.id);
                if (data.pending) {
                    setIsPending(true); setIsFollowing(false);
                } else {
                    setIsFollowing(true); setIsPending(false);
                    setCounts(p => ({ ...p, followers: p.followers + 1 }));
                }
            }
        } catch (e) { console.error(e); }
        finally { setFollowLoading(false); }
    };

    const handleCountChange = (delta) => {
        if (isOwnProfile)
            setCounts(p => ({ ...p, following: Math.max(0, p.following + delta) }));
    };

    const avatarUrl = profile?.profilePictureUrl
        ? `${asset(profile.profilePictureUrl)}` : null;
    const initials = profile?.username?.[0]?.toUpperCase() || 'U';
    const isPrivateLocked = (profile?.privateAccount ?? profile?.isPrivate)
        && !isOwnProfile && !isFollowing;

    if (loading) return (
        <div style={{ display: 'flex', justifyContent: 'center',
            alignItems: 'center', height: '80vh' }}>
            <p style={{ color: 'var(--text-muted)' }}>Loading profile...</p>
        </div>
    );

    if (!profile) return (
        <div style={{ display: 'flex', justifyContent: 'center',
            alignItems: 'center', height: '80vh' }}>
            <p style={{ color: 'var(--text-muted)' }}>User not found.</p>
        </div>
    );

    // ── Private locked view ───────────────────────────────────────────
    if (isPrivateLocked) return (
        <div style={{ maxWidth: '480px', margin: '3rem auto',
            padding: '0 1rem' }}>
            <div className="card-solid" style={{ padding: '2.5rem',
                textAlign: 'center' }}>
                <div style={{ ...M.getAvatar(90, avatarUrl),
                    margin: '0 auto 1rem', fontSize: '28px',
                    border: '3px solid var(--border)' }}>
                    {!avatarUrl && initials}
                </div>
                <h2 style={{ color: 'var(--text-primary)',
                    margin: '0 0 4px', fontSize: '22px', fontWeight: '700',
                    display: 'flex', alignItems: 'center',
                    justifyContent: 'center', gap: '4px' }}>
                    @{profile.username}
                    {profile.isVerified && <VerifiedBadge size={20} />}
                </h2>
                {profile.fullName && (
                    <p style={{ color: 'var(--text-secondary)',
                        fontSize: '14px', margin: '0 0 16px' }}>
                        {profile.fullName}
                    </p>
                )}
                <div style={{ display: 'flex', gap: '24px',
                    justifyContent: 'center', margin: '0 0 20px' }}>
                    {[['Followers', counts.followers],
                      ['Following', counts.following]
                    ].map(([label, val]) => (
                        <div key={label}>
                            <p style={{ margin: 0, fontWeight: '700',
                                color: 'var(--text-primary)', fontSize: '18px' }}>
                                {val}
                            </p>
                            <p style={{ margin: 0, fontSize: '12px',
                                color: 'var(--text-muted)' }}>
                                {label}
                            </p>
                        </div>
                    ))}
                </div>
                <div style={{ padding: '12px 16px',
                    background: 'var(--hover-bg)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border)',
                    marginBottom: '20px' }}>
                    <p style={{ fontSize: '14px', fontWeight: '600',
                        color: 'var(--text-primary)', margin: '0 0 4px' }}>
                        🔒 This account is private
                    </p>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)',
                        margin: 0 }}>
                        Follow to see their posts and profile
                    </p>
                </div>
                <FollowBtn isFollowing={isFollowing} isPending={isPending}
                    loading={followLoading}
                    onClick={() => isFollowing
                        ? setUnfollowConfirm(true) : handleFollow()}/>
            </div>
            <ConfirmModal
                show={unfollowConfirm}
                icon="👤" iconBg="var(--danger-bg)"
                title={`Unfollow @${profile?.username}?`}
                message="Their posts will no longer appear in your feed."
                confirmLabel="Unfollow" confirmClass="btn-danger"
                onConfirm={() => { setUnfollowConfirm(false); handleFollow(); }}
                onCancel={() => setUnfollowConfirm(false)}/>
        </div>
    );

    // ── Main layout: left profile panel + right posts feed ────────────
    return (
        <div style={{
            display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: '0',
            maxWidth: '1100px', margin: '0 auto',
            padding: '1.5rem 1rem',
            alignItems: isMobile ? 'stretch' : 'flex-start',
        }}>
            {modal && profile?.id && (
                <FollowListModal type={modal} userId={profile.id}
                    onClose={() => setModal(null)}
                    onCountChange={handleCountChange}/>
            )}

            {/* ── LEFT: sticky profile card ── */}
            <div style={{
                width: isMobile ? '100%' : '280px', flexShrink: 0,
                position: isMobile ? 'static' : 'sticky',
                top: '24px',              
                alignSelf: 'flex-start',
                marginRight: isMobile ? 0 : '1.5rem', marginBottom: isMobile ? '1rem' : 0,
            }}>
                <div className="card-solid" style={{ padding: '1.5rem',
                    display: 'flex', flexDirection: 'column',
                    alignItems: 'center', textAlign: 'center' }}>

                    {/* Avatar */}
                    <div style={{ ...M.getAvatar(88, avatarUrl),
                        fontSize: '28px', marginBottom: '12px',
                        border: '3px solid var(--primary-border)' }}>
                        {!avatarUrl && initials}
                    </div>

                    <h2 style={{ margin: '0 0 2px', fontSize: '18px',
                        fontWeight: '700', color: 'var(--text-primary)',
                        display: 'flex', alignItems: 'center',
                        justifyContent: 'center', gap: '4px' }}>
                        {profile.fullName || `@${profile.username}`}
                        {profile.isVerified && <VerifiedBadge size={18} />}
                    </h2>
                    <p style={{ margin: '0 0 12px', fontSize: '13px',
                        color: 'var(--text-muted)' }}>
                        @{profile.username}
                    </p>

                    {profile.bio && (
                        <p style={{ margin: '0 0 14px', fontSize: '13px',
                            color: 'var(--text-secondary)', lineHeight: '1.6',
                            textAlign: 'center' }}>
                            {profile.bio}
                        </p>
                    )}

                    {/* Stats */}
                    <div style={{ display: 'flex', width: '100%',
                        borderTop: '1px solid var(--border)',
                        borderBottom: '1px solid var(--border)',
                        margin: '0 0 14px', padding: '12px 0' }}>
                        {[
                            [postCount,        'Posts',     null],
                            [counts.followers, 'Followers', 'followers'],
                            [counts.following, 'Following', 'following'],
                        ].map(([count, label, type], i) => (
                            <div key={label}
                                onClick={() => type && setModal(type)}
                                style={{
                                    flex: 1, textAlign: 'center',
                                    borderRight: i < 2
                                        ? '1px solid var(--border-light)' : 'none',
                                    cursor: type ? 'pointer' : 'default',
                                }}>
                                <p style={{ margin: 0, fontSize: '16px',
                                    fontWeight: '700', color: 'var(--text-primary)' }}>
                                    {count}
                                </p>
                                <p style={{ margin: 0, fontSize: '10px',
                                    color: 'var(--text-faint)',
                                    textDecoration: type ? 'underline' : 'none' }}>
                                    {label}
                                </p>
                            </div>
                        ))}
                    </div>

                    {/* Badges */}
                    <div style={{ display: 'flex', flexWrap: 'wrap',
                        gap: '6px', justifyContent: 'center', marginBottom: '14px' }}>
                        {profile.masterStack && (
                            <span style={M.badge('primary')}>
                                💻 {profile.masterStack}
                            </span>
                        )}
                        {profile.location && (
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                📍 {profile.location}
                            </span>
                        )}
                        {profile.availableForCollab && (
                            <span style={M.badge('success')}>✅ Open to Collab</span>
                        )}
                        {profile.isPrivate && (
                            <span style={M.badge('danger')}>🔒 Private</span>
                        )}
                        {profile.yearsOfExperience > 0 && (
                            <span style={{ fontSize: '11px', padding: '2px 8px',
                                background: 'var(--input-bg)',
                                color: 'var(--text-secondary)',
                                borderRadius: 'var(--radius-xl)',
                                border: '1px solid var(--border)' }}>
                                {profile.yearsOfExperience} yrs exp
                            </span>
                        )}
                    </div>

                    {/* Skills */}
                    {profile.skills?.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap',
                            gap: '4px', justifyContent: 'center', marginBottom: '14px' }}>
                            {profile.skills.map((s, i) => (
                                <span key={i} style={{ fontSize: '10px',
                                    padding: '2px 8px', background: 'var(--input-bg)',
                                    color: 'var(--text-secondary)',
                                    borderRadius: 'var(--radius-xl)' }}>
                                    {s}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Action buttons */}
                    <div style={{ display: 'flex', flexDirection: 'column',
                        gap: '8px', width: '100%' }}>
                        {isOwnProfile ? (
                            <>
                                <button onClick={() => window.location.href = '/profile'}
                                    className="btn-secondary btn-full"
                                    style={{ fontSize: '13px' }}>
                                    ✏️ Edit Profile
                                </button>
                                <button onClick={() => window.location.href = '/portfolio'}
                                    className="btn-secondary btn-full"
                                    style={{ fontSize: '13px' }}>
                                    🚀 My Portfolio
                                </button>
                            </>
                        ) : (
                            <>
                            {/* 3-dot menu */}
                            <div style={{ position: 'relative',
                                width: '100%' }}>
                                <button
                                    onClick={e => {
                                        e.stopPropagation();
                                        setShowProfileMenu(p => !p);
                                    }}
                                    className="btn-secondary btn-full"
                                    style={{ fontSize: '13px' }}>
                                    ⋯ More
                                </button>
                                {showProfileMenu && (
                                    <div style={{
                                        position: 'absolute',
                                        top: '38px', left: 0, right: 0,
                                        background: 'var(--modal-bg)',
                                        border: '1px solid var(--border)',
                                        borderRadius: '10px',
                                        boxShadow:
                                            '0 8px 24px rgba(0,0,0,0.25)',
                                        zIndex: 200, overflow: 'hidden' }}>
                                        <div
                                            onClick={e => {
                                                e.stopPropagation();
                                                setShowReportModal(true);
                                                setShowProfileMenu(false);
                                            }}
                                            style={{
                                                padding: '11px 16px',
                                                fontSize: '13px',
                                                color: 'var(--danger)',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '8px' }}
                                            onMouseOver={e =>
                                                e.currentTarget.style.background =
                                                'var(--hover-bg)'}
                                            onMouseOut={e =>
                                                e.currentTarget.style.background =
                                                'transparent'}>
                                            🚨 Report User
                                        </div>
                                    </div>
                                )}
                            </div>
                                <FollowBtn isFollowing={isFollowing}
                                    isPending={isPending} loading={followLoading}
                                    onClick={() => isFollowing
                                        ? setUnfollowConfirm(true) : handleFollow()}/>
                                <button onClick={async () => {
                                    const { getOrCreateConversation }
                                        = await import('../../api/messagingApi');
                                    const conv = await getOrCreateConversation(
                                        token, profile.id);
                                    window.location.href = `/messages/${conv.id}`;
                                }} className="btn-secondary btn-full"
                                    style={{ fontSize: '13px' }}>
                                    💬 Message
                                </button>
                                <button onClick={() =>
                                    window.location.href =
                                    `/user/${profile.username}/portfolio`}
                                    className="btn-secondary btn-full"
                                    style={{ fontSize: '13px' }}>
                                    🚀 Portfolio
                                </button>
                            </>
                        )}
                    </div>

                    {/* Social links */}
                    {(profile.githubUrl || profile.linkedinUrl || profile.websiteUrl) && (
                        <div style={{ display: 'flex', gap: '8px',
                            flexWrap: 'wrap', justifyContent: 'center',
                            marginTop: '14px', paddingTop: '14px',
                            borderTop: '1px solid var(--border)', width: '100%' }}>
                            {[['GitHub', profile.githubUrl, '🐙'],
                            ['LinkedIn', profile.linkedinUrl, '💼'],
                            ['Website', profile.websiteUrl, '🌐']]
                                .filter(([, u]) => u)
                                .map(([label, url, icon]) => (
                                    <a key={label} href={toUrl(url)}
                                        target="_blank" rel="noreferrer"
                                        style={{ fontSize: '12px', color: 'var(--primary)',
                                            textDecoration: 'none', padding: '4px 10px',
                                            border: '1px solid var(--primary-border)',
                                            borderRadius: 'var(--radius-md)',
                                            background: 'var(--primary-bg)' }}>
                                        {icon} {label}
                                    </a>
                                ))}
                        </div>
                    )}
                </div>
            </div>

            {/* ── RIGHT: posts feed ── */}
            <div style={{ flex: 1, minWidth: 0 }}>
                {posts.length > 0 && (
                    <div style={{
                        display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap',
                        marginBottom: '1rem', padding: '10px 14px',
                        background: 'var(--card-bg-solid)',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-lg)',
                    }}>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)',
                            fontWeight: '500', flexShrink: 0, order: 1 }}>
                            Sort by
                        </span>
                        <div style={isMobile ? { display: 'flex', gap: '6px', flexWrap: 'nowrap', overflowX: 'auto', order: 3, width: '100%', paddingBottom: '4px' } : { display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {[
                                { key: 'newest',    label: '🕐 Newest' },
                                { key: 'oldest',    label: '📅 Oldest' },
                                { key: 'liked',     label: '❤️ Most Liked' },
                                { key: 'commented', label: '💬 Most Commented' },
                                ...(isOwnProfile ? [{ key: 'private', label: '🔒 Private' }] : [])
                            ].map(opt => (
                                <button key={opt.key}
                                    onClick={() => setSortBy(opt.key)}
                                    style={{
                                        padding: '5px 12px', fontSize: '12px', flexShrink: 0, whiteSpace: 'nowrap',
                                        borderRadius: 'var(--radius-xl)',
                                        border: sortBy === opt.key
                                            ? '1px solid var(--primary)'
                                            : '1px solid var(--border)',
                                        background: sortBy === opt.key
                                            ? 'var(--primary-bg)' : 'transparent',
                                        color: sortBy === opt.key
                                            ? 'var(--primary)' : 'var(--text-muted)',
                                        cursor: 'pointer',
                                        fontWeight: sortBy === opt.key ? '600' : '400',
                                        transition: 'all 0.15s',
                                    }}>
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                        <span style={{ marginLeft: 'auto', order: 2, fontSize: '12px',
                            color: 'var(--text-faint)' }}>
                            {posts.length} post{posts.length !== 1 ? 's' : ''}
                        </span>
                    </div>
                )}

                {posts.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '4rem 2rem',
                        background: 'var(--card-bg-solid)',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-lg)' }}>
                        <div style={{ fontSize: '48px', marginBottom: '12px' }}>📝</div>
                        <p style={{ fontSize: '16px', fontWeight: '600',
                            color: 'var(--text-primary)', margin: '0 0 6px' }}>
                            No posts yet
                        </p>
                        <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
                            {isOwnProfile
                                ? 'Share your first post with the community'
                                : `@${profile.username} hasn't posted yet`}
                        </p>
                        {isOwnProfile && (
                            <button onClick={() => window.location.href = '/create-post'}
                                className="btn-primary"
                                style={{ marginTop: '16px', padding: '9px 24px',
                                    fontSize: '14px' }}>
                                Create Post
                            </button>
                        )}
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {sortedPosts.map(post => (
                            <PostCard key={post.id} post={post}
                                showPinBadge={true}
                                onDeleted={id => {
                                    setPosts(p => p.filter(x => x.id !== id));
                                    setPostCount(c => c - 1);
                                }}
                                onUpdated={u => setPosts(p =>
                                    p.map(x => x.id === u.id ? u : x))}/>
                        ))}
                    </div>
                )}
            </div>
            <ConfirmModal
                show={unfollowConfirm}
                icon="👤" iconBg="var(--danger-bg)"
                title={`Unfollow @${profile?.username}?`}
                message="Their posts will no longer appear in your feed."
                confirmLabel="Unfollow" confirmClass="btn-danger"
                onConfirm={() => { setUnfollowConfirm(false); handleFollow(); }}
                onCancel={() => setUnfollowConfirm(false)}/>

            {showReportModal && (
                <ReportModal
                    reportedUserId={profile?.id}
                    onClose={() => setShowReportModal(false)} />
            )}

        </div>
    );
};

export default UserProfile;