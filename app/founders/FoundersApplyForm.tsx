'use client';

import { useState } from 'react';

export default function FoundersApplyForm() {
  const [form, setForm] = useState({ name: '', shop_name: '', shop_url: '', email: '', description: '' });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/founders/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Submission failed');
      }

      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div style={{
        background: 'var(--paper-tint)',
        border: '1px solid var(--coral)',
        borderRadius: '4px',
        padding: 'clamp(2rem, 5vw, 3.5rem)',
        marginTop: '3rem',
        textAlign: 'center',
      }}>
        <div style={{
          fontFamily: "var(--fv-mono, ui-monospace, monospace)",
          fontSize: '11.5px',
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          color: 'var(--coral)',
          marginBottom: '1rem',
        }}>
          Application received
        </div>
        <p style={{
          fontFamily: "var(--fv-serif, Georgia, serif)",
          fontSize: 'clamp(1.5rem, 2.5vw, 2rem)',
          color: 'var(--navy)',
          fontWeight: 600,
          lineHeight: 1.2,
          margin: '0 0 0.75rem',
        }}>
          Thanks — we'll be in touch within 24 hours.
        </p>
        <p style={{ color: 'var(--muted)', fontSize: '1rem', margin: 0 }}>
          Keep an eye on your inbox at {form.email}.
        </p>
      </div>
    );
  }

  return (
    <div className="apply" style={{
      background: 'var(--paper-tint)',
      border: '1px solid var(--rule)',
      padding: 'clamp(2rem, 5vw, 3.5rem)',
      marginTop: '3rem',
      borderRadius: '4px',
    }}>
      <div className="eyebrow">Apply</div>
      <h2 style={{ fontSize: 'clamp(1.7rem, 3vw, 2.2rem)', marginBottom: '0.6rem', marginTop: '0.6rem' }}>
        Tell us about your shop.
      </h2>
      <p className="sub" style={{ color: 'var(--muted)', marginBottom: '2.2rem', fontSize: '1rem' }}>
        If you're a fit, we'll send a 5-min walkthrough and set up time for a 10-min onboarding call. We respond within 24 hours.
      </p>

      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '1.2rem', maxWidth: '560px' }}>
        <div>
          <label htmlFor="name" style={labelStyle}>Your name</label>
          <input id="name" name="name" type="text" placeholder="First name" required value={form.name} onChange={handleChange} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="shop_name" style={labelStyle}>Shop name</label>
          <input id="shop_name" name="shop_name" type="text" placeholder="e.g., LUINY" required value={form.shop_name} onChange={handleChange} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="shop_url" style={labelStyle}>Shop URL</label>
          <input id="shop_url" name="shop_url" type="url" placeholder="https://yourshop.com" value={form.shop_url} onChange={handleChange} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="email" style={labelStyle}>Email</label>
          <input id="email" name="email" type="email" placeholder="you@yourshop.com" required value={form.email} onChange={handleChange} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="description" style={labelStyle}>
            In one sentence: what do you make, and how long have you been doing it?
          </label>
          <textarea
            id="description"
            name="description"
            placeholder="e.g., I make handcrafted sterling silver rings in Brooklyn. Been at it for 3 years, full-time for 1."
            required
            value={form.description}
            onChange={handleChange}
            style={{ ...inputStyle, minHeight: '110px', resize: 'vertical' }}
          />
        </div>

        {error && (
          <p style={{ color: '#dc2626', fontSize: '0.9rem', margin: 0 }}>{error}</p>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.5rem' }}>
          <button type="submit" disabled={submitting} style={btnStyle}>
            {submitting ? 'Submitting…' : 'Submit application →'}
          </button>
          <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Takes about 60 seconds.</span>
        </div>
      </form>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontFamily: "var(--fv-mono, ui-monospace, monospace)",
  fontSize: '11.5px',
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  color: 'var(--navy)',
  marginBottom: '0.45rem',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.85rem 1rem',
  border: '1px solid var(--rule)',
  background: 'var(--paper)',
  borderRadius: '3px',
  fontFamily: "var(--fv-sans, system-ui, sans-serif)",
  fontSize: '1rem',
  color: 'var(--ink)',
  boxSizing: 'border-box',
};

const btnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.5rem',
  fontFamily: "var(--fv-sans, system-ui, sans-serif)",
  fontSize: '0.95rem',
  fontWeight: 600,
  padding: '0.85rem 1.4rem',
  borderRadius: '4px',
  border: '1px solid transparent',
  cursor: 'pointer',
  background: 'var(--navy)',
  color: 'var(--paper)',
  letterSpacing: '0.01em',
};
