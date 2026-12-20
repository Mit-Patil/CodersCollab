import { API_URL, asset } from '../../config';
// FILE: src/components/activity/ActivityPage.jsx
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import PostCard from '../home/PostCard';
import * as M from '../../styles/mixins';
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

const TABS = [
    { key: 'posts',    label: '📝 My Posts'    },
    { key: 'liked',    label: '❤️ Liked'        },
    { key: 'comments', label: '💬 My Comments'  },
];

const stripCaption = (content) => {
    if (!content) return '';
    if (content.startsWith('%%CAPTION%%')) {
        const match = content.match(
            /^%%CAPTION%%[\s\S]*?%%ENDCAPTION%%([\s\S]*)$/);
        return match ? match[1].trim() : content;
    }
    return content;
};

// ── Liked post thumbnail card (Instagram grid style) ─────────────────────
const LikedCard = ({ post, onClick }) => {
    const [hovered, setHovered] = useState(false);
    const avatar = post.profilePictureUrl
        ? `${asset(post.profilePictureUrl)}` : null;

    return (
        <div
            onClick={onClick}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            style={{
                position: 'relative',
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                cursor: 'pointer',
                background: 'var(--card-bg-solid)',
                border: '1px solid var(--border)',
                transition: 'transform .2s, box-shadow .2s',
                transform: hovered ? 'scale(1.02)' : 'none',
                boxShadow: hovered ? '0 8px 24px rgba(0,0,0,0.3)' : 'none',
                aspectRatio: '1',
            }}>

            {/* Thumbnail — image if available, else code/text preview */}
            {post.imageUrls?.length > 0 ? (
                <img
                    src={`${asset(post.imageUrls[0])}`}
                    alt="post"
                    style={{ width: '100%', height: '100%',
                        objectFit: 'cover', display: 'block' }}/>
            ) : (
                <div style={{
                    width: '100%', height: '100%',
                    display: 'flex', alignItems: 'center',
                    justifyContent: 'center', padding: '12px',
                    background: post.postType === 'CODE'
                        ? '#0d1117' : 'var(--hover-bg)',
                    overflow: 'hidden',
                }}>
                    <p style={{
                        margin: 0,
                        fontSize: post.postType === 'CODE' ? '10px' : '12px',
                        color: post.postType === 'CODE' ? '#d4d4d4' : 'var(--text-secondary)',
                        fontFamily: post.postType === 'CODE' ? 'monospace' : 'inherit',
                        lineHeight: '1.4',
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 5,
                        WebkitBoxOrient: 'vertical',
                        textAlign: post.postType === 'CODE' ? 'left' : 'center',
                    }}>
                        {stripCaption(post.content)}
                    </p>
                </div>
            )}

            {/* Hover overlay */}
            {hovered && (
                <div style={{
                    position: 'absolute', inset: 0,
                    background: 'rgba(0,0,0,0.6)',
                    display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center',
                    gap: '8px', padding: '12px',
                }}>
                    {/* Author */}
                    <div style={{ display: 'flex', alignItems: 'center',
                        gap: '6px' }}>
                        <div style={{
                            ...M.getAvatar(24, avatar),
                            fontSize: '10px', border: '1px solid rgba(255,255,255,0.4)',
                        }}>
                            {!avatar && post.username?.[0]?.toUpperCase()}
                        </div>
                        <span style={{ color: '#fff', fontSize: '12px',
                            fontWeight: '600' }}>
                            @{post.username}
                        </span>
                    </div>
                    {/* Stats */}
                    <div style={{ display: 'flex', gap: '12px' }}>
                        <span style={{ color: '#fff', fontSize: '12px',
                            fontWeight: '600' }}>
                            ❤️ {post.likesCount ?? 0}
                        </span>
                        <span style={{ color: '#fff', fontSize: '12px',
                            fontWeight: '600' }}>
                            💬 {post.commentsCount ?? 0}
                        </span>
                    </div>
                    {/* Post type badge */}
                    <span style={{
                        fontSize: '10px', padding: '2px 8px',
                        background: 'rgba(55,138,221,0.8)',
                        color: '#fff', borderRadius: '4px',
                    }}>
                        {post.postType}
                    </span>
                </div>
            )}

            {/* Multi-image indicator */}
            {post.imageUrls?.length > 1 && (
                <div style={{
                    position: 'absolute', top: '6px', right: '6px',
                    fontSize: '14px',
                }}>⧉</div>
            )}
        </div>
    );
};

// ── Comment row — small post + comment side by side ───────────────────────
const CommentRow = ({ comment, onNavigate, onDelete, deleting }) => {
    const postAvatar = comment.postProfilePictureUrl
        ? `${asset(comment.postProfilePictureUrl)}` : null;

    return (
        <div style={{
            display: 'flex', gap: '0',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            overflow: 'hidden',
            marginBottom: '12px',
            background: 'var(--card-bg-solid)',
            transition: 'border-color .15s',
        }}
        onMouseOver={e => e.currentTarget.style.borderColor = 'var(--primary)'}
        onMouseOut={e => e.currentTarget.style.borderColor = 'var(--border)'}>

            {/* Left: post preview — clickable */}
            <div
                onClick={() => onNavigate(`/post/${comment.postId}`)}
                style={{
                    width: '52%', minWidth: 0,
                    padding: '12px 14px',
                    borderRight: '1px solid var(--border)',
                    cursor: 'pointer',
                    background: 'var(--hover-bg)',
                    display: 'flex', flexDirection: 'column', gap: '6px',
                }}>
                {/* Post author */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <div style={{ ...M.getAvatar(28, postAvatar), flexShrink: 0 }}>
                        {!postAvatar && comment.postUsername?.[0]?.toUpperCase()}
                    </div>
                    <div style={{ minWidth: 0 }}>
                        <p style={{ margin: 0, fontSize: '12px', fontWeight: '600',
                            color: 'var(--text-primary)',
                            display: 'flex', alignItems: 'center', gap: '3px',
                            overflow: 'hidden' }}>
                            <span style={{ overflow: 'hidden',
                                textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                @{comment.postUsername}
                            </span>
                            {comment.postIsVerified && <VerifiedBadge size={11} />}
                        </p>
                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center',
                            marginTop: '2px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '9px', padding: '1px 5px',
                                background: 'var(--primary-bg)', color: 'var(--primary)',
                                borderRadius: '4px', border: '1px solid var(--primary-border)' }}>
                                {comment.postType}
                            </span>
                            {comment.postLanguage && (
                                <span style={{ fontSize: '9px', color: 'var(--text-faint)' }}>
                                    {comment.postLanguage}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
                {/* Post content preview */}
                <p style={{
                    margin: 0, fontSize: '12px',
                    color: 'var(--text-secondary)', lineHeight: '1.5',
                    overflow: 'hidden', display: '-webkit-box',
                    WebkitLineClamp: 3, WebkitBoxOrient: 'vertical',
                    fontFamily: comment.postType === 'CODE' ? 'monospace' : 'inherit',
                    flex: 1,
                }}>
                    {stripCaption(comment.postContent) || '(Media post)'}
                </p>
                <p style={{ margin: 0, fontSize: '10px', color: 'var(--primary)',
                    fontWeight: '500' }}>
                    View post →
                </p>
            </div>

            {/* Right: comment */}
            <div style={{
                flex: 1, padding: '12px 14px',
                display: 'flex', flexDirection: 'column',
                justifyContent: 'space-between', gap: '8px',
            }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center',
                        justifyContent: 'space-between', marginBottom: '6px' }}>
                        <span style={{ fontSize: '11px', fontWeight: '600',
                            color: 'var(--primary)' }}>
                            Your comment
                        </span>
                        <span style={{ fontSize: '10px', color: 'var(--text-faint)' }}>
                            {timeAgo(comment.createdAt)}
                        </span>
                    </div>
                    <p style={{
                        margin: 0, fontSize: '13px',
                        color: 'var(--text-primary)', lineHeight: '1.5',
                        overflow: 'hidden', display: '-webkit-box',
                        WebkitLineClamp: 4, WebkitBoxOrient: 'vertical',
                    }}>
                        {comment.content}
                    </p>
                </div>

                {/* Delete button */}
                <button
                    onClick={e => { e.stopPropagation(); onDelete(comment.id, e); }}
                    disabled={deleting}
                    style={{
                        alignSelf: 'flex-start',
                        background: 'transparent',
                        border: '1px solid var(--danger)',
                        color: deleting ? 'var(--text-faint)' : 'var(--danger)',
                        cursor: deleting ? 'not-allowed' : 'pointer',
                        fontSize: '11px', padding: '4px 10px',
                        borderRadius: 'var(--radius-md)',
                        transition: 'all .15s',
                        display: 'flex', alignItems: 'center', gap: '4px',
                    }}
                    onMouseOver={e => {
                        if (!deleting) {
                            e.currentTarget.style.background = 'var(--danger)';
                            e.currentTarget.style.color = '#fff';
                        }
                    }}
                    onMouseOut={e => {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = deleting
                            ? 'var(--text-faint)' : 'var(--danger)';
                    }}>
                    {deleting ? '...' : '🗑 Delete'}
                </button>
            </div>
        </div>
    );
};

// ── Main ──────────────────────────────────────────────────────────────────
const ActivityPage = () => {
    const { token } = useAuth();
    const [tab,        setTab]        = useState('posts');
    const [myPosts,    setMyPosts]    = useState([]);
    const [likedPosts, setLikedPosts] = useState([]);
    const [myComments, setMyComments] = useState([]);
    const [loading,    setLoading]    = useState(false);
    const [loaded,     setLoaded]     = useState({});
    const [deletingCid,setDeletingCid]= useState(null);
    const [deleteModal, setDeleteModal] = useState(null); // { commentId, e }


    const handleDeleteComment = async (commentId, e) => {
        e.stopPropagation();
        setDeleteModal({ commentId });
    };

    const confirmDeleteComment = async () => {
        if (!deleteModal) return;
        const { commentId } = deleteModal;
        setDeleteModal(null);
        setDeletingCid(commentId);
        try {
            const r = await fetch(
                `${BASE}/api/posts/comments/${commentId}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` }
            });
            if (r.ok) setMyComments(p => p.filter(c => c.id !== commentId));
        } catch(e) { console.error(e); }
        finally { setDeletingCid(null); }
    };


    useEffect(() => {
        if (!loaded[tab]) fetchTab(tab);
    }, [tab]);

    const fetchTab = async (t) => {
        setLoading(true);
        try {
            if (t === 'posts') {
                // Reuses existing /api/posts/user endpoint via getUserPosts
                const r = await fetch(`${BASE}/api/posts/user`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (!r.ok) throw new Error(`${r.status}`);
                setMyPosts(await r.json());
            }
            if (t === 'liked') {
                const r = await fetch(`${BASE}/api/posts/liked`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (!r.ok) throw new Error(`${r.status}`);
                setLikedPosts(await r.json());
            }
            if (t === 'comments') {
                // FIX: correct endpoint path
                const r = await fetch(`${BASE}/api/posts/comments/my`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (!r.ok) throw new Error(`${r.status} - ${await r.text()}`);
                setMyComments(await r.json());
            }
        } catch(e) {
            console.error('Activity fetch error:', e.message);
        } finally {
            setLoading(false);
            setLoaded(p => ({ ...p, [t]: true }));
        }
    };


    const navigate = (path) => { window.location.href = path; };

    const EMPTY = {
        posts:    { icon:'📝', text:"You haven't posted anything yet.",   cta:'Create a post',   path:'/create-post' },
        liked:    { icon:'❤️', text:"You haven't liked any posts yet.",    cta:'Explore posts',   path:'/explore'     },
        comments: { icon:'💬', text:"You haven't commented on anything.",  cta:'Explore posts',   path:'/explore'     },
    };

    const isEmpty = () => {
        if (tab==='posts')    return myPosts.length===0;
        if (tab==='liked')    return likedPosts.length===0;
        if (tab==='comments') return myComments.length===0;
        return true;
    };

    return (
        <div style={{ maxWidth: '860px', margin: '0 auto',
            padding: '1.5rem 1.5rem' }}>

            <h2 style={{ margin: '0 0 1.5rem', fontSize: '22px',
                fontWeight: '700', color: 'var(--text-primary)' }}>
                My Activity
            </h2>

            {/* Tabs */}
            <div style={{ display: 'flex',
                borderBottom: '1px solid var(--border)',
                marginBottom: '1.5rem' }}>
                {TABS.map(t => (
                    <button key={t.key} onClick={() => setTab(t.key)}
                        style={{
                            padding: '10px 20px', fontSize: '14px',
                            fontWeight: tab===t.key ? '600' : '400',
                            color: tab===t.key ? 'var(--primary)' : 'var(--text-muted)',
                            background: 'transparent', border: 'none',
                            borderBottom: tab===t.key
                                ? '2px solid var(--primary)'
                                : '2px solid transparent',
                            cursor: 'pointer', transition: 'all .15s',
                            marginBottom: '-1px',
                        }}>
                        {t.label}
                    </button>
                ))}
            </div>

            {loading ? (
                <div style={{ textAlign:'center', padding:'4rem 0',
                    color:'var(--text-muted)' }}>Loading...</div>
            ) : isEmpty() ? (
                <div style={{ textAlign:'center', padding:'4rem 0' }}>
                    <div style={{ fontSize:'48px', marginBottom:'12px' }}>
                        {EMPTY[tab].icon}
                    </div>
                    <p style={{ fontSize:'16px', fontWeight:'600',
                        color:'var(--text-primary)', margin:'0 0 8px' }}>
                        {EMPTY[tab].text}
                    </p>
                    <button onClick={() => navigate(EMPTY[tab].path)}
                        className="btn-primary"
                        style={{ marginTop:'12px', padding:'9px 22px',
                            fontSize:'14px' }}>
                        {EMPTY[tab].cta}
                    </button>
                </div>
            ) : (
                <>
                    {/* ── MY POSTS — reuse PostCard with edit/delete ── */}
                    {tab === 'posts' && (
                        <div style={{ display:'flex', flexDirection:'column',
                            gap:'1rem' }}>
                            {myPosts.map(post => (
                                <PostCard key={post.id} post={post}
                                    onDeleted={id => setMyPosts(p =>
                                        p.filter(x => x.id !== id))}
                                    onUpdated={u => setMyPosts(p =>
                                        p.map(x => x.id===u.id ? u : x))}/>
                            ))}
                        </div>
                    )}

                    {/* ── LIKED — Instagram grid ── */}
                    {tab === 'liked' && (
                        <>
                            <p style={{ margin:'0 0 12px', fontSize:'13px',
                                color:'var(--text-muted)' }}>
                                {likedPosts.length} liked post{likedPosts.length!==1?'s':''}
                            </p>
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns:
                                    'repeat(auto-fill, minmax(min(180px, 46%), 1fr))',
                                gap: '8px',
                            }}>
                                {likedPosts.map(post => (
                                    <LikedCard key={post.id} post={post}
                                        onClick={() => navigate(`/post/${post.id}`)}/>
                                ))}
                            </div>
                        </>
                    )}

                    {/* ── COMMENTS — split card ── */}
                    {tab === 'comments' && (
                        <>
                            <p style={{ margin:'0 0 12px', fontSize:'13px',
                                color:'var(--text-muted)' }}>
                                {myComments.length} comment{myComments.length!==1?'s':''}
                            </p>
                            {myComments.map(comment => (
                                <CommentRow
                                    key={comment.id}
                                    comment={comment}
                                    onNavigate={navigate}
                                    onDelete={handleDeleteComment}
                                    deleting={deletingCid === comment.id}/>
                            ))}
                        </>
                    )}
                </>
            )}

            <ConfirmModal
                show={!!deleteModal}
                icon="🗑️"
                iconBg="var(--danger-bg)"
                title="Delete Comment"
                message="Are you sure you want to delete this comment? This action cannot be undone."
                confirmLabel="Delete Comment"
                confirmClass="btn-danger"
                onConfirm={confirmDeleteComment}
                onCancel={() => setDeleteModal(null)}
            />

        </div>
    );
};

export default ActivityPage;