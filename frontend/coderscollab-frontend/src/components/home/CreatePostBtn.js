import { API_URL, asset } from '../../config';
// FILE: src/components/home/CreatePostBtn.jsx
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getProfile } from '../../api/profileApi';
import * as M from '../../styles/mixins';

const BASE = `${API_URL}`;

const CreatePostBtn = () => {
    const { user, token } = useAuth();
    const [avatarUrl, setAvatarUrl] = useState(null);

    useEffect(() => {
        if (!token) return;
        getProfile(token)
            .then(p => {
                if (p?.profilePictureUrl)
                    setAvatarUrl(`${asset(p.profilePictureUrl)}`);
            })
            .catch(() => {});
    }, [token]);

    const initials = user?.username?.[0]?.toUpperCase() || 'U';

    return (
        <div className="card-solid"
            style={{ padding: '1rem', marginBottom: '1rem',
                display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={M.getAvatar(40, avatarUrl)}>
                {!avatarUrl && initials}
            </div>
            <button
                onClick={() => window.location.href = '/create-post'}
                className="input"
                style={{
                    flex: 1, padding: '10px 16px',
                    borderRadius: 'var(--radius-xl)',
                    textAlign: 'left', cursor: 'pointer',
                    color: 'var(--text-muted)', fontSize: '13px',
                    background: 'var(--input-bg)',
                    border: '1px solid var(--border)',
                    transition: 'border-color 0.15s',
                }}
                onMouseOver={e =>
                    e.currentTarget.style.borderColor = 'var(--primary)'}
                onMouseOut={e =>
                    e.currentTarget.style.borderColor = 'var(--border)'}>
                What's on your mind?
            </button>
        </div>
    );
};

export default CreatePostBtn;