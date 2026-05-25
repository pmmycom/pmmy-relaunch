'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { APP_ROUTES } from '@/lib/constants';

export function Navigation() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 40);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <nav id="navbar" className={`navbar${isScrolled ? ' scrolled' : ''}`}>
      <div className="nav-left">
        <Link href={APP_ROUTES.HOME} className="nav-logo">
          <Image src="/pmmy-logo.png" alt="PMMY Deals" width={160} height={52} priority style={{ objectFit: 'contain' }} />
        </Link>
        <span className="nav-tagline">Post Marketing Materials Your Way</span>
      </div>

      <div className="nav-links-desktop">
        <a href="/#deals"   className="nav-link">Browse Deals</a>
        <a href="/#how"     className="nav-link">How It Works</a>
        <a href="/#vendors" className="nav-link">For Businesses</a>
        <Link href={APP_ROUTES.SIGNUP} className="nav-cta">Get Started Free</Link>
      </div>

      <button
        className="mobile-menu-btn"
        onClick={() => setIsMenuOpen(!isMenuOpen)}
        aria-label="Toggle menu"
      >
        <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {isMenuOpen && (
        <div className="nav-mobile-menu">
          <a href="/#deals"   className="nav-link" onClick={() => setIsMenuOpen(false)}>Browse Deals</a>
          <a href="/#how"     className="nav-link" onClick={() => setIsMenuOpen(false)}>How It Works</a>
          <a href="/#vendors" className="nav-link" onClick={() => setIsMenuOpen(false)}>For Businesses</a>
          <Link href={APP_ROUTES.SIGNUP} className="btn-primary btn-primary--center">Get Started Free</Link>
        </div>
      )}
    </nav>
  );
}
