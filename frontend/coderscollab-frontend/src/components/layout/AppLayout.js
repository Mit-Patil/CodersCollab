// FILE: src/components/layout/AppLayout.jsx
import React from 'react';
import Sidebar from '../common/Sidebar';

const AppLayout = ({ children, active = '' }) => (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg)' }}>
        <Sidebar active={active}/>
        <div style={{ flex: 1, minWidth: 0 }}>
            {children}
        </div>
    </div>
);

export default AppLayout;