'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { APP_ROUTES } from '@/lib/constants';

export function Navigation() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 40);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 w-full z-100 px-[5%] flex items-center justify-between h-[68px] transition-all duration-300 ${
        isScrolled
          ? 'bg-navy/98 backdrop-blur-2xl border-b border-teal/20'
          : 'bg-navy/92 backdrop-blur-2xl border-b border-teal/20'
      }`}
      style={{
        background: isScrolled
          ? 'rgba(5, 15, 30, 0.98)'
          : 'rgba(5, 15, 30, 0.92)',
        backdropFilter: 'blur(24px) saturate(180%)',
      }}
    >
      <div className="flex items-center gap-10">
        <Link href={APP_ROUTES.HOME} className="flex items-center gap-0.5">
          <span className="text-2xl font-display font-bold text-white tracking-tighter">
            PMMY
          </span>
          <span className="text-2xl font-display font-bold text-teal-2">.</span>
          <span className="text-2xl font-display font-bold text-teal-3 text-[95%]">com</span>
        </Link>

        {/* Tagline - hidden on mobile */}
        <span
          className="hidden lg:block text-[0.65rem] text-white/30 font-mono tracking-wider border-l border-white/10 pl-4"
        >
          Post Marketing Materials Your Way
        </span>
      </div>

      {/* Desktop Navigation Links */}
      <div className="hidden md:flex items-center gap-6">
        <nav className="flex items-center gap-6">
          <a
            href="#deals"
            className="text-white/55 hover:text-white text-sm font-medium transition-colors duration-200"
          >
            Browse Deals
          </a>
          <a
            href="#how"
            className="text-white/55 hover:text-white text-sm font-medium transition-colors duration-200"
          >
            How It Works
          </a>
          <a
            href="#vendors"
            className="text-white/55 hover:text-white text-sm font-medium transition-colors duration-200"
          >
            For Businesses
          </a>
        </nav>

        <Link
          href={APP_ROUTES.SIGNUP}
          className="bg-teal text-white px-5 py-2 rounded-lg font-bold text-sm transition-all duration-200 hover:bg-teal-2 shadow-teal-glow hover:shadow-teal-glow-lg"
        >
          Get Started Free
        </Link>
      </div>

      {/* Mobile Menu Button */}
      <button
        className="md:hidden text-white"
        onClick={() => setIsMenuOpen(!isMenuOpen)}
        aria-label="Toggle menu"
      >
        <svg
          className="w-6 h-6"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 6h16M4 12h16M4 18h16"
          />
        </svg>
      </button>

      {/* Mobile Menu */}
      {isMenuOpen && (
        <div className="absolute top-[68px] left-0 right-0 bg-navy/95 border-b border-teal/20 md:hidden">
          <div className="px-5 py-4 space-y-4">
            <a href="#deals" className="block text-white hover:text-teal-2">
              Browse Deals
            </a>
            <a href="#how" className="block text-white hover:text-teal-2">
              How It Works
            </a>
            <a href="#vendors" className="block text-white hover:text-teal-2">
              For Businesses
            </a>
            <Link href={APP_ROUTES.SIGNUP} className="block bg-teal text-white px-4 py-2 rounded text-center font-bold">
              Get Started Free
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
}
