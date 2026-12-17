import React, { useState, useEffect, useCallback } from 'react';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const STATUS_OPTIONS = ['Pending', 'In Process', 'Quoted', 'Awaiting Payment', 'Confirmed', 'Completed', 'Closed'];

const resolveFileUrl = (path) => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path}`;
};

export default function AdminGroupBookingManager() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [bookingTypeFilter, setBookingTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('In Process');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // Quotation form
  const [bookingFare, setBookingFare] = useState('');
  const [serviceFee, setServiceFee] = useState('');
  const [quotationValidity, setQuotationValidity] = useState('');
  const [adminRemarks, setAdminRemarks] = useState('');

  // Status & Ticket form
  const [newStatus, setNewStatus] = useState('Pending');
  const [pnrDetails, setPnrDetails] = useState('');
  const [ticketFile, setTicketFile] = useState(null);
  const [markCompleted, setMarkCompleted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [defaultServiceFee, setDefaultServiceFee] = useState('0');
  const [savingFee, setSavingFee] = useState(false);
  const [feeMsg, setFeeMsg] = useState('');

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (bookingTypeFilter !== 'All') params.set('bookingType', bookingTypeFilter);
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());

      const res = await fetch(`${API_BASE}/api/group-bookings/admin/all?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setRequests(data.data || []);
      }
    } catch (err) {
      console.error('Admin fetch group bookings error:', err);
    } finally {
      setLoading(false);
    }
  }, [bookingTypeFilter, statusFilter, search]);

  useEffect(() => {
    fetchRequests();
    fetch(`${API_BASE}/api/group-bookings/config`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.data) setDefaultServiceFee(String(d.data.defaultServiceFee ?? 0));
      })
      .catch(() => {});
  }, [fetchRequests]);

  const handleSaveDefaultFee = async () => {
    setSavingFee(true);
    setFeeMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/group-bookings/admin/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ defaultServiceFee: Number(defaultServiceFee || 0) }),
      });
      const data = await res.json();
      if (data.success) {
        setFeeMsg('Saved!');
        setTimeout(() => setFeeMsg(''), 2500);
      } else {
        setFeeMsg(data.message || 'Failed');
      }
    } catch {
      setFeeMsg('Error');
    } finally {
      setSavingFee(false);
    }
  };

  const openManageModal = (item) => {
    setSelected(item);
    setBookingFare(item.bookingFare !== undefined ? String(item.bookingFare) : '');
    setServiceFee(item.serviceFee !== undefined ? String(item.serviceFee) : '');
    setQuotationValidity(item.quotationValidity || '');
    setAdminRemarks(item.adminRemarks || '');
    setNewStatus(item.requestStatus || 'Pending');
    setPnrDetails(item.pnrDetails || '');
    setTicketFile(null);
    setMarkCompleted(false);
    setMsg({ type: '', text: '' });
  };

  const handleSendQuote = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE}/api/group-bookings/admin/${selected._id}/quote`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingFare: Number(bookingFare || 0),
          serviceFee: Number(serviceFee || 0),
          quotationValidity,
          adminRemarks,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSelected(data.data);
        setNewStatus(data.data.requestStatus);
        fetchRequests();
        setMsg({ type: 'success', text: data.message });
      } else {
        setMsg({ type: 'error', text: data.message || 'Failed to send quotation.' });
      }
    } catch {
      setMsg({ type: 'error', text: 'Network error while sending quotation.' });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (!selected) return;
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE}/api/group-bookings/admin/${selected._id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestStatus: newStatus, adminRemarks }),
      });
      const data = await res.json();
      if (data.success) {
        setSelected(data.data);
        fetchRequests();
        setMsg({ type: 'success', text: data.message });
      } else {
        setMsg({ type: 'error', text: data.message || 'Failed to update status.' });
      }
    } catch {
      setMsg({ type: 'error', text: 'Network error while updating status.' });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadTicket = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      const formData = new FormData();
      formData.append('pnrDetails', pnrDetails);
      formData.append('adminRemarks', adminRemarks);
      formData.append('markCompleted', String(markCompleted));
      if (ticketFile) formData.append('ticket', ticketFile);

      const res = await fetch(`${API_BASE}/api/group-bookings/admin/${selected._id}/ticket`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.success) {
        setSelected(data.data);
        setNewStatus(data.data.requestStatus);
        fetchRequests();
        setMsg({ type: 'success', text: data.message });
      } else {
        setMsg({ type: 'error', text: data.message || 'Failed to upload ticket.' });
      }
    } catch {
      setMsg({ type: 'error', text: 'Network error while uploading ticket.' });
    } finally {
      setSaving(false);
    }
  };

  const computedTotal = (Number(bookingFare) || 0) + (Number(serviceFee) || 0);

  return (
    <div style={{ padding: '20px', maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>
      <div
        style={{
          background: 'linear-gradient(135deg, #0A4BB5 0%, #1D4ED8 60%, #1E3A8A 100%)',
          borderRadius: '14px',
          padding: '18px 22px',
          color: '#FFFFFF',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.16)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '20px',
            }}
          >
            👥
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '20px', color: '#FFFFFF', fontWeight: 700 }}>Group Booking Requests</h2>
            <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: 'rgba(255,255,255,0.88)' }}>
              Manage Bus, Flight &amp; Train group booking requests, quotations, and tickets.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <select
            value={bookingTypeFilter}
            onChange={(e) => setBookingTypeFilter(e.target.value)}
            style={filterInputStyle}
          >
            <option value="All">All Categories</option>
            <option value="Bus">Bus</option>
            <option value="Flight">Flight</option>
            <option value="Train">Train</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={filterInputStyle}
          >
            <option value="All">All Statuses</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, retailer, mobile..."
            style={{ ...filterInputStyle, minWidth: '220px' }}
          />
        </div>
      </div>

      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '10px',
          border: '1px solid #E2E8F0',
          padding: '10px 16px',
          marginBottom: '12px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>Pay Service Fee (₹):</span>
        <input
          type="number"
          min="0"
          step="1"
          value={defaultServiceFee}
          onChange={(e) => setDefaultServiceFee(e.target.value)}
          style={{ ...filterInputStyle, width: '110px' }}
        />
        <button
          type="button"
          disabled={savingFee}
          onClick={handleSaveDefaultFee}
          style={btnPrimaryStyle}
        >
          {savingFee ? 'Saving...' : 'Save Fee'}
        </button>
        {feeMsg && <span style={{ fontSize: '12px', fontWeight: 600, color: '#16A34A' }}>{feeMsg}</span>}
      </div>

      <div style={{ background: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
        {loading ? (
          <p style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>Loading requests...</p>
        ) : requests.length === 0 ? (
          <p style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>No group booking requests found.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0F172A' }}>
            <thead>
              <tr style={{ background: '#F8FAFC', textAlign: 'left', color: '#475569' }}>
                <th style={thStyle}>Request ID</th>
                <th style={thStyle}>Retailer</th>
                <th style={thStyle}>Category</th>
                <th style={thStyle}>Route</th>
                <th style={thStyle}>Travel Date</th>
                <th style={thStyle}>Pax</th>
                <th style={thStyle}>Fare + Fee</th>
                <th style={thStyle}>Payment</th>
                <th style={thStyle}>Status</th>
                <th style={thStyle}>Action</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r._id} style={{ borderTop: '1px solid #E2E8F0' }}>
                  <td style={tdStyle}><strong>{r.requestId}</strong></td>
                  <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                    {r.retailerName || r.userId} <span style={{ fontSize: '11px', color: '#64748B' }}>({r.userId} | {r.mobileNumber})</span>
                  </td>
                  <td style={tdStyle}>{r.bookingType}</td>
                  <td style={tdStyle}>{r.fromCity} → {r.toCity}</td>
                  <td style={tdStyle}>{r.travelDate}</td>
                  <td style={tdStyle}>{r.passengers}</td>
                  <td style={tdStyle}>
                    ₹{Number(r.bookingFare || 0).toFixed(0)} + ₹{Number(r.serviceFee || 0).toFixed(0)} ={' '}
                    <strong>₹{Number(r.finalPayableAmount || 0).toFixed(0)}</strong>
                  </td>
                  <td style={tdStyle}>{r.paymentStatus}</td>
                  <td style={tdStyle}><strong>{r.requestStatus}</strong></td>
                  <td style={tdStyle}>
                    <button
                      type="button"
                      onClick={() => openManageModal(r)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        border: 'none',
                        background: '#F97316',
                        color: '#FFFFFF',
                        fontWeight: 600,
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
        >
          <div
            style={{
              background: '#FFFFFF',
              color: '#0F172A',
              borderRadius: '14px',
              maxWidth: '720px',
              width: '100%',
              maxHeight: '92vh',
              overflowY: 'auto',
              padding: '24px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>Manage Request — {selected.requestId}</h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                style={{ border: 'none', background: 'transparent', fontSize: '20px', cursor: 'pointer' }}
              >
                ×
              </button>
            </div>

            {msg.text && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  marginBottom: '12px',
                  fontSize: '13px',
                  background: msg.type === 'success' ? '#ECFDF5' : '#FEF2F2',
                  color: msg.type === 'success' ? '#065F46' : '#991B1B',
                }}
              >
                {msg.text}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '13px', background: '#F8FAFC', padding: '12px', borderRadius: '8px', marginBottom: '16px' }}>
              <div><strong>Category:</strong> {selected.bookingType} ({selected.tripType})</div>
              <div><strong>Retailer:</strong> {selected.retailerName} ({selected.userId})</div>
              <div><strong>Route:</strong> {selected.fromCity} → {selected.toCity}</div>
              <div><strong>Travel Date:</strong> {selected.travelDate}</div>
              <div><strong>Passengers:</strong> {selected.passengers}</div>
              <div><strong>Contact:</strong> {selected.contactPerson} ({selected.mobileNumber})</div>
              {selected.groupName && <div><strong>Group:</strong> {selected.groupName}</div>}
              {selected.attachmentPath && (
                <div>
                  <strong>Attachment:</strong>{' '}
                  <a href={resolveFileUrl(selected.attachmentPath)} target="_blank" rel="noreferrer" style={{ color: '#EA580C' }}>
                    {selected.attachmentName || 'Download'}
                  </a>
                </div>
              )}
              {selected.requirementDetails && (
                <div style={{ gridColumn: '1 / -1' }}><strong>Requirements:</strong> {selected.requirementDetails}</div>
              )}
            </div>

            {/* Quotation Form */}
            <form onSubmit={handleSendQuote} style={{ border: '1px solid #E2E8F0', borderRadius: '10px', padding: '14px', marginBottom: '14px' }}>
              <div style={{ fontWeight: 700, marginBottom: '10px', fontSize: '14px' }}>1. Send / Update Quotation</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Booking Fare (₹)</label>
                  <input type="number" min="0" step="0.01" value={bookingFare} onChange={(e) => setBookingFare(e.target.value)} required style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>MB Mitra Service Fee (₹)</label>
                  <input type="number" min="0" step="0.01" value={serviceFee} onChange={(e) => setServiceFee(e.target.value)} required style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Quotation Validity</label>
                  <input type="text" value={quotationValidity} onChange={(e) => setQuotationValidity(e.target.value)} placeholder="e.g. 24 Hours" style={inputStyle} />
                </div>
              </div>
              <div style={{ marginTop: '10px' }}>
                <label style={labelStyle}>Admin Remarks</label>
                <input type="text" value={adminRemarks} onChange={(e) => setAdminRemarks(e.target.value)} placeholder="Supplier notes, terms..." style={inputStyle} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
                <span style={{ fontSize: '13px', fontWeight: 700 }}>Final Payable: ₹{computedTotal.toFixed(2)}</span>
                <button type="submit" disabled={saving} style={btnPrimaryStyle}>Send Quotation</button>
              </div>
            </form>

            {/* Status Update */}
            <div style={{ border: '1px solid #E2E8F0', borderRadius: '10px', padding: '14px', marginBottom: '14px', display: 'flex', gap: '10px', alignItems: 'center' }}>
              <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} style={{ ...inputStyle, flex: 1 }}>
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
              <button type="button" disabled={saving} onClick={handleUpdateStatus} style={btnSecondaryStyle}>
                Update Status
              </button>
            </div>

            {/* Ticket & PNR Upload */}
            <form onSubmit={handleUploadTicket} style={{ border: '1px solid #E2E8F0', borderRadius: '10px', padding: '14px' }}>
              <div style={{ fontWeight: 700, marginBottom: '10px', fontSize: '14px' }}>2. Upload Confirmed Ticket & PNR</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>PNR / Booking Reference</label>
                  <input type="text" value={pnrDetails} onChange={(e) => setPnrDetails(e.target.value)} placeholder="Enter PNR(s)" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Ticket File (PDF / Image)</label>
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setTicketFile(e.target.files?.[0] || null)} style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
                <label style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input type="checkbox" checked={markCompleted} onChange={(e) => setMarkCompleted(e.target.checked)} />
                  Mark Booking as Completed
                </label>
                <button type="submit" disabled={saving} style={btnPrimaryStyle}>Save Ticket & PNR</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const filterInputStyle = {
  padding: '8px 12px',
  borderRadius: '8px',
  border: '1px solid #CBD5E1',
  fontSize: '13px',
};

const labelStyle = {
  display: 'block',
  fontSize: '12px',
  fontWeight: 600,
  color: '#334155',
  marginBottom: '4px',
};

const inputStyle = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: '8px',
  border: '1px solid #CBD5E1',
  fontSize: '13px',
  boxSizing: 'border-box',
};

const thStyle = { padding: '10px 12px', fontWeight: 600, whiteSpace: 'nowrap', textAlign: 'left' };
const tdStyle = { padding: '10px 12px', verticalAlign: 'middle', color: '#0F172A', textAlign: 'left', whiteSpace: 'nowrap' };

const btnPrimaryStyle = {
  padding: '8px 16px',
  borderRadius: '8px',
  border: 'none',
  background: '#F97316',
  color: '#FFFFFF',
  fontWeight: 600,
  fontSize: '13px',
  cursor: 'pointer',
};

const btnSecondaryStyle = {
  padding: '8px 16px',
  borderRadius: '8px',
  border: '1px solid #0F172A',
  background: '#0F172A',
  color: '#FFFFFF',
  fontWeight: 600,
  fontSize: '13px',
  cursor: 'pointer',
};
