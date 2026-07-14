'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { APP_ROUTES } from '@/lib/constants';

const PERKS = [
  'Post your first deal in under 5 minutes',
  'Free AI coupon generator included',
  '4 months Premium free for early sign-ups',
  'Etsy & Shopify integration built in',
  'Real-time redemption analytics',
];

interface SubCategory { id: string; name: string; slug: string; }
interface Category    { id: string; name: string; slug: string; subcategories: SubCategory[]; }

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    email: '', password: '', businessName: '',
    category: '', subcategory: '',
    location_lat: '', location_lng: '', zip_code: '',
  });
  const [error, setError]       = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [categories, setCategories]   = useState<Category[]>([]);
  const [catLoading, setCatLoading]   = useState(true);

  useEffect(() => {
    fetch('/api/categories')
      .then(r => r.json())
      .then(json => {
        const cats: Category[] = json.categories ?? [];
        setCategories(cats);
        if (cats.length > 0) setForm(p => ({ ...p, category: cats[0].slug }));
      })
      .catch(() => {})
      .finally(() => setCatLoading(false));
  }, []);

  const selectedCategory = categories.find(c => c.slug === form.category);
  const subcategories    = selectedCategory?.subcategories ?? [];

  const set = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setForm(p => ({ ...p, category: e.target.value, subcategory: '' }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const lat = form.location_lat !== '' ? parseFloat(form.location_lat) : null;
    const lng = form.location_lng !== '' ? parseFloat(form.location_lng) : null;

    if ((lat !== null && isNaN(lat)) || (lng !== null && isNaN(lng))) {
      setError('Please enter valid coordinates or leave both blank.');
      setIsLoading(false);
      return;
    }
    if (lat !== null && (lat < -90 || lat > 90)) {
      setError('Latitude must be between −90 and 90.');
      setIsLoading(false);
      return;
    }
    if (lng !== null && (lng < -180 || lng > 180)) {
      setError('Longitude must be between −180 and 180.');
      setIsLoading(false);
      return;
    }

    // Store the most specific value: subcategory slug if selected, otherwise category slug
    const categoryValue = form.subcategory || form.category;

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          category: categoryValue,
          location_lat: lat,
          location_lng: lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Signup failed'); return; }
      router.push(`${APP_ROUTES.VERIFY_EMAIL}?email=${encodeURIComponent(form.email)}`);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-layout">

        {/* Left — brand */}
        <div className="auth-brand">
          <Link href={APP_ROUTES.HOME} className="auth-brand-logo">
            <Image src="/pmmy-logo.png" alt="PMMY.com" width={200} height={60} priority />
          </Link>
          <h1 className="auth-brand-h">Reach local customers.<br />Start for free.</h1>
          <p className="auth-brand-sub">
            PMMY is the free deals platform built for small businesses, Etsy sellers,
            and local shops in Columbia, MD.
          </p>
          <div className="auth-perks">
            {PERKS.map((p) => (
              <div key={p} className="auth-perk">
                <div className="auth-perk-icon">✓</div>
                {p}
              </div>
            ))}
          </div>
        </div>

        {/* Right — form */}
        <div className="auth-card">
          <div className="auth-card-title">Create your account</div>
          <div className="auth-card-sub">Free forever · No credit card required</div>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="auth-field">
              <label className="auth-label">Business Name</label>
              <input
                className="auth-input" type="text" name="businessName"
                value={form.businessName} onChange={set}
                placeholder="e.g., Mario's Pizzeria" required
              />
            </div>

            <div className="auth-field">
              <label className="auth-label">Category</label>
              {catLoading ? (
                <select className="auth-select" disabled>
                  <option>Loading categories…</option>
                </select>
              ) : categories.length === 0 ? (
                <input
                  className="auth-input" type="text" name="category"
                  value={form.category} onChange={set}
                  placeholder="e.g., Retail, Food, Services" required
                />
              ) : (
                <select
                  className="auth-select"
                  name="category"
                  value={form.category}
                  onChange={handleCategoryChange}
                  required
                >
                  <option value="" disabled>Select a category…</option>
                  {categories.map(c => (
                    <option key={c.slug} value={c.slug}>{c.name}</option>
                  ))}
                </select>
              )}
            </div>

            {subcategories.length > 0 && (
              <div className="auth-field">
                <label className="auth-label">Subcategory <span className="auth-label-opt">(optional)</span></label>
                <select
                  className="auth-select"
                  name="subcategory"
                  value={form.subcategory}
                  onChange={set}
                >
                  <option value="">— None —</option>
                  {subcategories.map(s => (
                    <option key={s.slug} value={s.slug}>{s.name}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="auth-field">
              <label className="auth-label">ZIP Code</label>
              <input
                className="auth-input" type="text" name="zip_code"
                value={form.zip_code} onChange={set}
                placeholder="e.g., 21044" required
              />
            </div>

            <div className="auth-grid-2">
              <div className="auth-field">
                <label className="auth-label">Latitude <span className="auth-label-opt">(optional)</span></label>
                <input
                  className="auth-input" type="number" step="0.000001" name="location_lat"
                  value={form.location_lat} onChange={set}
                  placeholder="e.g., 39.2037"
                />
                <div className="auth-input-hint">−90 to 90</div>
              </div>
              <div className="auth-field">
                <label className="auth-label">Longitude <span className="auth-label-opt">(optional)</span></label>
                <input
                  className="auth-input" type="number" step="0.000001" name="location_lng"
                  value={form.location_lng} onChange={set}
                  placeholder="e.g., −76.8610"
                />
                <div className="auth-input-hint">−180 to 180</div>
              </div>
            </div>

            <div className="auth-field">
              <label className="auth-label">Email</label>
              <input
                className="auth-input" type="email" name="email"
                value={form.email} onChange={set}
                placeholder="you@example.com" required
              />
            </div>

            <div className="auth-field">
              <label className="auth-label">Password</label>
              <input
                className="auth-input" type="password" name="password"
                value={form.password} onChange={set}
                placeholder="At least 8 characters" required minLength={8}
              />
              <div className="auth-input-hint">Minimum 8 characters</div>
            </div>

            <button className="auth-btn" type="submit" disabled={isLoading}>
              {isLoading ? 'Creating account…' : 'Create Account →'}
            </button>
          </form>

          <p className="auth-footer-text">
            Already have an account? <Link href={APP_ROUTES.SIGNIN}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
