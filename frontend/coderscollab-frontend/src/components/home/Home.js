import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getAllPosts } from '../../api/postApi';
import CreatePostBtn from './CreatePostBtn';
import PostFeed from './PostFeed';
import * as M from '../../styles/mixins';
import { followUser, unfollowUser, getFollowStatus } from '../../api/followerApi';

const BASE = 'http://localhost:8080';


const CollabDevRow = ({ dev, token }) => {
    const [state, setState] = useState({
        following: dev.isFollowing || false,
        pending:   dev.isPending  || false,
    });
    const [followLoading, setFollowLoading] = useState(false);
    const avatar = dev.profilePictureUrl
        ? `${BASE}${dev.profilePictureUrl}` : null;


    useEffect(() => {
        setState({
            following: dev.isFollowing || false,
            pending:   dev.isPending  || false,
        });
    }, [dev.isFollowing, dev.isPending]);

    const handleFollow = async (e) => {
        e.stopPropagation();
        if (followLoading || state.pending) return;
        setFollowLoading(true);
        try {
            if (state.following) {
                await unfollowUser(token, dev.id);
                setState({ following: false, pending: false });
            } else {
                const data = await followUser(token, dev.id);
                setState({
                    following: !data?.pending,
                    pending:   data?.pending ?? false,
                });
            }
        } catch (e) { console.error(e); }
        finally { setFollowLoading(false); }
    };

    // Same label logic as FollowListModal
    const btnLabel = followLoading    ? '...'
        : state.following ? 'Unfollow'
        : state.pending   ? 'Requested'
        : 'Follow';

    return (
        <div onClick={() => window.location.href = `/user/${dev.username}`}
            style={{ display: 'flex', alignItems: 'center',
                gap: '12px', padding: '10px 8px',
                borderRadius: 'var(--radius-md)', cursor: 'pointer',
                transition: 'background 0.15s' }}
            onMouseOver={e => e.currentTarget.style.background = 'var(--hover-bg)'}
            onMouseOut={e => e.currentTarget.style.background = 'transparent'}>

            <div style={{ ...M.getAvatar(42, avatar),
                fontSize: '14px', flexShrink: 0 }}>
                {!avatar && dev.username?.[0]?.toUpperCase()}
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: '14px', fontWeight: '600',
                    color: 'var(--text-primary)', overflow: 'hidden',
                    textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    @{dev.username}
                </p>
                {dev.fullName && (
                    <p style={{ margin: '2px 0 0', fontSize: '12px',
                        color: 'var(--text-muted)', overflow: 'hidden',
                        textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {dev.fullName}
                    </p>
                )}
            </div>

            {/* Exact same button style as FollowListModal */}
            <button onClick={handleFollow}
                disabled={followLoading || state.pending}
                style={{
                    padding: '6px 14px', flexShrink: 0,
                    background: state.following ? 'transparent'
                        : state.pending  ? 'var(--text-muted)'
                        : 'var(--btn-gradient)',
                    color: state.following
                        ? 'var(--text-primary)' : '#fff',
                    border: state.following
                        ? '1px solid var(--border)' : 'none',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '12px', fontWeight: '600',
                    cursor: (followLoading || state.pending)
                        ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s', minWidth: '80px',
                    fontFamily: 'var(--font-main)',
                }}>
                {btnLabel}
            </button>
        </div>
    );
};

const Home = () => {

    const { token } = useAuth();
    const [posts,   setPosts]   = useState([]);
    const [loading, setLoading] = useState(true);
    const [collabDevs, setCollabDevs] = useState([]);


    
    useEffect(() => {
            if (!token) return;
            getAllPosts(token)
                .then(setPosts)
                .catch(() => {})
                .finally(() => setLoading(false));

            const interval = setInterval(() => {
                getAllPosts(token).then(setPosts).catch(() => {});
            }, 30000);
            return () => clearInterval(interval);
        }, [token]);

    useEffect(() => {
        if (!token) return;
        fetch(`${BASE}/api/profile/explore?availableForCollab=true`, {
            headers: { Authorization: `Bearer ${token}` }
        })
        .then(r => r.json())
        .then(async data => {
            const top5 = data.slice(0, 5);
            const enriched = await Promise.all(top5.map(async dev => {
                try {
                    // FIX: use getFollowStatus from followerApi
                    const status = await getFollowStatus(token, dev.id);
                    return {
                        ...dev,
                        isFollowing: status.following || false,
                        isPending:   status.pending   || false,
                    };
                } catch {
                    return { ...dev, isFollowing: false, isPending: false };
                }
            }));
            setCollabDevs(enriched);
        })
        .catch(() => {});
    }, [token]);
    
    return (
        <div style={{ display: 'flex', minHeight: '100vh',
            background: 'var(--bg)' }}>

            {/* Center feed — max 680px, centered between sidebar and right panel */}
            <div style={{
                flex: 1, minWidth: 0,
                borderRight: '1px solid var(--border)',
            }}>
                <div style={{
                    maxWidth: '720px',
                    margin: '0 auto',
                    padding: '1.5rem 1.5rem',
                }}>
                    <CreatePostBtn/>
                    <PostFeed
                        posts={posts}
                        loading={loading}
                        onDeleted={id => setPosts(p =>
                            p.filter(x => x.id !== id))}
                        onUpdated={updated => setPosts(p =>
                            p.map(x => x.id === updated.id ? updated : x))}/>
                </div>
            </div>


            {/* Right panel */}
            <div style={{ width: '330px', flexShrink: 0,
                padding: '1.8rem 1rem',
                borderLeft: '1px solid var(--border)' }}>

                <div style={{ position: 'sticky', top: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between',
                        alignItems: 'center', marginBottom: '4px' }}>
                        <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '600',
                            color: 'var(--text-primary)' }}>
                            🤝 Open to Collab
                        </h3>
                        <span onClick={() => window.location.href = '/explore?collab=true'}
                            style={{ fontSize: '12px', color: 'var(--primary)',
                                cursor: 'pointer', fontWeight: '600' }}>
                            See all
                        </span>
                    </div>
                    <p style={{ margin: '0 0 12px 2px', fontSize: '12px',
                        color: 'var(--text-muted)' }}>
                        Developers looking to build together
                    </p>

                    {collabDevs.length === 0 ? (
                        <p style={{ textAlign: 'center', color: 'var(--text-muted)',
                            fontSize: '13px', padding: '2rem 0' }}>
                            No developers available right now
                        </p>
                    ) : collabDevs.map(dev => (
                        <CollabDevRow key={dev.id} dev={dev} token={token} />
                    ))}
                </div>
            </div>
        </div>
    );
};

export default Home;