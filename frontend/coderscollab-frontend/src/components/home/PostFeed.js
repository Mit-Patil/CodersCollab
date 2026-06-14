import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getFeaturedPosts } from '../../api/postApi';
import PostCard from './PostCard';

const PostFeed = ({ posts, loading, onDeleted, onUpdated }) => {
    const { token, user } = useAuth();
    const [activeTab, setActiveTab] = useState('All Posts');
    const [featuredPosts, setFeaturedPosts] = useState([]);
    const [featuredLoading, setFeaturedLoading] = useState(false);

    useEffect(() => {
        if (activeTab !== 'Featured' || !token) return;
        if (featuredPosts.length > 0) return; // already loaded
        setFeaturedLoading(true);
        getFeaturedPosts(token)
            .then(setFeaturedPosts)
            .catch(() => {})
            .finally(() => setFeaturedLoading(false));
    }, [activeTab, token]);

    const filtered = activeTab === 'My Posts'
        ? posts.filter(p => p.username === user?.username)
        : activeTab === 'Featured'
        ? featuredPosts
        : posts;

    const isLoading = activeTab === 'Featured' ? featuredLoading : loading;

    return (
        <div>
            {/* Tabs */}
            <div style={{ display: 'flex', gap: '6px', marginBottom: '1rem' }}>
                {['All Posts', 'My Posts', 'Featured'].map(tab => (
                    <button key={tab} onClick={() => setActiveTab(tab)}
                        style={{
                            flex: 1, padding: '9px 8px',
                            fontSize: '12px', fontWeight: '600',
                            borderRadius: 'var(--radius-md)',
                            border: activeTab === tab
                                ? '1px solid var(--primary)'
                                : '1px solid var(--border)',
                            background: activeTab === tab
                                ? 'var(--primary-bg)' : 'transparent',
                            color: activeTab === tab
                                ? 'var(--primary)' : 'var(--text-muted)',
                            cursor: 'pointer', transition: 'all 0.15s',
                            display: 'flex', alignItems: 'center',
                            justifyContent: 'center', gap: '5px'
                        }}>
                        {tab === 'Featured' ? '⭐ ' : ''}{tab}
                    </button>
                ))}
            </div>

            {/* Featured banner — only on Featured tab */}
            {activeTab === 'Featured' && !featuredLoading && (
                <div style={{
                    padding: '10px 14px', marginBottom: '12px',
                    background: 'linear-gradient(135deg, rgba(245,158,11,0.1), rgba(74,158,255,0.1))',
                    border: '1px solid rgba(245,158,11,0.3)',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '12px', color: 'var(--text-muted)',
                    display: 'flex', alignItems: 'center', gap: '8px'
                }}>
                    <span style={{ fontSize: '16px' }}>⭐</span>
                    <span>Hand-picked posts by our admins</span>
                </div>
            )}

            {/* Content */}
            {isLoading ? (
                <div className="empty-state">Loading posts...</div>
            ) : filtered.length === 0 ? (
                <div className="empty-state">
                    {activeTab === 'Featured'
                        ? 'No featured posts yet'
                        : activeTab === 'My Posts'
                        ? 'You haven\'t posted anything yet'
                        : 'No posts yet. Be the first to post!'}
                </div>
            ) : (
                <div style={{ display: 'flex',
                    flexDirection: 'column', gap: '1rem' }}>
                    {filtered.map(post => (
                        <PostCard key={post.id} post={post}
                            showPinBadge={false}
                            onDeleted={onDeleted}
                            onUpdated={onUpdated} />
                    ))}
                </div>
            )}
        </div>
    );
};

export default PostFeed;