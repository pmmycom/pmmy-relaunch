import Link from 'next/link';

export default function NotFound() {
  return (
    <div style={{
      minHeight: '100vh',
      background: '#050F1E',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'system-ui, sans-serif',
      padding: 24,
    }}>
      <div style={{ textAlign: 'center', maxWidth: 420 }}>
        <div style={{ fontSize: '4rem', fontWeight: 800, color: '#0D9488', marginBottom: 8 }}>404</div>
        <h2 style={{ color: '#fff', fontSize: '1.4rem', fontWeight: 700, marginBottom: 8 }}>
          Page not found
        </h2>
        <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.9rem', marginBottom: 28, lineHeight: 1.6 }}>
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <Link
          href="/"
          style={{
            background: '#0D9488', color: '#fff', textDecoration: 'none',
            borderRadius: 8, padding: '10px 24px', fontSize: '0.9rem',
            fontWeight: 700, display: 'inline-block',
          }}
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
