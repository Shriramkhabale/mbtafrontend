import React, { useState, useEffect } from 'react';

export default function OfficeStockModal({ userId, onClose }) {
  const storageKey = `mbmitra_office_stock_${userId || 'default'}`;
  const [items, setItems] = useState(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    category: 'Biometric Device',
    quantity: '1',
    unitPrice: '',
    notes: '',
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // ignore storage quota errors
    }
  }, [items, storageKey]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const qty = Math.max(0, Number(form.quantity) || 0);
    const price = Math.max(0, Number(form.unitPrice) || 0);
    if (editingId) {
      setItems((prev) =>
        prev.map((it) =>
          it.id === editingId
            ? { ...it, name: form.name.trim(), category: form.category, quantity: qty, unitPrice: price, notes: form.notes.trim() }
            : it
        )
      );
      setEditingId(null);
    } else {
      setItems((prev) => [
        { id: `os_${Date.now()}`, name: form.name.trim(), category: form.category, quantity: qty, unitPrice: price, notes: form.notes.trim() },
        ...prev,
      ]);
    }
    setForm({ name: '', category: 'Biometric Device', quantity: '1', unitPrice: '', notes: '' });
  };

  const handleEdit = (it) => {
    setEditingId(it.id);
    setForm({
      name: it.name || '',
      category: it.category || 'Biometric Device',
      quantity: String(it.quantity ?? 1),
      unitPrice: String(it.unitPrice ?? ''),
      notes: it.notes || '',
    });
  };

  const handleDelete = (id) => {
    if (!window.confirm('Remove this device from Office Stock?')) return;
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const filtered = items.filter((it) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (it.name || '').toLowerCase().includes(q) ||
      (it.category || '').toLowerCase().includes(q) ||
      (it.notes || '').toLowerCase().includes(q)
    );
  });

  const totalUnits = items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
  const totalValue = items.reduce((sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(15,23,42,0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', overflowY: 'auto' }}>
      <div style={{ background: '#F8FAFC', borderRadius: '20px', maxWidth: '900px', width: '100%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 24px 60px rgba(15,23,42,0.35)', color: '#0F172A', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 65%, #EA580C 100%)', padding: '18px 24px', color: '#FFFFFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ textAlign: 'left' }}>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#FFFFFF' }}>📦 Office Stock &amp; Equipment</h3>
            <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.85)' }}>Track all devices &amp; equipment in your shop with automatic value calculations</p>
          </div>
          <button type="button" onClick={onClose} style={{ padding: '7px 14px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
            Close
          </button>
        </div>
        <div style={{ padding: '20px 24px', overflowY: 'auto' }}>

        {/* Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '14px', marginBottom: '18px', textAlign: 'left' }}>
          <div style={{ background: '#FFFFFF', padding: '14px 16px', borderRadius: '14px', border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(15,23,42,0.04)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Total Device Types</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#1E3A8A', marginTop: '4px' }}>{items.length}</div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' }}>💻</div>
          </div>
          <div style={{ background: '#FFFFFF', padding: '14px 16px', borderRadius: '14px', border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(15,23,42,0.04)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Total Units</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#EA580C', marginTop: '4px' }}>{totalUnits}</div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#FFF7ED', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' }}>📦</div>
          </div>
          <div style={{ background: '#FFFFFF', padding: '14px 16px', borderRadius: '14px', border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(15,23,42,0.04)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Total Stock Value</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#065F46', marginTop: '4px' }}>₹{totalValue.toLocaleString('en-IN')}</div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#ECFDF5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' }}>💰</div>
          </div>
        </div>

        {/* Add / Edit Device Form */}
        <form onSubmit={handleSubmit} style={{ background: '#FFFFFF', padding: '18px 20px', borderRadius: '14px', border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(15,23,42,0.04)', marginBottom: '18px', textAlign: 'left' }}>
          <div style={{ fontSize: '14px', fontWeight: 800, color: '#1E3A8A', marginBottom: '12px' }}>
            {editingId ? '✏️ Edit Device' : '+ Add Device to Office Stock'}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
            <div>
              <label style={lbl}>Device / Item Name *</label>
              <input type="text" required placeholder="e.g. Mantra MFS100" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={{ ...inp, width: '100%' }} />
            </div>
            <div>
              <label style={lbl}>Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} style={{ ...inp, width: '100%' }}>
                <option value="Biometric Device">Biometric Device</option>
                <option value="Printer / Scanner">Printer / Scanner</option>
                <option value="Laptop / Desktop">Laptop / Desktop</option>
                <option value="POS / Micro ATM">POS / Micro ATM</option>
                <option value="Router / Networking">Router / Networking</option>
                <option value="Other Equipment">Other Equipment</option>
              </select>
            </div>
            <div>
              <label style={lbl}>Quantity *</label>
              <input type="number" min="0" required placeholder="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} style={{ ...inp, width: '100%' }} />
            </div>
            <div>
              <label style={lbl}>Unit Price (₹) *</label>
              <input type="number" min="0" required placeholder="0" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} style={{ ...inp, width: '100%' }} />
            </div>
            <div>
              <label style={lbl}>Serial / Notes</label>
              <input type="text" placeholder="Optional" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} style={{ ...inp, width: '100%' }} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
            <button type="submit" style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)', color: '#FFFFFF', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
              {editingId ? 'Update Device' : 'Add Device'}
            </button>
            {editingId && (
              <button type="button" onClick={() => { setEditingId(null); setForm({ name: '', category: 'Biometric Device', quantity: '1', unitPrice: '', notes: '' }); }} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Devices Table */}
        <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '16px', textAlign: 'left' }}>
          <input
            type="text"
            placeholder="🔍 Search devices by name, category or notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ ...inp, width: '100%', marginBottom: '12px' }}
          />
          {filtered.length === 0 ? (
            <p style={{ margin: 0, fontSize: '13px', color: '#64748B', textAlign: 'center', padding: '16px 0' }}>No devices in Office Stock yet.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', color: '#475569' }}>
                    <th style={th}>Device</th>
                    <th style={th}>Category</th>
                    <th style={th}>Qty</th>
                    <th style={th}>Unit Price</th>
                    <th style={th}>Total Value</th>
                    <th style={th}>Notes</th>
                    <th style={th}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((it) => (
                    <tr key={it.id} style={{ borderTop: '1px solid #E2E8F0' }}>
                      <td style={td}><strong>{it.name}</strong></td>
                      <td style={td}>{it.category}</td>
                      <td style={td}>{it.quantity}</td>
                      <td style={td}>₹{Number(it.unitPrice || 0).toLocaleString('en-IN')}</td>
                      <td style={td}><strong style={{ color: '#065F46' }}>₹{((Number(it.quantity) || 0) * (Number(it.unitPrice) || 0)).toLocaleString('en-IN')}</strong></td>
                      <td style={td}>{it.notes || '—'}</td>
                      <td style={td}>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button type="button" onClick={() => handleEdit(it)} style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #BFDBFE', background: '#EFF6FF', color: '#1E3A8A', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>Edit</button>
                          <button type="button" onClick={() => handleDelete(it.id)} style={{ padding: '4px 10px', borderRadius: '6px', border: 'none', background: '#FEE2E2', color: '#DC2626', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}

const lbl = { display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#475569', marginBottom: '4px' };
const inp = { padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' };
const th = { padding: '10px 12px', fontWeight: 700, textAlign: 'left', whiteSpace: 'nowrap' };
const td = { padding: '10px 12px', color: '#0F172A', textAlign: 'left', whiteSpace: 'nowrap' };
