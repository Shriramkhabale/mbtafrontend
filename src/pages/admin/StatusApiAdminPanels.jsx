import React, { useState, useEffect } from 'react';

const STATUS_API_LIST = [
  { id: 'aadhar_card_details_by_otp_api', label: 'Aadhaar Card Details by OTP' },
  { id: 'advance_pan_verification', label: 'Advance PAN Verification' },
  { id: 'pan_link_status', label: 'PAN-Aadhaar Link Status' },
  { id: 'indiapost', label: 'India Post Tracking' },
  { id: 'pro_pan_verification', label: 'Pro PAN Verification by PAN Number' }
];

export const StatusApiHistoryPanel = ({ apiFetch }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/status-api/history');
      const data = await res.json();
      if (data?.success && Array.isArray(data.items)) {
        setItems(data.items);
      }
    } catch (err) {
      console.error('Error loading Status API history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  return (
    <div style={{ background: '#ffffff', borderRadius: '14px', padding: '18px 20px', border: '1px solid #e2e8f0', boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)', color: '#0f172a' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>⚡</span> <span>Status API History</span>
          </h2>
          <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: '#64748b' }}>
            All Status API verification and tracking requests.
          </p>
        </div>
        <button
          type="button"
          onClick={loadHistory}
          style={{ padding: '7px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#0f172a', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}
        >
          ↻ Refresh
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '32px 16px', color: '#64748b', fontSize: '13px' }}>Loading Status API history...</div>
      ) : items.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b', fontSize: '13px', fontWeight: '600' }}>
          No Status API history found yet.
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                <th style={{ padding: '10px 12px', color: '#475569' }}>Date &amp; Time</th>
                <th style={{ padding: '10px 12px', color: '#475569' }}>Retailer ID</th>
                <th style={{ padding: '10px 12px', color: '#475569' }}>Service</th>
                <th style={{ padding: '10px 12px', color: '#475569' }}>Fee (₹)</th>
                <th style={{ padding: '10px 12px', color: '#475569' }}>Reference</th>
                <th style={{ padding: '10px 12px', color: '#475569' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id || item.referenceNumber} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '10px 12px', color: '#334155' }}>
                    {item.createdAt ? new Date(item.createdAt).toLocaleString('en-GB') : '-'}
                  </td>
                  <td style={{ padding: '10px 12px', fontWeight: 700, color: '#0f172a' }}>{item.userId}</td>
                  <td style={{ padding: '10px 12px', color: '#0f172a' }}>{item.description}</td>
                  <td style={{ padding: '10px 12px', fontWeight: 700, color: item.amount > 0 ? '#ea580c' : '#16a34a' }}>
                    {item.amount > 0 ? `₹${item.amount}` : 'FREE'}
                  </td>
                  <td style={{ padding: '10px 12px', color: '#64748b', fontFamily: 'monospace' }}>{item.referenceNumber}</td>
                  <td style={{ padding: '10px 12px' }}>
                    <span style={{ background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 700 }}>
                      {item.status || 'Success'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const StatusApiFeePanel = ({ apiFetch }) => {
  const [fees, setFees] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setLoading(true);
    apiFetch('/api/status-api/fees')
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && data.fees) setFees(data.fees);
      })
      .catch((err) => console.error('Error loading Status API fees:', err))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const res = await apiFetch('/api/status-api/fees', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fees })
      });
      const data = await res.json();
      if (data?.success) {
        setFees(data.fees);
        setMessage('Status API fees saved successfully.');
      }
    } catch (err) {
      console.error('Error saving Status API fees:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ background: '#ffffff', borderRadius: '14px', padding: '20px 24px', border: '1px solid #e2e8f0', boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)', maxWidth: '680px', color: '#0f172a' }}>
      <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span>💰</span> <span>Status API Fee</span>
      </h2>
      <p style={{ margin: '4px 0 18px', fontSize: '12.5px', color: '#64748b' }}>
        Set per-request charges (₹) for each Status API. Set 0 for Free. Charges are deducted from the retailer&apos;s wallet balance.
      </p>

      {loading ? (
        <p style={{ color: '#64748b' }}>Loading fees...</p>
      ) : (
        <form onSubmit={handleSave}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '18px' }}>
            {STATUS_API_LIST.map((srv) => (
              <div key={srv.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px', padding: '10px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                <span style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>{srv.label}</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={fees[srv.id] ?? 0}
                  onChange={(e) => setFees({ ...fees, [srv.id]: e.target.value })}
                  style={{ width: '110px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontWeight: 700, textAlign: 'right' }}
                />
              </div>
            ))}
          </div>

          {message && (
            <div style={{ color: '#15803d', fontSize: '13px', fontWeight: 700, marginBottom: '12px', padding: '8px 12px', background: '#f0fdf4', borderRadius: '8px' }}>
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            style={{ padding: '10px 22px', borderRadius: '10px', border: 'none', background: '#ea580c', color: '#ffffff', fontWeight: 800, fontSize: '14px', cursor: 'pointer' }}
          >
            {saving ? 'Saving...' : 'Save Status API Fees'}
          </button>
        </form>
      )}
    </div>
  );
};
