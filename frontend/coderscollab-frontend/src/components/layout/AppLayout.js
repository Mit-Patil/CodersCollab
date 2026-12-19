// FILE: src/components/layout/AppLayout.jsx
import React from 'react';
import Sidebar from '../common/Sidebar';
import useIsMobile from '../../hooks/useIsMobile';

const AppLayout = ({ children, active = '' }) => {
    const isMobile = useIsMobile();
    const isChat = window.location.pathname.startsWith('/messages');
    return (
        <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg)' }}>
            <Sidebar active={active}/>
            <div style={{
                flex: 1, minWidth: 0,
                paddingBottom: isMobile && !isChat ? 'calc(68px + env(safe-area-inset-bottom))' : 0,
            }}>
                {children}
            </div>
        </div>
    );
};

export default AppLayout;
