import { API_URL, asset } from '../../config';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getProfile, updateProfile,
    uploadProfilePicture } from '../../api/profileApi';
import { getUserPosts } from '../../api/userApi';
import { getFollowerCount } from '../../api/followerApi';
import PostCard from '../home/PostCard';
import FollowListModal from '../common/FollowListModal';
import * as M from '../../styles/mixins';

const BASE = `${API_URL}`;
const toUrl = (url) => url?.startsWith('http') ? url : `https://${url}`;

const FIELDS = [
    { label: 'Full Name', name: 'fullName', type: 'text' },
    { label: 'Bio', name: 'bio', type: 'textarea' },
    { label: 'Location', name: 'location', type: 'text' },
    { label: 'Master Stack', name: 'masterStack', type: 'text' },
    { label: 'Skills (comma separated)', name: 'skills', type: 'text' },
    { label: 'Years of Experience', name: 'yearsOfExperience', type: 'number' },
    { label: 'GitHub URL', name: 'githubUrl', type: 'text' },
    { label: 'LinkedIn URL', name: 'linkedinUrl', type: 'text' },
    { label: 'Website URL', name: 'websiteUrl', type: 'text' },
];

const Profile = () => {
    const { token, updateUser } = useAuth();
    const [profile, setProfile] = useState(null);
    const [editing, setEditing] = useState(false);
    const [activeTab, setActiveTab] = useState('profile');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const [followerCount, setFollowerCount] = useState(0);
    const [followingCount, setFollowingCount] = useState(0);
    const [modal, setModal] = useState(null);
    const [modalList, setModalList] = useState([]);
    const [modalLoading, setModalLoading] = useState(false);
    const [form, setForm] = useState({
        fullName: '', bio: '', location: '',
        websiteUrl: '', githubUrl: '', linkedinUrl: '',
        masterStack: '', skills: '', yearsOfExperience: '',
        availableForCollab: true, isPrivate: false
    });

    const [accountForm, setAccountForm] = useState({
        newUsername: '', newPassword: '', confirmPassword: '',
        currentPassword: ''
    });
    const [accountMsg, setAccountMsg] = useState('');
    const [accountError, setAccountError] = useState('');
    const [accountSaving, setAccountSaving] = useState(false);


    const [usernameAvailable, setUsernameAvailable] = useState(null);
    const [usernameChecking, setUsernameChecking] = useState(false);

    useEffect(() => { fetchProfile(); }, []);

    useEffect(() => {
        const username = accountForm.newUsername;
        if (username.length < 3) { setUsernameAvailable(null); return; }
        // Don't check if same as current
        if (username === profile?.username) {
            setUsernameAvailable(false); return;
        }
        setUsernameChecking(true);
        const t = setTimeout(async () => {
            try {
                const r = await fetch(
                    `${API_URL}/api/auth/check-username?username=${username}`);
                const d = await r.json();
                setUsernameAvailable(d.available);
            } catch { setUsernameAvailable(null); }
            finally { setUsernameChecking(false); }
        }, 500);
        return () => clearTimeout(t);
    }, [accountForm.newUsername, profile?.username]);

    const fetchProfile = async () => {
        try {
            const data = await getProfile(token);
            const [postsData, counts] = await Promise.all([
                getUserPosts(token, data.username),
                getFollowerCount(data.id)
            ]);
            setProfile(data);
            setFollowerCount(counts.followers);
            setFollowingCount(counts.following);
            setForm({
                fullName: data.fullName || '',
                bio: data.bio || '',
                location: data.location || '',
                websiteUrl: data.websiteUrl || '',
                githubUrl: data.githubUrl || '',
                linkedinUrl: data.linkedinUrl || '',
                masterStack: data.masterStack || '',
                skills: data.skills?.join(', ') || '',
                yearsOfExperience: data.yearsOfExperience || '',
                availableForCollab: data.availableForCollab ?? true,
                isPrivate: data.isPrivate ?? false
            });
        } catch (e) {
            setMessage('Failed to load profile');
        } finally { setLoading(false); }
    };

    const handleUsernameChange = async () => {
        if (!accountForm.newUsername.trim()) return;
        setAccountSaving(true); setAccountError(''); setAccountMsg('');
        try {
            const r = await fetch(`${API_URL}/api/auth/complete-profile`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ username: accountForm.newUsername.trim() })
            });
            const data = await r.json();
            if (!r.ok) { setAccountError(data.message); return; }
            setAccountMsg('Username updated successfully!');
            setAccountForm(p => ({ ...p, newUsername: '' }));
            // Update profile display
            setProfile(p => ({ ...p, username: data.username }));
            updateUser({ username: data.username });
            setTimeout(() => setAccountMsg(''), 3000);
        } catch { setAccountError('Failed to update username'); }
        finally { setAccountSaving(false); }
    };

    const handlePasswordChange = async () => {
        if (!accountForm.currentPassword || !accountForm.newPassword) return;
        if (accountForm.newPassword !== accountForm.confirmPassword) {
            setAccountError('Passwords do not match'); return;
        }
        if (accountForm.newPassword.length < 6) {
            setAccountError('Password must be at least 6 characters'); return;
        }
        setAccountSaving(true); setAccountError(''); setAccountMsg('');
        try {
            const r = await fetch(`${API_URL}/api/auth/change-password`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    currentPassword: accountForm.currentPassword,
                    newPassword: accountForm.newPassword
                })
            });
            const data = await r.json();
            if (!r.ok) { setAccountError(data.message); return; }
            setAccountMsg('Password updated successfully!');
            setAccountForm(p => ({
                ...p, currentPassword: '', newPassword: '', confirmPassword: ''
            }));
            setTimeout(() => setAccountMsg(''), 3000);
        } catch { setAccountError('Failed to update password'); }
        finally { setAccountSaving(false); }
    };

    const handleChange = (e) => {
        const val = e.target.type === 'checkbox'
            ? e.target.checked : e.target.value;
        setForm(p => ({ ...p, [e.target.name]: val }));
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const payload = { ...form,
                skills: form.skills.split(',')
                    .map(s => s.trim()).filter(Boolean),
                yearsOfExperience: parseInt(form.yearsOfExperience) || 0
            };
            const data = await updateProfile(token, payload);
            setProfile(data);
            setEditing(false);
            setMessage('Profile updated!');
            updateUser({
                profilePictureUrl: data.profilePictureUrl,
                isVerified: data.isVerified,
                fullName: data.fullName
            });
            setTimeout(() => setMessage(''), 3000);
        } catch (e) {
            setMessage('Failed to update profile');
        } finally { setSaving(false); }
    };

    const handlePictureUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            const data = await uploadProfilePicture(token, file);
            setProfile(data);
            setMessage('Picture updated!');
            updateUser({ profilePictureUrl: data.profilePictureUrl });
            setTimeout(() => setMessage(''), 3000);
        } catch (e) { setMessage('Upload failed'); }
    };

    // Replace the entire openModal function:
    const openModal = (type) => {
        if (!profile?.id) return;
        setModal(type); // type is 'followers' or 'following'
    };

    const avatarUrl = profile?.profilePictureUrl
        ? `${asset(profile.profilePictureUrl)}` : null;

    if (loading) return (
        <div className="page" style={{ display: 'flex',
            justifyContent: 'center', alignItems: 'center',
            height: '100vh' }}>
            <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
        </div>
    );

    return (
        <div className="page">

        {modal && profile?.id && (
            <FollowListModal
                type={modal}
                userId={profile.id}
                onClose={() => setModal(null)}
                onCountChange={(delta) => {
                    setFollowingCount(prev => Math.max(0, prev + delta));
                }}
            />
        )}

            <div style={{ maxWidth: '700px', margin: '2rem auto',
                padding: '0 1rem' }}>

                {/* Tabs */}
                <div style={{ display: 'flex', gap: '8px',
                    marginBottom: '1rem' }}>
                    {[
                        ['profile', '👤 Profile'],
                        ['account', '⚙️ Account'],
                    ].map(([tab, label]) => (
                        <button key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={activeTab === tab ? 'btn-primary' : 'btn-secondary'}
                            style={{ padding: '8px 20px', fontSize: '13px', fontWeight: '600' }}>
                            {label}
                        </button>
                    ))}
                </div>

                {activeTab === 'account' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

                        {accountMsg && (
                            <p style={{ color: 'var(--success)', fontSize: '13px',
                                fontWeight: '600', textAlign: 'center',
                                background: 'var(--success-bg)', padding: '10px',
                                borderRadius: 'var(--radius-md)',
                                border: '1px solid var(--success)' }}>
                                ✓ {accountMsg}
                            </p>
                        )}
                        {accountError && (
                            <p style={{ color: 'var(--danger)', fontSize: '13px',
                                textAlign: 'center', background: 'var(--danger-bg)',
                                padding: '10px', borderRadius: 'var(--radius-md)',
                                border: '1px solid var(--danger)' }}>
                                {accountError}
                            </p>
                        )}

                        {/* Change Username */}
                        <div className="card-solid" style={{ padding: '1.5rem' }}>
                            <h3 style={{ margin: '0 0 4px', fontSize: '15px',
                                fontWeight: '600', color: 'var(--text-primary)' }}>
                                Change Username
                            </h3>
                            <p style={{ margin: '0 0 16px', fontSize: '12px',
                                color: 'var(--text-muted)' }}>
                                Current: <strong>@{profile?.username}</strong>
                            </p>
                            <input
                                value={accountForm.newUsername}
                                onChange={e => {
                                    setAccountError('');
                                    setAccountForm(p => ({
                                        ...p,
                                        newUsername: e.target.value
                                            .toLowerCase()
                                            .replace(/[^a-z0-9_]/g, '')
                                    }));
                                }}
                                placeholder="New username"
                                className="input"
                                style={{ marginBottom: '12px' }}
                            />
                            {accountForm.newUsername.length >= 3 && (
                                <p style={{ fontSize: '11px', margin: '0 0 12px',
                                    color: usernameChecking ? 'var(--text-muted)'
                                        : accountForm.newUsername === profile?.username ? 'var(--danger)'
                                        : usernameAvailable ? 'var(--success)' : 'var(--danger)' }}>
                                    {usernameChecking ? 'Checking...'
                                        : accountForm.newUsername === profile?.username
                                            ? '✗ That is your current username'
                                        : usernameAvailable ? '✓ Available'
                                        : '✗ Already taken'}
                                </p>
                            )}
                            <button onClick={handleUsernameChange}
                                disabled={accountSaving || !accountForm.newUsername.trim()
                                    || !usernameAvailable || usernameChecking}
                                className="btn-primary"
                                style={{ padding: '9px 24px', fontSize: '13px' }}>
                                {accountSaving ? 'Saving...' : 'Update Username'}
                            </button>
                        </div>

                        {/* Change Password — only for LOCAL provider users */}
                        {profile?.oauthProvider == null && (
                            <div className="card-solid" style={{ padding: '1.5rem' }}>
                                <h3 style={{ margin: '0 0 4px', fontSize: '15px',
                                    fontWeight: '600', color: 'var(--text-primary)' }}>
                                    Change Password
                                </h3>
                                <p style={{ margin: '0 0 16px', fontSize: '12px',
                                    color: 'var(--text-muted)' }}>
                                    Choose a strong password for your account
                                </p>
                                {[
                                    ['currentPassword', 'Current Password'],
                                    ['newPassword', 'New Password'],
                                    ['confirmPassword', 'Confirm New Password'],
                                ].map(([field, label]) => (
                                    <div key={field} style={{ marginBottom: '12px' }}>
                                        <label style={{ display: 'block', fontSize: '12px',
                                            fontWeight: '600', color: 'var(--text-secondary)',
                                            marginBottom: '4px' }}>
                                            {label}
                                        </label>
                                        <input
                                            type="password"
                                            value={accountForm[field]}
                                            onChange={e => {
                                                setAccountError('');
                                                setAccountForm(p => ({
                                                    ...p, [field]: e.target.value
                                                }));
                                            }}
                                            placeholder="••••••••"
                                            className="input"
                                        />
                                    </div>
                                ))}
                                <button onClick={handlePasswordChange}
                                    disabled={accountSaving}
                                    className="btn-primary"
                                    style={{ padding: '9px 24px', fontSize: '13px' }}>
                                    {accountSaving ? 'Saving...' : 'Update Password'}
                                </button>
                            </div>
                        )}

                        {/* OAuth users — info card instead of password section */}
                        {profile?.oauthProvider != null && (
                            <div className="card-solid" style={{ padding: '1.5rem' }}>
                                <h3 style={{ margin: '0 0 8px', fontSize: '15px',
                                    fontWeight: '600', color: 'var(--text-primary)' }}>
                                    Password
                                </h3>
                                <div style={{ padding: '12px', background: 'var(--hover-bg)',
                                    borderRadius: 'var(--radius-md)',
                                    border: '1px solid var(--border)' }}>
                                    <p style={{ margin: 0, fontSize: '13px',
                                        color: 'var(--text-muted)' }}>
                                        Your account uses{' '}
                                        <strong style={{ color: 'var(--text-primary)' }}>
                                            {profile.oauthProvider}
                                        </strong>{' '}
                                        to sign in. Password management is handled by your
                                        OAuth provider.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                )}
                {activeTab === 'profile' && (
                    <div className="card-solid"
                        style={{ padding: '2rem' }}>

                        {/* Profile Header */}
                        <div style={{ display: 'flex',
                            alignItems: 'center', gap: '1.5rem',
                            marginBottom: '1.5rem' }}>

                            {/* Avatar */}
                            <div style={{ position: 'relative' }}>
                                <div style={{ ...M.getAvatar(90, avatarUrl),
                                    fontSize: '28px',
                                    border: '3px solid var(--primary)' }}>
                                    {!avatarUrl &&
                                        profile?.username?.[0]?.toUpperCase()}
                                </div>
                                <label style={{ position: 'absolute',
                                    bottom: 0, right: 0,
                                    background: 'var(--primary)',
                                    color: '#fff', borderRadius: '50%',
                                    width: '28px', height: '28px',
                                    display: 'flex', alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer', fontSize: '14px',
                                    border: '2px solid var(--card-bg-solid)' }}>
                                    📷
                                    <input type="file" accept="image/*"
                                        onChange={handlePictureUpload}
                                        style={{ display: 'none' }} />
                                </label>
                            </div>

                            <div>
                                <h2 style={{ color: 'var(--text-primary)',
                                    margin: '0 0 4px',
                                    fontSize: '20px' }}>
                                    @{profile?.username}
                                </h2>
                                <p style={{ color: 'var(--text-muted)',
                                    fontSize: '13px', margin: '0 0 10px' }}>
                                    {profile?.email?.endsWith('@github.oauth')
                                        ? `Signed in via GitHub`
                                        : profile?.email}
                                </p>
                                <div style={{ display: 'flex',
                                    gap: '16px', marginBottom: '10px' }}>
                                    {[['followers', followerCount, 'Followers'],
                                      ['following', followingCount, 'Following']
                                    ].map(([type, count, label]) => (
                                        <div key={type}
                                            onClick={() => openModal(type)}
                                            style={{ cursor: 'pointer' }}>
                                            <span style={{ fontWeight: '600',
                                                color: 'var(--text-primary)',
                                                fontSize: '15px' }}>
                                                {count}
                                            </span>
                                            <span style={{
                                                color: 'var(--text-muted)',
                                                fontSize: '13px',
                                                marginLeft: '4px',
                                                textDecoration: 'underline' }}>
                                                {label}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                                <span style={M.badge(
                                    profile?.availableForCollab
                                        ? 'success' : 'danger')}>
                                    {profile?.availableForCollab
                                        ? 'Available for Collab'
                                        : 'Not Available'}
                                </span>
                            </div>
                        </div>

                        {/* Message */}
                        {message && (
                            <p style={{ textAlign: 'center',
                                color: 'var(--primary)',
                                marginBottom: '1rem',
                                fontWeight: '600' }}>
                                {message}
                            </p>
                        )}

                        {/* View Mode */}
                        {!editing ? (
                            <div>
                                {[
                                    { title: 'Basic Info', fields: [
                                        ['Name', profile?.fullName],
                                        ['Bio', profile?.bio],
                                        ['Location', profile?.location],
                                    ]},
                                    { title: 'Dev Info', fields: [
                                        ['Stack', profile?.masterStack],
                                        ['Skills', profile?.skills?.join(', ')],
                                        ['Experience', profile?.yearsOfExperience
                                            ? `${profile.yearsOfExperience} yrs`
                                            : null],
                                    ]},
                                    { title: 'Social Links', fields: [
                                        ['GitHub', profile?.githubUrl],
                                        ['LinkedIn', profile?.linkedinUrl],
                                        ['Website', profile?.websiteUrl],
                                    ]},
                                ].map(section => (
                                    <div key={section.title}
                                        style={{ marginBottom: '1rem',
                                            padding: '1rem',
                                            background: 'var(--hover-bg)',
                                            borderRadius: 'var(--radius-md)',
                                            border: '1px solid var(--border)' }}>
                                        <h3 style={{ color: 'var(--primary)',
                                            margin: '0 0 8px',
                                            fontSize: '15px',
                                            fontWeight: '600' }}>
                                            {section.title}
                                        </h3>
                                        {section.fields.map(([label, value]) => (
                                            <p key={label}
                                                style={{ margin: '4px 0',
                                                    fontSize: '14px',
                                                    color: 'var(--text-secondary)' }}>
                                                <b style={{ color: 'var(--text-primary)' }}>
                                                    {label}:
                                                </b>{' '}
                                                {value || '—'}
                                            </p>
                                        ))}
                                    </div>
                                ))}
                                <button onClick={() => setEditing(true)}
                                    className="btn-primary btn-full"
                                    style={{ marginTop: '1rem' }}>
                                    Edit Profile
                                </button>
                            </div>
                        ) : (
                            /* Edit Mode */
                            <div>
                                {FIELDS.map(f => (
                                    <div key={f.name}
                                        style={{ marginBottom: '1rem' }}>
                                        <label style={{ display: 'block',
                                            marginBottom: '4px',
                                            fontSize: '13px',
                                            fontWeight: '600',
                                            color: 'var(--text-secondary)' }}>
                                            {f.label}
                                        </label>
                                        {f.type === 'textarea' ? (
                                            <textarea name={f.name}
                                                value={form[f.name]}
                                                onChange={handleChange}
                                                className="input"
                                                style={{ minHeight: '80px',
                                                    resize: 'vertical' }} />
                                        ) : (
                                            <input type={f.type}
                                                name={f.name}
                                                value={form[f.name]}
                                                onChange={handleChange}
                                                className="input" />
                                        )}
                                    </div>
                                ))}

                                {/* Checkboxes */}
                                {[['availableForCollab',
                                    'Available for Collaboration', null],
                                  ['isPrivate', 'Private Account',
                                    'Only followers can see your posts']
                                ].map(([name, label, hint]) => (
                                    <div key={name}
                                        style={{ marginBottom: '1rem' }}>
                                        <label style={{ fontSize: '13px',
                                            color: 'var(--text-secondary)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px', cursor: 'pointer' }}>
                                            <input type="checkbox"
                                                name={name}
                                                checked={form[name]}
                                                onChange={handleChange} />
                                            {label}
                                        </label>
                                        {hint && (
                                            <p style={{ fontSize: '11px',
                                                color: 'var(--text-faint)',
                                                margin: '4px 0 0 22px' }}>
                                                {hint}
                                            </p>
                                        )}
                                    </div>
                                ))}

                                <div style={{ display: 'flex', gap: '1rem' }}>
                                    <button onClick={handleSave}
                                        disabled={saving}
                                        className="btn-primary btn-full">
                                        {saving ? 'Saving...' : 'Save Changes'}
                                    </button>
                                    <button onClick={() => setEditing(false)}
                                        className="btn-secondary btn-full">
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                    )}

            </div>
        </div>
    );
};

export default Profile;