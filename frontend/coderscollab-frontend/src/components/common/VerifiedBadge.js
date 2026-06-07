const VerifiedBadge = ({ size = 16 }) => (
    <span
        className="material-symbols-outlined"
        title="Verified"
        style={{
            fontSize: `${size}px`,
            color: '#1d9bf0',
            verticalAlign: 'middle',
            lineHeight: 1,
            display: 'inline-flex',
            alignItems: 'center',
        }}>
        verified
    </span>
);

export default VerifiedBadge;