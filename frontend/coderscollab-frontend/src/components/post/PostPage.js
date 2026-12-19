import useIsMobile from '../../hooks/useIsMobile';
import { API_URL, asset } from '../../config';
import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getPostById } from '../../api/postApi';
import { toggleLike, getLikeStatus, addComment,
    getComments, deleteComment } from '../../api/likeCommentApi';
import { getAllConversations } from '../../api/messagingApi';
import ImageCarousel from '../common/ImageCarousel';
import CommentItem from '../common/CommentItem';
import Portal from '../../utils/Portal';
import * as M from '../../styles/mixins';
import { getMyGroups } from '../../api/groupApi';
import PostCard from '../home/PostCard';


const BASE = `${API_URL}`;

const timeAgo = (d) => {
    if (!d) return '';
    const s = Math.floor((new Date() - new Date(d)) / 1000);
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s/60)}m ago`;
    if (s < 86400) return `${Math.floor(s/3600)}h ago`;
    return `${Math.floor(s/86400)}d ago`;
};

const PostPage = () => {
    const isMobile = useIsMobile();
    const { token, user } = useAuth();
    const postId = window.location.pathname.split('/').pop();
    const commentBottomRef = useRef(null);

    const [post, setPost] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [comments, setComments] = useState([]);
    const [commentText, setCommentText] = useState('');
    const [commentLoading, setCommentLoading] = useState(false);


    useEffect(() => { fetchAll(); }, [postId]);

    useEffect(() => {
        commentBottomRef.current?.scrollIntoView(
            { behavior: 'smooth' });
    }, [comments]);

    const fetchAll = async () => {
        try {
            const [postData, commentsData] = await Promise.all([
                getPostById(token, postId),
                getComments(postId, token)
            ]);
            setPost(postData);
            setComments(commentsData);
        } catch (e) {
            setError('Post not found or access denied.');
        } finally { setLoading(false); }
    };

    useEffect(() => {
        if (!postId) return;
        const interval = setInterval(async () => {
            try {
                const fresh = await getComments(postId, token);
                setComments(fresh);
                setPost(p => p ? {
                    ...p,
                    commentsCount: fresh.reduce((t, c) =>
                        t + 1 + (c.replies?.length || 0), 0)
                } : p);
            } catch (e) {}
        }, 30000); // 30 seconds
        return () => clearInterval(interval);
    }, [postId, token]);

    const handleAddComment = async () => {
        if (!commentText.trim() || commentLoading) return;
        setCommentLoading(true);
        try {
            const c = await addComment(token, postId, commentText, null);
            setComments(p => [...p, c]);
            setCommentText('');
            setPost(p => ({
                ...p,
                commentsCount: (p.commentsCount || 0) + 1
            }));
        } finally { setCommentLoading(false); }
    };

    if (loading) return (
        <div className="page">
            <div style={{ display: 'flex', justifyContent: 'center',
                alignItems: 'center', height: '80vh' }}>
                <p style={{ color: 'var(--text-muted)' }}>
                    Loading post...
                </p>
            </div>
        </div>
    );

    if (error || !post) return (
        <div className="page">
            <div style={{ display: 'flex', justifyContent: 'center',
                alignItems: 'center', height: '80vh' }}>
                <p style={{ color: 'var(--danger)' }}>
                    {error || 'Post not found'}
                </p>
            </div>
        </div>
    );

    const postAvatar = post.profilePictureUrl
        ? `${asset(post.profilePictureUrl)}` : null;

    return (
        <div className="page">
            <div style={{ maxWidth: '1100px', margin: '0 auto',
                padding: '1rem 1rem 0' }}>
                <button onClick={() => window.history.back()}
                    className="btn-icon"
                    style={{ color: 'var(--text-primary)',
                        fontSize: '14px', marginBottom: '1rem' }}>
                    ← Back
                </button>
            </div>

            <div style={{ maxWidth: '1100px', margin: '0 auto',
                padding: '0 1rem 2rem',
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '1fr 380px',
                gap: '1rem', alignItems: 'start' }}>

                {/* LEFT — PostCard handles everything */}
                <PostCard
                    post={post}
                    hideComments={true}
                    onDeleted={() => window.history.back()}
                    onUpdated={updated => setPost(updated)}
                />

                {/* RIGHT — expanded comments panel */}
                <div className="card-solid"
                    style={{ padding: 0, overflow: 'hidden',
                        display: 'flex', flexDirection: 'column',
                        height: isMobile ? '70vh' : 'calc(100vh - 130px)',
                        position: isMobile ? 'static' : 'sticky', top: '68px' }}>

                    <div style={{ padding: '1rem 1.25rem',
                        borderBottom: '1px solid var(--border-light)' }}>
                        <h3 style={{ margin: 0, fontSize: '16px',
                            fontWeight: '600', color: 'var(--text-primary)' }}>
                            Comments ({post.commentsCount || 0})
                        </h3>
                    </div>

                    <div style={{ flex: 1, overflowY: 'auto', padding: '1rem' }}>
                        {comments.length === 0 ? (
                            <div style={{ display: 'flex', justifyContent: 'center',
                                alignItems: 'center', height: '100%' }}>
                                <p style={{ color: 'var(--text-muted)',
                                    fontSize: '14px', textAlign: 'center' }}>
                                    No comments yet.<br/>Be the first!
                                </p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex',
                                flexDirection: 'column', gap: '12px' }}>
                                    {comments.map(c => (
                                        <CommentItem key={c.id}
                                            comment={c} postId={postId}
                                            onDelete={async (id) => {
                                                setComments(p => p.filter(x => x.id !== id));
                                                try {
                                                    const r = await fetch(
                                                        `${API_URL}/api/posts/${postId}/comment-count`,
                                                        { headers: { Authorization: `Bearer ${token}` }});
                                                    if (r.ok) {
                                                        const data = await r.json();
                                                        setPost(p => ({ ...p, commentsCount: data.count }));
                                                    }
                                                } catch (e) {
                                                    setPost(p => ({
                                                        ...p,
                                                        commentsCount: Math.max(0, (p.commentsCount || 0) - 1)
                                                    }));
                                                }
                                            }}
                                        onReplyAdded={() => setPost(p => ({
                                            ...p, commentsCount: (p.commentsCount || 0) + 1
                                        }))}
                                        onReplyDeleted={() => setPost(p => ({
                                            ...p, commentsCount: Math.max(0, (p.commentsCount || 0) - 1)
                                        }))} />
                                    ))}
                                <div ref={commentBottomRef} />
                            </div>
                        )}
                    </div>

                    <div style={{ padding: '12px',
                        borderTop: '1px solid var(--border-light)',
                        display: 'flex', gap: '8px' }}>
                        <input value={commentText}
                            onChange={e => setCommentText(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleAddComment()}
                            placeholder="Write a comment..."
                            className="input"
                            style={{ flex: 1, fontSize: '13px',
                                borderRadius: 'var(--radius-xl)' }} />
                        <button onClick={handleAddComment}
                            disabled={commentLoading}
                            className="btn-primary"
                            style={{ padding: '8px 16px',
                                borderRadius: 'var(--radius-xl)' }}>
                            {commentLoading ? '...' : 'Post'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PostPage;