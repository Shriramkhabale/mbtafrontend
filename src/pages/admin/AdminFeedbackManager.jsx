import React, { useState, useEffect, useCallback } from 'react';
import Swal from 'sweetalert2';

const API_URL = process.env.REACT_APP_API_URL || '';
const STATUSES = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Closed'];

const AdminFeedbackManager = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [selected, setSelected] = useState(null);
  const [newStatus, setNewStatus] = useState('Submitted');
  const [responseText, setResponseText] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/feedback/admin/all`);
      const data = await res.json();
      if (Array.isArray(data)) setItems(data);
    } catch (err) {
      console.error('Failed to load feedback submissions:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openDetail = (item) => {
    setSelected(item);
    setNewStatus(item.status || 'Submitted');
    setResponseText(item.adminResponse || '');
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/api/feedback/admin/${selected._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, adminResponse: responseText })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Update failed.');
      setItems((prev) => prev.map((it) => (it._id === selected._id ? data.submission : it)));
      setSelected(data.submission);
      Swal.fire('Updated!', 'Status and admin response saved.', 'success');
    } catch (err) {
      Swal.fire('Error', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const filtered = items.filter((it) => statusFilter === 'All' || it.status === statusFilter);

  return (
    <div style={{ padding: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
        <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>
          Ideas & Feedback Management ({filtered.length})
        </h2>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
        >
          <option value="All">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <p style={{ color: '#64748b' }}>Loading submissions...</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: selected ? '1.2fr 1fr' : '1fr', gap: '16px', alignItems: 'start' }}>
          <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflowX: 'auto', color: '#0f172a' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0f172a' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '10px' }}>ID</th>
                  <th style={{ padding: '10px' }}>Retailer</th>
                  <th style={{ padding: '10px' }}>Type</th>
                  <th style={{ padding: '10px' }}>Subject</th>
                  <th style={{ padding: '10px' }}>Source</th>
                  <th style={{ padding: '10px' }}>Status</th>
                  <th style={{ padding: '10px' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((it) => (
                  <tr key={it._id} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'left' }}>
                    <td style={{ padding: '10px', fontWeight: 700, textAlign: 'left', whiteSpace: 'nowrap' }}>{it.submissionId}</td>
                    <td style={{ padding: '10px', textAlign: 'left', whiteSpace: 'nowrap' }}>
                      {it.submitterName || it.retailerName || 'Retailer'}
                      {(it.submitterMobile || it.retailerMobile || it.submitterEmail) && (
                        <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '6px' }}>
                          ({[it.submitterMobile || it.retailerMobile, it.submitterEmail].filter(Boolean).join(' • ')})
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '10px', textAlign: 'left', whiteSpace: 'nowrap' }}>{it.category}</td>
                    <td style={{ padding: '10px', fontWeight: 600, textAlign: 'left' }}>{it.subject}</td>
                    <td style={{ padding: '10px', textAlign: 'left', whiteSpace: 'nowrap' }}>{it.source === 'shared_link' ? 'Shared Link' : 'Direct'}</td>
                    <td style={{ padding: '10px', fontWeight: 700, textAlign: 'left', whiteSpace: 'nowrap' }}>{it.status}</td>
                    <td style={{ padding: '10px', textAlign: 'left', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        onClick={() => openDetail(it)}
                        style={{ padding: '5px 10px', borderRadius: '6px', border: 'none', background: '#ea580c', color: '#fff', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selected && (
            <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <strong style={{ fontSize: '16px' }}>{selected.submissionId}</strong>
                <button type="button" onClick={() => setSelected(null)} style={{ border: 'none', background: 'transparent', fontSize: '18px', cursor: 'pointer' }}>×</button>
              </div>
              <div style={{ fontSize: '13px', color: '#334155', display: 'grid', gap: '6px', marginBottom: '12px' }}>
                <div><strong>Category:</strong> {selected.category}</div>
                <div><strong>Source:</strong> {selected.source === 'shared_link' ? `Shared Link (${selected.linkId})` : 'Direct'}</div>
                {selected.visitorName && <div><strong>Visitor:</strong> {selected.visitorName} ({selected.visitorContact})</div>}
                <div><strong>Subject:</strong> {selected.subject}</div>
                <div><strong>Details:</strong><p style={{ margin: '4px 0', background: '#f8fafc', padding: '8px', borderRadius: '6px' }}>{selected.details}</p></div>
                {selected.attachmentPath && (
                  <a href={`${API_URL}${selected.attachmentPath}`} target="_blank" rel="noreferrer" style={{ color: '#ea580c', fontWeight: 700 }}>
                    📎 Open Attachment ({selected.attachmentName})
                  </a>
                )}
              </div>

              <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '4px' }}>Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '10px' }}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '4px' }}>Admin Response</label>
              <textarea
                rows={4}
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
                placeholder="Write a response to the retailer..."
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '12px', boxSizing: 'border-box' }}
              />

              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: 'none', background: '#ea580c', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
              >
                {saving ? 'Saving...' : 'Publish Response & Update Status'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminFeedbackManager;
