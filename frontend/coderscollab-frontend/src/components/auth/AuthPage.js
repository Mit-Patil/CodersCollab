import { API_URL } from '../../config';
import React, { useState, useEffect, useRef } from 'react';
import useIsMobile from '../../hooks/useIsMobile';
import { useAuth } from '../../context/AuthContext';
import { registerUser, loginUser } from '../../api/authApi';
import { validators } from '../../utils/validators';
import ConfirmModal from '../common/ConfirmModal';

const CODE_SYMBOLS = [
    'const', 'let', '{ }', '()=>', '</>', 'git',
    'push', 'null', 'true', 'async', 'await', '[ ]',
    'if', 'for', '&&', '===', 'fn', 'import', 'class'
];

const CodeRain = () => {
    const rainRef = useRef(null);
    useEffect(() => {
        if (!rainRef.current) return;
        for (let i = 0; i < 8; i++) {
            const col = document.createElement('div');
            col.style.cssText = `
                position: absolute;
                top: -100%;
                left: ${5 + i * 12}%;
                font-family: 'JetBrains Mono', monospace;
                font-size: 11px;
                color: #4a9eff;
                line-height: 1.8;
                opacity: ${0.2 + Math.random() * 0.3};
                animation: fall ${12 + Math.random() * 10}s linear
                    ${-Math.random() * 15}s infinite;
                white-space: nowrap;
            `;
            let txt = '';
            for (let j = 0; j < 20; j++) {
                txt += CODE_SYMBOLS[Math.floor(
                    Math.random() * CODE_SYMBOLS.length)] + '\n';
            }
            col.textContent = txt;
            rainRef.current.appendChild(col);
        }
    }, []);
    return <div ref={rainRef} style={{ position: 'absolute',
        inset: 0, overflow: 'hidden' }} />;
};

const AuthPage = ({ initialTab = 'login' }) => {
    const isMobile = useIsMobile();
    const { login } = useAuth();
    const [tab, setTab] = useState(initialTab);
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [serverError, setServerError] = useState('');
    const [banInfo, setBanInfo] = useState(null);
    const [usernameAvailable, setUsernameAvailable] = useState(null);
    const [usernameChecking, setUsernameChecking] = useState(false);

    const [showBanAppeal, setShowBanAppeal] = useState(false);
    const [appealText, setAppealText] = useState('');
    const [appealSending, setAppealSending] = useState(false);
    const [appealSent, setAppealSent] = useState(false);
    const [bannedUserId, setBannedUserId] = useState(null);
    const [appealAlreadyPending, setAppealAlreadyPending] = useState(false);

    const [loginForm, setLoginForm] = useState({
        email: '', password: '' });
    const [registerForm, setRegisterForm] = useState({
        username: '', email: '', password: '' });

        useEffect(() => {
            const username = registerForm.username;
            if (username.length < 3) { setUsernameAvailable(null); return; }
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
        }, [registerForm.username]);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const banned = params.get('banned');
        if (!banned) return;

        window.history.replaceState({}, '', window.location.pathname);

        const userId = params.get('userid');
        if (banned === 'permanent') {
            setBanInfo({ type: 'permanent', until: null,
                reason: params.get('reason') });
        } else {
            setBanInfo({ type: 'temporary',
                until: params.get('until'),
                reason: params.get('reason') });
        }
        setBannedUserId(userId ? parseInt(userId) : null);
    }, []);

    const validateLogin = () => {
        const e = {};
        const emailErr = validators.email(loginForm.email);
        const passErr = validators.password(loginForm.password);
        if (emailErr) e.email = emailErr;
        if (passErr) e.password = passErr;
        return e;
    };

    const validateRegister = () => {
        const e = {};
        const userErr = validators.username(registerForm.username);
        const emailErr = validators.email(registerForm.email);
        const passErr = validators.password(registerForm.password);
        if (userErr) e.username = userErr;
        if (emailErr) e.email = emailErr;
        if (passErr) e.password = passErr;
        return e;
    };

    const handleLogin = async () => {
        const e = validateLogin();
        if (Object.keys(e).length > 0) { setErrors(e); return; }
        setLoading(true);
        setServerError('');
        try {
            const data = await loginUser(loginForm);
            login({ id: data.id, username: data.username,
                email: data.email,role: data.role }, data.token);
            window.location.href = '/home';
        } catch (err) {
            const msg = err.response?.data?.message || '';
            if (msg.startsWith('BANNED:')) {
                const afterBanned = msg.substring(7);
                const typeEnd = afterBanned.indexOf(':');
                const banType = afterBanned.substring(0, typeEnd);
                const rest = afterBanned.substring(typeEnd + 1);

                // Extract userId (always at end: ":userid:123")
                const userIdMatch = rest.match(/:userid:(\d+)$/);
                const userId = userIdMatch ? parseInt(userIdMatch[1]) : null;
                const restWithoutId = rest.replace(/:userid:\d+$/, '');

                if (banType === 'permanent') {
                    setBanInfo({ type: 'permanent', until: null,
                        reason: restWithoutId });
                    setBannedUserId(userId);
                } else {
                    const banUntil = restWithoutId.substring(0, 19);
                    const banReason = restWithoutId.substring(20)
                        .replace(/:userid:\d+$/, '');
                    setBanInfo({ type: 'temporary',
                        until: banUntil, reason: banReason });
                    setBannedUserId(userId);
                }
            } else {
                setServerError('Invalid email or password');
            }
        }finally {
            setLoading(false);
        }
    };

    const handleRegister = async () => {
        const e = validateRegister();
        if (Object.keys(e).length > 0) { setErrors(e); return; }
        setLoading(true);
        setServerError('');
        try {
            const data = await registerUser(registerForm);
            login({ id: data.id, username: data.username,
                email: data.email }, data.token);
            window.location.href = '/home';
            } catch (e) {
                const msg = e.response?.data?.message || 'Registration failed';
                setServerError(msg);
            } finally {
            setLoading(false);
        }
    };

    const switchTab = (t) => {
        setTab(t);
        setErrors({});
        setServerError('');
    };

    return (
        <>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');

                @keyframes fall {
                    0% { transform: translateY(-100%); }
                    100% { transform: translateY(200%); }
                }
                @keyframes orbFloat {
                    0%, 100% { transform: translateY(0) scale(1); }
                    50% { transform: translateY(-20px) scale(1.05); }
                }
                @keyframes gridMove {
                    0% { transform: translateY(0); }
                    100% { transform: translateY(40px); }
                }
                @keyframes cardIn {
                    from { opacity: 0; transform: translateY(20px) scale(0.97); }
                    to { opacity: 1; transform: translateY(0) scale(1); }
                }
                @keyframes slideIn {
                    from { opacity: 0; transform: translateX(-16px); }
                    to { opacity: 1; transform: translateX(0); }
                }
                @keyframes badgeFloat {
                    0%, 100% { transform: translateY(0); }
                    50% { transform: translateY(-6px); }
                }
                @keyframes shake {
                    0%, 100% { transform: translateX(0); }
                    20%, 60% { transform: translateX(-6px); }
                    40%, 80% { transform: translateX(6px); }
                }
                .auth-input-field {
                    width: 100%;
                    padding: 10px 14px;
                    background: rgba(255,255,255,0.07);
                    border: 1px solid rgba(255,255,255,0.1);
                    border-radius: 10px;
                    font-size: 13px;
                    font-family: 'Space Grotesk', sans-serif;
                    color: #fff;
                    outline: none;
                    box-sizing: border-box;
                    transition: border-color 0.2s, background 0.2s;
                }
                .auth-input-field::placeholder {
                    color: rgba(255,255,255,0.25);
                }
                .auth-input-field:focus {
                    border-color: rgba(74,158,255,0.5);
                    background: rgba(74,158,255,0.08);
                }
                .auth-input-field.error {
                    border-color: rgba(239,68,68,0.6);
                    background: rgba(239,68,68,0.06);
                }
                .auth-btn-main {
                    width: 100%;
                    padding: 11px;
                    background: linear-gradient(135deg, #1e5ab4, #4a9eff);
                    border: none;
                    border-radius: 10px;
                    font-size: 14px;
                    font-weight: 600;
                    font-family: 'Space Grotesk', sans-serif;
                    color: #fff;
                    cursor: pointer;
                    margin-top: 6px;
                    letter-spacing: -0.2px;
                    transition: opacity 0.2s, transform 0.1s;
                    position: relative;
                    overflow: hidden;
                }
                .auth-btn-main:hover:not(:disabled) {
                    opacity: 0.9;
                    transform: translateY(-1px);
                }
                .auth-btn-main:disabled {
                    opacity: 0.6;
                    cursor: not-allowed;
                }
                .feature-item-ani:nth-child(1) {
                    animation: slideIn 0.6s 0.1s ease forwards;
                    opacity: 0;
                }
                .feature-item-ani:nth-child(2) {
                    animation: slideIn 0.6s 0.25s ease forwards;
                    opacity: 0;
                }
                .feature-item-ani:nth-child(3) {
                    animation: slideIn 0.6s 0.4s ease forwards;
                    opacity: 0;
                }
                .shake { animation: shake 0.4s ease; }


                .typing-text {
                    display: inline-block;
                    background: linear-gradient(90deg, #4a9eff, #a78bfa);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;

                    overflow: hidden;
                    white-space: nowrap;
                    border-right: 2px solid #a78bfa;

                    width: 0;
                    animation: typing 3s steps(15) infinite alternate,
                                blink 0.7s infinite;
                    }

                    @keyframes typing {
                    from { width: 0 }
                    to { width: 15ch }
                    }

                    @keyframes blink {
                    50% { border-color: transparent }
                    }
            `}</style>

            <div style={{ display: 'flex', minHeight: '100vh',
                background: '#0a0f1e', fontFamily:
                    "'Space Grotesk', sans-serif",
                position: 'relative', overflow: 'hidden' }}>

                {/* Background */}
                <div style={{ position: 'absolute', inset: 0 }}>
                    {/* Grid */}
                    <div style={{ position: 'absolute', inset: 0,
                        backgroundImage: `
                            linear-gradient(rgba(30,90,180,0.12) 1px, transparent 1px),
                            linear-gradient(90deg, rgba(30,90,180,0.12) 1px, transparent 1px)`,
                        backgroundSize: '40px 40px',
                        animation: 'gridMove 20s linear infinite' }} />

                    {/* Orbs */}
                    {[
                        { w:400, h:400, bg:'rgba(30,90,200,0.3)',
                            t:'-120px', l:'5%', d:'0s' },
                        { w:250, h:250, bg:'rgba(80,180,255,0.18)',
                            b:'40px', l:'35%', d:'-3s' },
                        { w:180, h:180, bg:'rgba(100,60,255,0.22)',
                            t:'40%', l:'2%', d:'-5s' },
                    ].map((o, i) => (
                        <div key={i} style={{
                            position: 'absolute',
                            width: o.w, height: o.h,
                            background: o.bg,
                            borderRadius: '50%',
                            filter: 'blur(70px)',
                            top: o.t, bottom: o.b,
                            left: o.l,
                            animation: `orbFloat 8s ${o.d} ease-in-out infinite`
                        }} />
                    ))}

                    <CodeRain />
                </div>

                {/* Floating Badges */}
                <div style={{ position: 'absolute', bottom: '60px',
                    left: '32px', zIndex: 5,
                    display: isMobile ? 'none' : 'flex', alignItems: 'center', gap: '6px',
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    backdropFilter: 'blur(10px)',
                    borderRadius: '20px', padding: '6px 12px',
                    fontSize: '11px', color: 'rgba(255,255,255,0.7)',
                    animation: 'badgeFloat 4s ease-in-out infinite' }}>
                    <div style={{ width: 6, height: 6,
                        borderRadius: '50%', background: '#4ade80',
                        boxShadow: '0 0 6px #4ade80' }} />
                    2.4k developers online
                </div>

                {/* Left Panel */}
                <div style={{ flex: 1, position: 'relative',
                    zIndex: 2, display: isMobile ? 'none' : 'flex',
                    flexDirection: 'column', justifyContent: 'center',
                    padding: '48px 48px 48px 60px' }}>

                    {/* Brand */}
                    <div style={{ display: 'flex', alignItems: 'center',
                        gap: '10px', marginBottom: '48px' }}>
                        <div style={{ width: 38, height: 38,
                            background: 'linear-gradient(135deg, #1e5ab4, #4a9eff)',
                            borderRadius: '10px', display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center' }}>
                            <svg width="18" height="18" viewBox="0 0 24 24"
                                fill="none" stroke="#fff" strokeWidth="2"
                                strokeLinecap="round">
                                <polyline points="16 18 22 12 16 6"/>
                                <polyline points="8 6 2 12 8 18"/>
                            </svg>
                        </div>
                        <span style={{ fontSize: '18px', fontWeight: 700,
                            color: '#fff', letterSpacing: '-0.3px' }}>
                            CodersCollab
                        </span>
                    </div>

                    {/* Headline */}
                    <div style={{ marginBottom: '40px' }}>
                        <h1 style={{ fontSize: 'clamp(28px, 3vw, 40px)',
                            fontWeight: 700, color: '#fff',
                            lineHeight: 1.15, letterSpacing: '-0.5px',
                            margin: '0 0 14px' }}>
                            Where developers
                            <br />
                            <span className="typing-text">
                            build together
                            </span>
                        </h1>
                        <p style={{ fontSize: '14px',
                            color: 'rgba(255,255,255,0.5)',
                            lineHeight: 1.7, margin: 0,
                            maxWidth: '300px' }}>
                            Share code, collaborate on projects and connect
                            with developers who think like you.
                        </p>
                    </div>

                    {/* Features */}
                    <div style={{ display: 'flex',
                        flexDirection: 'column', gap: '16px' }}>
                        {[
                            { icon: '💻', text: 'Share code with syntax highlighting' },
                            { icon: '🤝', text: 'Find collaborators for your projects' },
                            { icon: '🚀', text: 'Build your developer profile' },
                        ].map((f, i) => (
                            <div key={i} className="feature-item-ani"
                                style={{ display: 'flex',
                                    alignItems: 'center', gap: '12px' }}>
                                <div style={{ width: 30, height: 30,
                                    borderRadius: '8px',
                                    background: 'rgba(74,158,255,0.12)',
                                    border: '1px solid rgba(74,158,255,0.25)',
                                    display: 'flex', alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '14px', flexShrink: 0 }}>
                                    {f.icon}
                                </div>
                                <span style={{ fontSize: '13px',
                                    color: 'rgba(255,255,255,0.65)' }}>
                                    {f.text}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Right Panel — Glass Card */}
                <div style={{ width: isMobile ? '100%' : '600px', flexShrink: 0,
                    display: 'flex', alignItems: 'center',
                    justifyContent: 'center',
                    padding: isMobile ? '16px' : '32px 152px 32px 16px',
                    position: 'relative', zIndex: 3 }}>

                    <div style={{ width: '100%',
                        background: 'rgba(255,255,255,0.06)',
                        backdropFilter: 'blur(24px)',
                        WebkitBackdropFilter: 'blur(24px)',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '20px', padding: '32px 28px',
                        boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
                        animation: 'cardIn 0.5s cubic-bezier(0.16,1,0.3,1) forwards' }}>

                        {/* Tabs */}
                        <div style={{ display: 'flex',
                            background: 'rgba(255,255,255,0.06)',
                            borderRadius: '10px', padding: '3px',
                            marginBottom: '24px' }}>
                            {['login', 'register'].map(t => (
                                <button key={t} onClick={() => switchTab(t)}
                                    style={{ flex: 1, padding: '8px 0',
                                        fontSize: '13px', fontWeight: 500,
                                        fontFamily: "'Space Grotesk', sans-serif",
                                        border: tab === t
                                            ? '1px solid rgba(74,158,255,0.3)'
                                            : 'none',
                                        borderRadius: '8px', cursor: 'pointer',
                                        transition: 'all 0.2s',
                                        background: tab === t
                                            ? 'rgba(74,158,255,0.18)' : 'transparent',
                                        color: tab === t
                                            ? '#4a9eff'
                                            : 'rgba(255,255,255,0.45)' }}>
                                    {t === 'login' ? 'Sign In' : 'Register'}
                                </button>
                            ))}
                        </div>

                        {/* OAuth Buttons */}
                        <div style={{ marginBottom: '1.5rem' }}>
                            <a href={`${API_URL}/oauth2/authorization/github`}
                                style={{
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    gap: '10px', width: '100%', padding: '11px',
                                    border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
                                    background: 'var(--card-bg-solid)', color: 'var(--text-primary)',
                                    textDecoration: 'none', fontSize: '14px', fontWeight: '600',
                                    marginBottom: '10px', transition: 'background 0.15s',
                                }}
                                onMouseOver={e => e.currentTarget.style.background = 'var(--hover-bg)'}
                                onMouseOut={e => e.currentTarget.style.background = 'var(--card-bg-solid)'}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
                                </svg>
                                Continue with GitHub
                            </a>

                            <a href={`${API_URL}/oauth2/authorization/google`}
                                style={{
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    gap: '10px', width: '100%', padding: '11px',
                                    border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
                                    background: 'var(--card-bg-solid)', color: 'var(--text-primary)',
                                    textDecoration: 'none', fontSize: '14px', fontWeight: '600',
                                    transition: 'background 0.15s',
                                }}
                                onMouseOver={e => e.currentTarget.style.background = 'var(--hover-bg)'}
                                onMouseOut={e => e.currentTarget.style.background = 'var(--card-bg-solid)'}>
                                <svg width="20" height="20" viewBox="0 0 24 24">
                                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                                </svg>
                                Continue with Google
                            </a>
                        </div>

                        {/* Divider */}
                        <div style={{ display: 'flex', alignItems: 'center',
                            gap: '12px', marginBottom: '1.5rem' }}>
                            <div style={{ flex: 1, height: '1px',
                                background: 'var(--border)' }}/>
                            <span style={{ fontSize: '12px', color: 'var(--text-faint)' }}>
                                or continue with email
                            </span>
                            <div style={{ flex: 1, height: '1px',
                                background: 'var(--border)' }}/>
                        </div>

                        {/* Login Form */}
                        {tab === 'login' && (
                            <div>
                                <p style={{ fontSize: '20px',
                                    fontWeight: 700, color: '#fff',
                                    margin: '0 0 4px',
                                    letterSpacing: '-0.3px' }}>
                                    Welcome back
                                </p>
                                <p style={{ fontSize: '12px',
                                    color: 'rgba(255,255,255,0.4)',
                                    margin: '0 0 20px' }}>
                                    Sign in to your account
                                </p>

                                {['email', 'password'].map(field => (
                                    <div key={field}
                                        style={{ marginBottom: '14px' }}>
                                        <label style={{ display: 'block',
                                            fontSize: '11px', fontWeight: 500,
                                            color: 'rgba(255,255,255,0.45)',
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.8px',
                                            marginBottom: '6px' }}>
                                            {field}
                                        </label>
                                        <input
                                            className={`auth-input-field ${errors[field] ? 'error' : ''}`}
                                            type={field}
                                            placeholder={field === 'email'
                                                ? 'you@example.com'
                                                : '••••••••'}
                                            value={loginForm[field]}
                                            onChange={e => {
                                                setLoginForm(prev => ({
                                                    ...prev,
                                                    [field]: e.target.value
                                                }));
                                                if (errors[field]) {
                                                    setErrors(prev => {
                                                        const n = {...prev};
                                                        delete n[field];
                                                        return n;
                                                    });
                                                }
                                            }}
                                            onKeyDown={e =>
                                                e.key === 'Enter' && handleLogin()}
                                        />
                                        {errors[field] && (
                                            <p style={{ fontSize: '11px',
                                                color: '#f87171',
                                                margin: '4px 0 0' }}>
                                                {errors[field]}
                                            </p>
                                        )}
                                    </div>
                                    
                                ))}

                                {serverError && (
                                    <p style={{ fontSize: '12px',
                                        color: '#f87171',
                                        background: 'rgba(239,68,68,0.1)',
                                        border: '1px solid rgba(239,68,68,0.2)',
                                        borderRadius: '8px',
                                        padding: '8px 12px',
                                        margin: '0 0 12px' }}>
                                        {serverError}
                                    </p>
                                )}

                                <div style={{ textAlign: 'left', marginTop: '-8px', marginBottom: '12px' }}>
                                    <span
                                      onClick={() => window.location.href = '/forgot-password'}
                                        style={{ fontSize: '12px', color: '#4a9eff',
                                                cursor: 'pointer', fontWeight: '500' }}>
                                        Forgot password?
                                    </span>
                                </div>
                                <button className="auth-btn-main"
                                    onClick={handleLogin}
                                    disabled={loading}>
                                    {loading ? 'Signing in...' : 'Sign In →'}
                                </button>

                                <p style={{ textAlign: 'center',
                                    fontSize: '12px',
                                    color: 'rgba(255,255,255,0.4)',
                                    margin: '14px 0 0' }}>
                                    Don't have an account?{' '}
                                    <span onClick={() => switchTab('register')}
                                        style={{ color: '#4a9eff',
                                            cursor: 'pointer',
                                            fontWeight: 500 }}>
                                        Register
                                    </span>
                                </p>
                            </div>
                        )}

                        {/* Register Form */}
                        {tab === 'register' && (
                            <div>
                                <p style={{ fontSize: '20px',
                                    fontWeight: 700, color: '#fff',
                                    margin: '0 0 4px',
                                    letterSpacing: '-0.3px' }}>
                                    Join the community
                                </p>
                                <p style={{ fontSize: '12px',
                                    color: 'rgba(255,255,255,0.4)',
                                    margin: '0 0 20px' }}>
                                    Create your developer account
                                </p>

                                {[
                                    { key: 'username', label: 'Username',
                                        type: 'text',
                                        ph: 'cool_dev_42' },                                   
                                    { key: 'email', label: 'Email',
                                        type: 'email',
                                        ph: 'you@example.com' },
                                    { key: 'password', label: 'Password',
                                        type: 'password',
                                        ph: 'min 6 characters' },
                                ].map(f => (
                                    <div key={f.key}
                                        style={{ marginBottom: '12px' }}>
                                        <label style={{ display: 'block',
                                            fontSize: '11px', fontWeight: 500,
                                            color: 'rgba(255,255,255,0.45)',
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.8px',
                                            marginBottom: '6px' }}>
                                            {f.label}
                                        </label>
                                        <input
                                            className={`auth-input-field ${errors[f.key] ? 'error' : ''}`}
                                            type={f.type}
                                            placeholder={f.ph}
                                            value={registerForm[f.key]}
                                            onChange={e => {
                                                setRegisterForm(prev => ({
                                                    ...prev,
                                                    [f.key]: e.target.value
                                                }));
                                                if (errors[f.key]) {
                                                    setErrors(prev => {
                                                        const n = {...prev};
                                                        delete n[f.key];
                                                        return n;
                                                    });
                                                }
                                            }}
                                            onKeyDown={e =>
                                                e.key === 'Enter'
                                                && handleRegister()}
                                        />
                                            {f.key === 'username' && registerForm.username.length >= 3 && (
                                                <p style={{ fontSize: '11px', margin: '4px 0 0',
                                                    color: usernameChecking ? 'rgba(255,255,255,0.4)'
                                                        : usernameAvailable ? '#4ade80' : '#f87171' }}>
                                                    {usernameChecking ? 'Checking...'
                                                        : usernameAvailable ? '✓ Available'
                                                        : '✗ Already taken'}
                                                </p>
                                            )}
                                        {errors[f.key] && (
                                            <p style={{ fontSize: '11px',
                                                color: '#f87171',
                                                margin: '4px 0 0' }}>
                                                {errors[f.key]}
                                            </p>
                                        )}
                                    </div>
                                ))}

                                {serverError && (
                                    <p style={{ fontSize: '12px',
                                        color: '#f87171',
                                        background: 'rgba(239,68,68,0.1)',
                                        border: '1px solid rgba(239,68,68,0.2)',
                                        borderRadius: '8px',
                                        padding: '8px 12px',
                                        margin: '0 0 12px' }}>
                                        {serverError}
                                    </p>
                                )}

                                <button className="auth-btn-main"
                                    onClick={handleRegister}
                                    disabled={loading}>
                                    {loading
                                        ? 'Creating account...'
                                        : 'Create Account →'}
                                </button>

                                <p style={{ textAlign: 'center',
                                    fontSize: '12px',
                                    color: 'rgba(255,255,255,0.4)',
                                    margin: '14px 0 0' }}>
                                    Already have an account?{' '}
                                    <span onClick={() => switchTab('login')}
                                        style={{ color: '#4a9eff',
                                            cursor: 'pointer',
                                            fontWeight: 500 }}>
                                        Sign In
                                    </span>
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {banInfo && (
                <ConfirmModal
                    show={true}
                    icon="🚫"
                    iconBg="var(--danger-bg)"
                    title="Account Suspended"
                    confirmLabel="OK"
                    confirmClass="btn-secondary"
                    onConfirm={() => setBanInfo(null)}
                    onCancel={() => setBanInfo(null)}>
                    <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                        {banInfo.type === 'permanent' ? (
                            <p style={{ color: 'var(--danger)',
                                fontSize: '14px', margin: 0 }}>
                                Your account has been permanently suspended.
                            </p>
                        ) : (
                            <p style={{ color: 'var(--danger)',
                                fontSize: '14px', margin: 0 }}>
                                Your account is suspended until{' '}
                                <strong>
                                    {new Date(banInfo.until.replace('T', ' '))
                                        .toLocaleString('en-US', {
                                            year: 'numeric', month: 'long',
                                            day: 'numeric', hour: '2-digit',
                                            minute: '2-digit'
                                        })}
                                </strong>
                            </p>
                        )}
                        {banInfo.reason && (
                            <p style={{ color: 'var(--text-muted)',
                                fontSize: '12px', marginTop: '8px' }}>
                                Reason: {banInfo.reason}
                            </p>
                        )}
                        <div style={{ marginTop: '14px', paddingTop: '14px',
                            borderTop: '1px solid rgba(255,255,255,0.1)',
                            textAlign: 'center' }}>
                            <p style={{ color: 'rgba(255,255,255,0.4)',
                                fontSize: '11px', margin: '0 0 10px' }}>
                                Think this is a mistake?
                            </p>
                            <button
                                onClick={() => {
                                    setBanInfo(null);
                                    setShowBanAppeal(true);
                                }}
                                style={{
                                    width: '100%', padding: '9px',
                                    background: 'rgba(74,158,255,0.1)',
                                    border: '1px solid rgba(74,158,255,0.3)',
                                    borderRadius: '8px', color: '#4a9eff',
                                    fontSize: '12px', fontWeight: '600',
                                    cursor: 'pointer' }}>
                                📝 Submit an Appeal
                            </button>
                        </div>
                    </div>
                </ConfirmModal>
            )}
            
        {showBanAppeal && (
            <div className="modal-overlay"
                onClick={() => !appealSending && setShowBanAppeal(false)}>
                <div className="modal-box"
                    style={{ maxWidth: '380px' }}
                    onClick={e => e.stopPropagation()}>

                    {appealSent ? (
                        <div style={{ textAlign: 'center', padding: '1rem' }}>
                            <div style={{ fontSize: '48px',
                                marginBottom: '12px' }}>
                                {appealAlreadyPending ? '⏳' : '✅'}
                            </div>
                            <p style={{ fontSize: '16px', fontWeight: '700',
                                color: 'var(--text-primary)', margin: '0 0 8px' }}>
                                {appealAlreadyPending ? 'Appeal Already Pending' : 'Appeal Submitted'}
                            </p>
                            <p style={{ fontSize: '13px',
                                color: 'var(--text-muted)', margin: '0 0 20px' }}>
                                {appealAlreadyPending
                                    ? 'You already have an appeal under review. We\'ll notify you once it\'s been processed.'
                                    : 'Our team will review your appeal shortly.'}
                            </p>
                            <button
                                onClick={() => {
                                    setShowBanAppeal(false);
                                    setAppealSent(false);
                                    setAppealText('');
                                    setAppealAlreadyPending(false);
                                }}
                                className="btn-primary btn-full"
                                style={{ fontSize: '14px', padding: '12px' }}>
                                OK
                            </button>
                        </div>
                    ) : (
                        <>
                            <div style={{ display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center', marginBottom: '16px' }}>
                                <h3 style={{ margin: 0, fontSize: '16px',
                                    fontWeight: '700',
                                    color: 'var(--text-primary)' }}>
                                    📝 Appeal Your Ban
                                </h3>
                                <button onClick={() => setShowBanAppeal(false)}
                                    className="btn-icon"
                                    style={{ fontSize: '20px' }}>×</button>
                            </div>

                            <p style={{ fontSize: '13px',
                                color: 'var(--text-muted)',
                                margin: '0 0 16px', lineHeight: '1.5' }}>
                                Explain why you believe your account was
                                banned by mistake. Be specific and honest.
                            </p>

                            <textarea
                                value={appealText}
                                onChange={e => setAppealText(e.target.value)}
                                placeholder="e.g. I was banned but I didn't violate any rules. My account may have been compromised..."
                                rows={5}
                                className="input"
                                style={{ fontSize: '13px', resize: 'none',
                                    marginBottom: '16px', width: '100%',
                                    boxSizing: 'border-box' }} />

                            <div style={{ display: 'flex',
                                flexDirection: 'column', gap: '8px' }}>
                                <button
                                    onClick={async () => {
                                        if (!appealText.trim()) return;
                                        setAppealSending(true);
                                        try {
                                        const res = await fetch(
                                            `${API_URL}/api/reports/appeal`,
                                            {
                                                method: 'POST',
                                                headers: {
                                                    'Content-Type': 'application/json'
                                                },
                                                body: JSON.stringify({
                                                    email: loginForm.email || null,
                                                    userId: bannedUserId,
                                                    description: appealText
                                                })
                                            });
                                        const data = await res.json();
                                        if (data.alreadyPending) {
                                            setAppealAlreadyPending(true);
                                        }
                                        setAppealSent(true);
                                        } catch (e) {
                                            setAppealSent(true);
                                        }finally {
                                            setAppealSending(false);
                                        }
                                    }}
                                    disabled={!appealText.trim() || appealSending}
                                    className="btn-primary btn-full"
                                    style={{ fontSize: '14px', padding: '12px',
                                        fontWeight: '600',
                                        opacity: !appealText.trim() ? 0.5 : 1 }}>
                                    {appealSending ? 'Submitting...' : 'Submit Appeal'}
                                </button>
                                <button
                                    onClick={() => setShowBanAppeal(false)}
                                    className="btn-secondary btn-full"
                                    style={{ fontSize: '14px', padding: '12px' }}>
                                    Cancel
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        )}

        </>
    );
};

export default AuthPage;