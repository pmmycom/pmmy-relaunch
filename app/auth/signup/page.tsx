'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { APP_ROUTES } from '@/lib/constants';

export default function SignupPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    businessName: '',
    category: 'restaurant',
    location_lat: '',
    location_lng: '',
    zip_code: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      // Validate coordinates before submission
      const lat = parseFloat(formData.location_lat);
      const lng = parseFloat(formData.location_lng);

      if (isNaN(lat) || isNaN(lng)) {
        setError('Please enter valid location coordinates');
        setIsLoading(false);
        return;
      }

      if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        setError('Invalid location coordinates. Latitude must be -90 to 90, Longitude must be -180 to 180');
        setIsLoading(false);
        return;
      }

      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          location_lat: lat,
          location_lng: lng,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Signup failed');
        return;
      }

      // Redirect to verify email page
      router.push(`${APP_ROUTES.VERIFY_EMAIL}?email=${encodeURIComponent(formData.email)}`);
    } catch (err) {
      setError('An error occurred. Please try again.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy flex items-center justify-center px-4 pt-20">
      <div className="w-full max-w-md">
        <div className="mb-8">
          <Link href={APP_ROUTES.HOME} className="font-display text-2xl text-white">
            PMMY<span className="text-teal-2">.</span>
          </Link>
          <h1 className="font-display text-3xl text-white mt-6 mb-2">Create Your Account</h1>
          <p className="text-white/45">Join PMMY and start posting deals in minutes.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">Business Name</label>
            <input
              type="text"
              name="businessName"
              value={formData.businessName}
              onChange={handleChange}
              placeholder="Your business name"
              required
              className="w-full bg-white/6 border border-white/12 rounded-lg px-4 py-2.5 text-white placeholder:text-white/25 focus:border-teal/50 focus:bg-white/8 transition-all outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">Category</label>
            <select
              name="category"
              value={formData.category}
              onChange={handleChange}
              className="w-full bg-white/6 border border-white/12 rounded-lg px-4 py-2.5 text-white focus:border-teal/50 focus:bg-white/8 transition-all outline-none"
            >
              <option value="restaurant">Restaurant</option>
              <option value="retail">Retail & Clothing</option>
              <option value="service">Services</option>
              <option value="grocery">Groceries & Produce</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">ZIP Code</label>
            <input
              type="text"
              name="zip_code"
              value={formData.zip_code}
              onChange={handleChange}
              placeholder="e.g., 90210"
              required
              className="w-full bg-white/6 border border-white/12 rounded-lg px-4 py-2.5 text-white placeholder:text-white/25 focus:border-teal/50 focus:bg-white/8 transition-all outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-white/80 mb-2">Latitude</label>
              <input
                type="number"
                step="0.000001"
                name="location_lat"
                value={formData.location_lat}
                onChange={handleChange}
                placeholder="-90 to 90"
                required
                className="w-full bg-white/6 border border-white/12 rounded-lg px-4 py-2.5 text-white placeholder:text-white/25 focus:border-teal/50 focus:bg-white/8 transition-all outline-none"
              />
              <p className="mt-1 text-xs text-white/35">e.g., 34.0522</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-white/80 mb-2">Longitude</label>
              <input
                type="number"
                step="0.000001"
                name="location_lng"
                value={formData.location_lng}
                onChange={handleChange}
                placeholder="-180 to 180"
                required
                className="w-full bg-white/6 border border-white/12 rounded-lg px-4 py-2.5 text-white placeholder:text-white/25 focus:border-teal/50 focus:bg-white/8 transition-all outline-none"
              />
              <p className="mt-1 text-xs text-white/35">e.g., -118.2437</p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">Email</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="your@email.com"
              required
              className="w-full bg-white/6 border border-white/12 rounded-lg px-4 py-2.5 text-white placeholder:text-white/25 focus:border-teal/50 focus:bg-white/8 transition-all outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">Password</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="At least 8 characters"
              required
              minLength={8}
              className="w-full bg-white/6 border border-white/12 rounded-lg px-4 py-2.5 text-white placeholder:text-white/25 focus:border-teal/50 focus:bg-white/8 transition-all outline-none"
            />
            <p className="mt-1 text-xs text-white/35">Minimum 8 characters</p>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-teal text-white py-2.5 rounded-lg font-bold transition-all duration-200 hover:bg-teal-2 disabled:opacity-50 disabled:cursor-not-allowed mt-6"
          >
            {isLoading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-white/45 text-sm">
          Already have an account?{' '}
          <Link href={APP_ROUTES.SIGNIN} className="text-teal hover:text-teal-2 transition-colors">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
