import { API_URL } from '../../config';
import React, { useState } from 'react';

const BASE = `${API_URL}`;

const ForgotPassword = () => {
    // Step 1: enter email
    // Step 2: enter code + new password
    const [step, setStep]       = useState(1);
    const [email, setEmail]     = useState('');
    const [code, setCode]       = useState('');
    const [password, setPassword]   = useState('');
    const [confirm, setConfirm]     = useState('');
    const [loading, setLoading]     = useState(false);
    const [error, setError]         = useState('');
    const [success, setSuccess]     = useState('');

    const handleSendCode = async () => {
        if (!email.trim()) { setError('Enter your email'); return; }
        setLoading(true); setError('');
        try {
            const r = await fetch(`${BASE}/api/auth/forgot-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email })
            });
            const data = await r.json();
            if (!r.ok) { setError(data.message); return; }
            setStep(2);
        } catch { setError('Something went wrong. Try again.'); }
        finally { setLoading(false); }
    };

    const handleReset = async () => {
        if (!code.trim())     { setError('Enter the code from your email'); return; }
        if (!password)        { setError('Enter a new password'); return; }
        if (password !== confirm) { setError('Passwords do not match'); return; }
        if (password.length < 6)  { setError('Password must be at least 6 characters'); return; }

        setLoading(true); setError('');
        try {
            const r = await fetch(`${BASE}/api/auth/reset-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email,
                    code: code.trim(),
                    newPassword: password
                })
            });
            const data = await r.json();
            if (!r.ok) { setError(data.message); return; }
            setSuccess('Password reset successfully! Redirecting...');
            setTimeout(() => window.location.href = '/login', 2000);
        } catch { setError('Something went wrong. Try again.'); }
        finally { setLoading(false); }
    };

    return (
        <div style={{ minHeight: '100vh', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            background: 'var(--bg)', padding: '1rem' }}>
            <div className="card-solid" style={{
                width: '100%', maxWidth: '420px',
                padding: '2.5rem', textAlign: 'center' }}>

                <div style={{ fontSize: '48px', marginBottom: '12px' }}>
                    {step === 1 ? '🔑' : '📩'}
                </div>

                <h2 style={{ margin: '0 0 8px', fontSize: '22px',
                    fontWeight: '700', color: 'var(--text-primary)' }}>
                    {step === 1 ? 'Forgot Password' : 'Enter Reset Code'}
                </h2>

                <p style={{ margin: '0 0 24px', fontSize: '13px',
                    color: 'var(--text-muted)', lineHeight: '1.6' }}>
                    {step === 1
                        ? "Enter your email and we'll send you a 6-digit code."
                        : `We sent a code to ${email}. Enter it below along with your new password.`
                    }
                </p>

                {/* Error / Success */}
                {error && (
                    <p style={{ color: 'var(--danger)', fontSize: '13px',
                        background: 'var(--danger-bg)', padding: '10px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--danger)',
                        marginBottom: '16px' }}>
                        {error}
                    </p>
                )}
                {success && (
                    <p style={{ color: 'var(--success)', fontSize: '13px',
                        background: 'var(--success-bg)', padding: '10px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--success)',
                        marginBottom: '16px' }}>
                        ✓ {success}
                    </p>
                )}

                {/* Step 1 — Email */}
                {step === 1 && (
                    <>
                        <input
                            value={email}
                            onChange={e => { setError(''); setEmail(e.target.value); }}
                            onKeyDown={e => e.key === 'Enter' && handleSendCode()}
                            type="email"
                            placeholder="your@email.com"
                            className="input"
                            style={{ marginBottom: '16px' }}
                        />
                        <button onClick={handleSendCode} disabled={loading}
                            className="btn-primary btn-full"
                            style={{ fontSize: '14px', padding: '11px' }}>
                            {loading ? 'Sending...' : 'Send Code →'}
                        </button>
                    </>
                )}

                {/* Step 2 — Code + New Password */}
                {step === 2 && (
                    <>
                        {/* 6-digit code input */}
                        <div style={{ marginBottom: '16px', textAlign: 'left' }}>
                            <label style={{ fontSize: '12px', fontWeight: '600',
                                color: 'var(--text-secondary)', display: 'block',
                                marginBottom: '6px' }}>
                                6-Digit Code
                            </label>
                            <input
                                value={code}
                                onChange={e => {
                                    setError('');
                                    setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                                }}
                                placeholder="Enter the code from your email"
                                className="input"
                                maxLength={6}
                                style={{
                                    letterSpacing: '4px',
                                    fontSize: '20px',
                                    fontWeight: '700',
                                    textAlign: 'center'
                                }}
                            />
                        </div>

                        {/* New password */}
                        {[
                            ['New Password', password, setPassword],
                            ['Confirm Password', confirm, setConfirm],
                        ].map(([label, val, setter]) => (
                            <div key={label} style={{ marginBottom: '14px',
                                textAlign: 'left' }}>
                                <label style={{ fontSize: '12px',
                                    fontWeight: '600',
                                    color: 'var(--text-secondary)',
                                    display: 'block', marginBottom: '6px' }}>
                                    {label}
                                </label>
                                <input type="password" value={val}
                                    onChange={e => {
                                        setError('');
                                        setter(e.target.value);
                                    }}
                                    placeholder="••••••••"
                                    className="input" />
                            </div>
                        ))}

                        <button onClick={handleReset} disabled={loading || code.length < 6}
                            className="btn-primary btn-full"
                            style={{ fontSize: '14px', padding: '11px',
                                marginBottom: '12px' }}>
                            {loading ? 'Resetting...' : 'Reset Password →'}
                        </button>

                        {/* Resend option */}
                        <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            Didn't get it?{' '}
                            <span onClick={() => {
                                setStep(1); setCode('');
                                setPassword(''); setConfirm('');
                                setError('');
                            }} style={{ color: 'var(--primary)',
                                cursor: 'pointer', fontWeight: '500' }}>
                                Try again
                            </span>
                        </p>
                    </>
                )}

                <p style={{ marginTop: '20px', fontSize: '13px',
                    color: 'var(--text-muted)' }}>
                    Remember it?{' '}
                    <span onClick={() => window.location.href = '/login'}
                        style={{ color: 'var(--primary)', cursor: 'pointer' }}>
                        Back to login
                    </span>
                </p>
            </div>
        </div>
    );
};

export default ForgotPassword;