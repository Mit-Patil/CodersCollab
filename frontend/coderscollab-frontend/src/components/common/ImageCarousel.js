import { API_URL, asset } from '../../config';
// REPLACE the entire ImageCarousel.jsx:

import React, { useState, useRef } from 'react';

const ImageCarousel = ({ imageUrls, height = '400px' }) => {
    const [current, setCurrent] = useState(0);
    const [dragOffset, setDragOffset] = useState(0);
    const startX = useRef(null);
    const isDragging = useRef(false);
    const containerRef = useRef(null);

    if (!imageUrls || imageUrls.length === 0) return null;

    const BASE = `${API_URL}`;

    const goTo = (idx) => {
        if (idx < 0 || idx >= imageUrls.length) return;
        setCurrent(idx);
    };

    const handlePointerDown = (e) => {
        isDragging.current = true;
        startX.current = e.touches ? e.touches[0].clientX : e.clientX;
        setDragOffset(0);
    };

    const handlePointerMove = (e) => {
        if (!isDragging.current || startX.current === null) return;
        const x = e.touches ? e.touches[0].clientX : e.clientX;
        setDragOffset(x - startX.current);
    };

    const handlePointerUp = () => {
        if (!isDragging.current) return;
        isDragging.current = false;
        const threshold = 60;
        if (dragOffset > threshold && current > 0) {
            goTo(current - 1);
        } else if (dragOffset < -threshold && current < imageUrls.length - 1) {
            goTo(current + 1);
        }
        setDragOffset(0);
        startX.current = null;
    };

    if (imageUrls.length === 1) {
        return (
            <div style={{ width: '100%', overflow: 'hidden', background: '#000',
                display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <img src={`${asset(imageUrls[0])}`} alt="post"
                    style={{ maxWidth: '100%', maxHeight: height, width: 'auto',
                        height: 'auto', display: 'block', objectFit: 'contain' }} />
            </div>
        );
    }

    return (
        <div ref={containerRef}
            style={{ position: 'relative', width: '100%',
                height, overflow: 'hidden',
                background: '#000', touchAction: 'pan-y',
                cursor: isDragging.current ? 'grabbing' : 'grab' }}
            onMouseDown={handlePointerDown}
            onMouseMove={handlePointerMove}
            onMouseUp={handlePointerUp}
            onMouseLeave={handlePointerUp}
            onTouchStart={handlePointerDown}
            onTouchMove={handlePointerMove}
            onTouchEnd={handlePointerUp}>

            {/* Sliding track */}
            <div style={{
                display: 'flex',
                width: '100%', height: '100%',
                transform: `translateX(calc(-${current * 100}% + ${dragOffset}px))`,
                transition: isDragging.current
                    ? 'none' : 'transform 0.3s ease' }}>
                {imageUrls.map((url, i) => (
                    <div key={i} style={{
                        flex: '0 0 100%',
                        width: '100%', height: '100%',
                        display: 'flex', alignItems: 'center',
                        justifyContent: 'center' }}>
                        <img src={`${asset(url)}`}
                            alt={`slide-${i}`}
                            draggable={false}
                            style={{ width: '100%', height: '100%',
                                objectFit: 'contain', display: 'block',
                                userSelect: 'none' }} />
                    </div>
                ))}
            </div>

            {/* Left Arrow */}
            {current > 0 && (
                <button onClick={e => {
                    e.stopPropagation();
                    goTo(current - 1);
                }}
                    style={{ position: 'absolute', left: '10px',
                        top: '50%', transform: 'translateY(-50%)',
                        background: 'rgba(0,0,0,0.5)', border: 'none',
                        color: '#fff', width: '32px', height: '32px',
                        borderRadius: '50%', fontSize: '16px',
                        cursor: 'pointer', display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center', zIndex: 2 }}>
                    ‹
                </button>
            )}

            {/* Right Arrow */}
            {current < imageUrls.length - 1 && (
                <button onClick={e => {
                    e.stopPropagation();
                    goTo(current + 1);
                }}
                    style={{ position: 'absolute', right: '10px',
                        top: '50%', transform: 'translateY(-50%)',
                        background: 'rgba(0,0,0,0.5)', border: 'none',
                        color: '#fff', width: '32px', height: '32px',
                        borderRadius: '50%', fontSize: '16px',
                        cursor: 'pointer', display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center', zIndex: 2 }}>
                    ›
                </button>
            )}

            {/* Dot Indicators */}
            <div style={{ position: 'absolute', bottom: '10px',
                left: '50%', transform: 'translateX(-50%)',
                display: 'flex', gap: '6px', zIndex: 2 }}>
                {imageUrls.map((_, i) => (
                    <div key={i}
                        onClick={e => {
                            e.stopPropagation();
                            goTo(i);
                        }}
                        style={{ width: i === current ? '18px' : '6px',
                            height: '6px', borderRadius: '3px',
                            background: i === current
                                ? '#fff' : 'rgba(255,255,255,0.5)',
                            cursor: 'pointer',
                            transition: 'all 0.3s' }} />
                ))}
            </div>

            {/* Counter */}
            <div style={{ position: 'absolute', top: '10px',
                right: '10px', background: 'rgba(0,0,0,0.5)',
                color: '#fff', padding: '3px 8px',
                borderRadius: '20px', fontSize: '12px', zIndex: 2 }}>
                {current + 1}/{imageUrls.length}
            </div>
        </div>
    );
};

export default ImageCarousel;