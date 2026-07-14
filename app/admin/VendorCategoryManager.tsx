'use client';

import { useState, useCallback, useEffect, Fragment } from 'react';

interface VendorCategory {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  is_hidden: boolean;
  sort_order: number;
  subcategories: VendorCategory[];
}

const MONO = 'JetBrains Mono,monospace';
const muted  = '#4A6A8A';
const border = '1px solid rgba(255,255,255,0.07)';

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <span style={{
      display: 'inline-block', padding: '2px 9px', borderRadius: 99,
      fontFamily: MONO, fontSize: '0.62rem', fontWeight: 500,
      background: color + '1F', color,
    }}>{label}</span>
  );
}

function ActionBtn({ onClick, children, danger }: { onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button onClick={onClick} style={{
      background: 'transparent',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: 5, cursor: 'pointer',
      color: danger ? '#FF4D6D' : '#C8D8E8',
      fontFamily: MONO, fontSize: '0.65rem',
      padding: '3px 8px',
    }}>{children}</button>
  );
}

function InlineInput({ value, onChange, onSave, onCancel, placeholder }: {
  value: string; onChange: (v: string) => void;
  onSave: () => void; onCancel: () => void; placeholder?: string;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <input
        autoFocus
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') onSave(); if (e.key === 'Escape') onCancel(); }}
        placeholder={placeholder ?? 'Category name'}
        style={{
          background: '#111C2B', border, borderRadius: 5,
          color: '#fff', fontFamily: MONO, fontSize: '0.75rem',
          padding: '5px 10px', width: 200, outline: 'none',
        }}
      />
      <ActionBtn onClick={onSave}>Save</ActionBtn>
      <ActionBtn onClick={onCancel}>✕</ActionBtn>
    </div>
  );
}

export default function VendorCategoryManager() {
  const [categories, setCategories] = useState<VendorCategory[]>([]);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');

  // Expand/collapse top-level rows
  const [expanded, setExpanded]     = useState<Set<string>>(new Set());
  // Inline edit: which row is being edited
  const [editId, setEditId]         = useState<string | null>(null);
  const [editName, setEditName]     = useState('');
  // Inline add: undefined = not adding; null = top-level; string = parentId
  const [addParent, setAddParent]   = useState<string | null | undefined>(undefined);
  const [addName, setAddName]       = useState('');

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/categories');
      if (res.status === 403) { window.location.href = '/admin/login'; return; }
      if (!res.ok) throw new Error('Failed to load');
      const json = await res.json();
      setCategories(json.categories ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCategories(); }, [fetchCategories]);

  const handleAdd = async () => {
    if (!addName.trim()) return;
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: addName.trim(), parent_id: addParent ?? null }),
    });
    if (res.ok) {
      setAddParent(undefined);
      setAddName('');
      fetchCategories();
      if (typeof addParent === 'string') {
        setExpanded(prev => new Set([...prev, addParent]));
      }
    }
  };

  const handleSaveEdit = async () => {
    if (!editId || !editName.trim()) return;
    const res = await fetch('/api/admin/categories', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: editId, name: editName.trim() }),
    });
    if (res.ok) {
      setEditId(null);
      fetchCategories();
    }
  };

  const handleToggleHidden = async (id: string, currentlyHidden: boolean) => {
    const res = await fetch('/api/admin/categories', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, is_hidden: !currentlyHidden }),
    });
    if (res.ok) {
      setCategories(prev => prev.map(c => ({
        ...c,
        is_hidden: c.id === id ? !currentlyHidden : c.is_hidden,
        subcategories: c.subcategories.map(s =>
          s.id === id ? { ...s, is_hidden: !currentlyHidden } : s
        ),
      })));
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This will also delete its subcategories.`)) return;
    const res = await fetch('/api/admin/categories', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (res.ok) fetchCategories();
  };

  const toggleExpand = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const cellStyle: React.CSSProperties = {
    padding: '10px 16px', borderBottom: '1px solid rgba(255,255,255,0.04)',
    fontSize: '0.8rem', color: '#C8D8E8', verticalAlign: 'middle',
  };
  const thStyle: React.CSSProperties = {
    padding: '10px 16px', textAlign: 'left', fontFamily: MONO,
    fontSize: '0.62rem', color: muted, fontWeight: 500,
    textTransform: 'uppercase', letterSpacing: '1px',
    borderBottom: '1px solid rgba(255,255,255,0.07)',
    background: '#0A111D',
  };

  const topLevel = categories.filter(c => !c.parent_id);

  return (
    <div style={{ background: '#0D1520', border, borderRadius: 12, overflow: 'hidden', marginTop: 24 }}>

      {/* Header */}
      <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#fff' }}>Vendor Categories</div>
          <div style={{ fontFamily: MONO, fontSize: '0.62rem', color: muted, marginTop: 2 }}>
            {topLevel.length} categories · {categories.reduce((n, c) => n + c.subcategories.length, 0)} subcategories
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <ActionBtn onClick={fetchCategories}>{loading ? '⟳' : '↻ Refresh'}</ActionBtn>
          <button
            onClick={() => { setAddParent(null); setAddName(''); setEditId(null); }}
            style={{
              background: '#00D4B8', border: 'none', borderRadius: 6,
              color: '#080D14', fontFamily: MONO, fontSize: '0.68rem',
              fontWeight: 600, padding: '6px 12px', cursor: 'pointer',
            }}
          >+ Add Category</button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '10px 20px', background: 'rgba(255,77,109,0.08)', borderBottom: border, color: '#FF4D6D', fontFamily: MONO, fontSize: '0.72rem' }}>
          ⚠ {error}
        </div>
      )}

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={thStyle}>Category</th>
            <th style={{ ...thStyle, width: 110 }}>Subcategories</th>
            <th style={{ ...thStyle, width: 100 }}>Visibility</th>
            <th style={{ ...thStyle, width: 220 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {loading && topLevel.length === 0 && (
            <tr><td colSpan={4} style={{ ...cellStyle, textAlign: 'center', color: muted, fontFamily: MONO }}>⟳ Loading…</td></tr>
          )}
          {!loading && topLevel.length === 0 && addParent !== null && (
            <tr><td colSpan={4} style={{ ...cellStyle, textAlign: 'center', color: muted, fontFamily: MONO }}>No categories yet. Add one above.</td></tr>
          )}

          {/* Top-level add row when addParent === null */}
          {addParent === null && (
            <tr>
              <td colSpan={4} style={{ ...cellStyle, background: 'rgba(0,212,184,0.04)' }}>
                <InlineInput
                  value={addName}
                  onChange={setAddName}
                  onSave={handleAdd}
                  onCancel={() => { setAddParent(undefined); setAddName(''); }}
                  placeholder="New category name…"
                />
              </td>
            </tr>
          )}

          {topLevel.map(cat => {
            const isExpanded = expanded.has(cat.id);
            const isEditing  = editId === cat.id;
            const isAddingSub = addParent === cat.id;

            return (
              <Fragment key={cat.id}>
                {/* Category row */}
                <tr style={{ background: isExpanded ? 'rgba(255,255,255,0.02)' : undefined }}>
                  <td style={cellStyle}>
                    {isEditing ? (
                      <InlineInput
                        value={editName}
                        onChange={setEditName}
                        onSave={handleSaveEdit}
                        onCancel={() => setEditId(null)}
                      />
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          onClick={() => { toggleExpand(cat.id); }}
                          style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: muted, fontSize: '0.75rem', padding: '0 2px', lineHeight: 1 }}
                          title={isExpanded ? 'Collapse' : 'Expand subcategories'}
                        >
                          {cat.subcategories.length > 0 ? (isExpanded ? '▼' : '▶') : '·'}
                        </button>
                        <strong style={{ color: cat.is_hidden ? muted : '#fff' }}>{cat.name}</strong>
                        <span style={{ fontFamily: MONO, fontSize: '0.58rem', color: muted }}>{cat.slug}</span>
                      </div>
                    )}
                  </td>
                  <td style={{ ...cellStyle, fontFamily: MONO, fontSize: '0.72rem', color: muted }}>
                    {cat.subcategories.length > 0 ? `${cat.subcategories.length} sub${cat.subcategories.length !== 1 ? 's' : ''}` : '—'}
                  </td>
                  <td style={cellStyle}>
                    <Badge label={cat.is_hidden ? 'Hidden' : 'Visible'} color={cat.is_hidden ? '#FF4D6D' : '#22C55E'} />
                  </td>
                  <td style={{ ...cellStyle }}>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      <ActionBtn onClick={() => { setEditId(cat.id); setEditName(cat.name); setAddParent(undefined); }}>Edit</ActionBtn>
                      <ActionBtn onClick={() => { setAddParent(cat.id); setAddName(''); setEditId(null); if (!isExpanded) toggleExpand(cat.id); }}>+ Sub</ActionBtn>
                      <ActionBtn danger onClick={() => handleDelete(cat.id, cat.name)}>Del</ActionBtn>
                    </div>
                  </td>
                </tr>

                {/* Subcategory rows */}
                {isExpanded && cat.subcategories.map(sub => (
                  <tr key={sub.id} style={{ background: 'rgba(0,0,0,0.15)' }}>
                    <td style={{ ...cellStyle, paddingLeft: 44 }}>
                      {editId === sub.id ? (
                        <InlineInput
                          value={editName}
                          onChange={setEditName}
                          onSave={handleSaveEdit}
                          onCancel={() => setEditId(null)}
                        />
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ color: muted, fontSize: '0.75rem' }}>└</span>
                          <span style={{ color: sub.is_hidden ? muted : '#C8D8E8' }}>{sub.name}</span>
                          <span style={{ fontFamily: MONO, fontSize: '0.58rem', color: muted }}>{sub.slug}</span>
                        </div>
                      )}
                    </td>
                    <td style={{ ...cellStyle, color: muted, fontFamily: MONO, fontSize: '0.72rem' }}>—</td>
                    <td style={cellStyle}>
                      <Badge label={sub.is_hidden ? 'Hidden' : 'Visible'} color={sub.is_hidden ? '#FF4D6D' : '#22C55E'} />
                    </td>
                    <td style={cellStyle}>
                      <div style={{ display: 'flex', gap: 5 }}>
                        <ActionBtn onClick={() => { setEditId(sub.id); setEditName(sub.name); setAddParent(undefined); }}>Edit</ActionBtn>
                        <ActionBtn danger onClick={() => handleDelete(sub.id, sub.name)}>Del</ActionBtn>
                      </div>
                    </td>
                  </tr>
                ))}

                {/* Add subcategory inline row */}
                {isExpanded && isAddingSub && (
                  <tr style={{ background: 'rgba(0,212,184,0.04)' }}>
                    <td colSpan={4} style={{ ...cellStyle, paddingLeft: 44 }}>
                      <InlineInput
                        value={addName}
                        onChange={setAddName}
                        onSave={handleAdd}
                        onCancel={() => { setAddParent(undefined); setAddName(''); }}
                        placeholder={`New subcategory under "${cat.name}"…`}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
