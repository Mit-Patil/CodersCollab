import { API_URL } from '../../config';
import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';

const BASE = `${API_URL}`;

const REASONS = [
    'Spam', 'Harassment', 'Hate Speech',
    'Misinformation', 'Inappropriate Content','Ban Appeal', 'Other'
];


const ReportModal = ({ onClose, reportedUserId,
        reportedPostId, reportedCommentId,
        reportedGroupId }) => {
    const { token } = useAuth();
    const [reason, setReason] = useState('');
    const [description, setDescription] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async () => {
        if (!reason) return;
        setSubmitting(true);

    try {
        const res = await fetch(`${BASE}/api/reports`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json' },
            body: JSON.stringify({
                reason, description,
                reportedUserId, reportedPostId,
                reportedCommentId, reportedGroupId
            })
        });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const msg = data.message || '';
        if (msg.toLowerCase().includes('already reported')) {
            setError('You already have a pending report for this. Wait for admin review.');
        } else {
            setError(msg || 'Failed to submit report.');
        }
        return;
    }
    setDone(true);
    setTimeout(onClose, 1500);
    } catch (e) {
        setError('Something went wrong. Try again.');
    }       
            finally { setSubmitting(false); }
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-box"
                style={{ maxWidth: '380px' }}
                onClick={e => e.stopPropagation()}>
                {done ? (
                    <div style={{ textAlign: 'center',
                        padding: '1rem' }}>
                        <div style={{ fontSize: '48px',
                            marginBottom: '12px' }}>✅</div>
                        <p style={{ fontSize: '16px',
                            fontWeight: '700',
                            color: 'var(--text-primary)',
                            margin: 0 }}>
                            Report Submitted
                        </p>
                        <p style={{ fontSize: '13px',
                            color: 'var(--text-muted)',
                            margin: '8px 0 0' }}>
                            Our team will review it shortly.
                        </p>
                    </div>
                ) : (
                    <>
                        <div style={{ display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '20px' }}>
                            <h3 style={{ margin: 0,
                                fontSize: '16px',
                                fontWeight: '700',
                                color: 'var(--text-primary)' }}>
                                🚨 Report
                            </h3>
                            <button onClick={onClose}
                                className="btn-icon"
                                style={{ fontSize: '20px' }}>
                                ×
                            </button>
                        </div>

                        <p style={{ fontSize: '12px',
                            color: 'var(--text-muted)',
                            margin: '0 0 14px' }}>
                            Select a reason for your report:
                        </p>

                        <div style={{ display: 'flex',
                            flexDirection: 'column',
                            gap: '6px', marginBottom: '14px' }}>
                            {REASONS.map(r => (
                                <div key={r}
                                    onClick={() => setReason(r)}
                                    style={{
                                        padding: '10px 14px',
                                        borderRadius:
                                            'var(--radius-md)',
                                        border: `1px solid ${
                                            reason === r
                                            ? 'var(--danger)'
                                            : 'var(--border)'}`,
                                        background: reason === r
                                            ? 'var(--danger-bg)'
                                            : 'var(--input-bg)',
                                        cursor: 'pointer',
                                        fontSize: '13px',
                                        color: reason === r
                                            ? 'var(--danger)'
                                            : 'var(--text-primary)',
                                        fontWeight: reason === r
                                            ? '600' : '400',
                                        transition: 'all 0.15s' }}>
                                    {r}
                                </div>
                            ))}
                        </div>

                        <textarea
                            value={description}
                            onChange={e =>
                                setDescription(e.target.value)}
                            placeholder={reason === 'Ban Appeal'
                                ? 'Explain your appeal — why should the ban be lifted?'
                                : 'Additional details (optional)...'}
                            className="input"
                            rows={3}
                            style={{ fontSize: '13px',
                                resize: 'none',
                                marginBottom: '14px',
                                width: '100%',
                                boxSizing: 'border-box' }} />

                        <div style={{ display: 'flex',
                            flexDirection: 'column',
                            gap: '8px' }}>
                                
                                {error && (
                                    <p style={{ fontSize: '12px', color: 'var(--danger)',
                                        margin: '0 0 10px', textAlign: 'center' }}>
                                        {error}
                                    </p>
                                )}
                            <button
                                onClick={handleSubmit}
                                disabled={!reason || submitting}
                                className="btn-danger btn-full"
                                style={{ fontSize: '14px',
                                    padding: '12px',
                                    fontWeight: '600',
                                    opacity: !reason ? 0.5 : 1 }}>
                                {submitting
                                    ? 'Submitting...'
                                    : 'Submit Report'}
                            </button>
                            <button onClick={onClose}
                                className="btn-secondary btn-full"
                                style={{ fontSize: '14px',
                                    padding: '12px' }}>
                                Cancel
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default ReportModal;