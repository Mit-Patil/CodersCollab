import React from 'react';
import * as M from '../../styles/mixins';
import VerifiedBadge from '../common/VerifiedBadge';

const BASE = 'http://localhost:8080';

const UserCard = ({ user, counts, followLoading, onFollow }) => {
    const avatarUrl = user.profilePictureUrl
        ? `${BASE}${user.profilePictureUrl}` : null;
    const initial = user.username?.[0]?.toUpperCase() || 'U';
    const c = counts[user.id] || { followers: 0, following: 0 };

    const followLabel = followLoading[user.id] ? '...'
        : user.isFollowing ? 'Unfollow'
        : user.isPending   ? 'Requested'
        : 'Follow';

    return (
        <div style={{
            ...M.userCard(),
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '1.25rem 1rem',
            minHeight: '280px',     // consistent card height
            gap: '0',               // remove gap, use margin instead
        }}>

            {/* Avatar */}
            <div onClick={() => window.location.href = `/user/${user.username}`}
                style={{
                    ...M.getAvatar(60, avatarUrl),
                    border: '2px solid var(--border)',
                    marginBottom: '12px', cursor: 'pointer', flexShrink: 0
                }}>
                {!avatarUrl && initial}
            </div>

            {/* Name + username */}
            <div style={{ textAlign: 'center', marginBottom: '10px', width: '100%' }}>
                <p onClick={() => window.location.href = `/user/${user.username}`}
                    style={{ fontSize: '14px', fontWeight: '700',
                        margin: 0, color: 'var(--text-primary)',
                        cursor: 'pointer', display: 'flex',
                        alignItems: 'center', justifyContent: 'center',
                        gap: '4px', overflow: 'hidden',
                        textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.fullName || `@${user.username}`}
                    {user.isVerified && <VerifiedBadge size={13} />}
                </p>
                {user.fullName && (
                    <p style={{ fontSize: '11px', color: 'var(--text-muted)',
                        margin: '2px 0 0' }}>
                        @{user.username}
                    </p>
                )}
            </div>

            {/* Stats */}
            <div style={{ display: 'flex', gap: '16px',
                marginBottom: '10px' }}>
                {[['Followers', c.followers],
                  ['Following', c.following]].map(([label, val]) => (
                    <div key={label} style={{ textAlign: 'center' }}>
                        <p style={{ fontSize: '14px', fontWeight: '600',
                            margin: 0, color: 'var(--text-primary)' }}>
                            {val}
                        </p>
                        <p style={{ fontSize: '10px',
                            color: 'var(--text-muted)', margin: 0 }}>
                            {label}
                        </p>
                    </div>
                ))}
            </div>

            {/* Stack badge — fixed height slot */}
            <div style={{ height: '24px', display: 'flex',
                alignItems: 'center', marginBottom: '8px' }}>
                {user.masterStack ? (
                    <span style={M.badge('primary')}>
                        💻 {user.masterStack}
                    </span>
                ) : (
                    <span style={{ fontSize: '11px',
                        color: 'var(--text-faint)' }}>
                        No stack set
                    </span>
                )}
            </div>

            {/* Skills — fixed height slot */}
            <div style={{ minHeight: '28px', display: 'flex',
                flexWrap: 'wrap', gap: '4px',
                justifyContent: 'center', alignItems: 'center',
                marginBottom: '8px', width: '100%' }}>
                {user.skills?.length > 0 ? (
                    user.skills.slice(0, 3).map((s, i) => (
                        <span key={i} style={{ fontSize: '10px',
                            padding: '2px 8px',
                            background: 'var(--input-bg)',
                            color: 'var(--text-secondary)',
                            borderRadius: 'var(--radius-xl)',
                            border: '1px solid var(--border)' }}>
                            {s}
                        </span>
                    ))
                ) : (
                    <span style={{ fontSize: '11px',
                        color: 'var(--text-faint)' }}>
                        No skills listed
                    </span>
                )}
            </div>

            <div style={{ flex: 1 }} />
            {/* Collab badge — fixed height slot */}
            <div style={{ height: '22px', display: 'flex',
                alignItems: 'center', marginBottom: '10px' }}>
                {user.availableForCollab && (
                    <span style={M.badge('success')}>
                        ✅ Open to Collab
                    </span>
                )}
            </div>


            {/* Follow button — always at bottom */}
            <button
                onClick={() => onFollow(user.id, user.isFollowing)}
                disabled={followLoading[user.id] || user.isPending}
                style={{
                    width: '100%', padding: '8px',
                    background: user.isFollowing ? 'transparent'
                        : user.isPending ? 'var(--text-muted)'
                        : 'var(--btn-gradient)',
                    color: user.isFollowing
                        ? 'var(--text-primary)' : '#fff',
                    border: user.isFollowing
                        ? '1px solid var(--border)' : 'none',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '13px', fontWeight: '600',
                    cursor: (followLoading[user.id] || user.isPending)
                        ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s',
                    fontFamily: 'var(--font-main)',
                }}>
                {followLabel}
            </button>
        </div>
    );
};

export default UserCard;