import React, { useState, useEffect, useCallback } from 'react';
import Swal from 'sweetalert2';
import { parseVideoSource } from '../training/videoUtils';

const API_URL = process.env.REACT_APP_API_URL || '';

const AdminTrainingManager = () => {
  const [tab, setTab] = useState('videos'); // 'videos' | 'sessions' | 'bookings'
  const [videos, setVideos] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [bookings, setBookings] = useState([]);

  // Video form
  const [vForm, setVForm] = useState({ title: '', videoUrl: '', category: '', description: '', thumbnail: '', duration: '', isFree: true, price: 0, status: 'Active' });
  const [editingVideoId, setEditingVideoId] = useState(null);
  const [previewVideoUrl, setPreviewVideoUrl] = useState('');

  // Session form
  const [sForm, setSForm] = useState({ title: '', topic: '', category: '', description: '', trainingType: 'Online Training', date: '', startTime: '', duration: '', trainingFee: 0, meetingLink: '', contactDetails: '', status: 'Active' });
  const [editingSessionId, setEditingSessionId] = useState(null);

  // Booking & Refund management
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [bStatus, setBStatus] = useState('Pending');
  const [certUrl, setCertUrl] = useState('');
  const [refundDecision, setRefundDecision] = useState('REJECT');
  const [partialAmount, setPartialAmount] = useState('');
  const [adminRemarks, setAdminRemarks] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [vRes, sRes, bRes] = await Promise.all([
        fetch(`${API_URL}/api/training/admin/videos`),
        fetch(`${API_URL}/api/training/admin/sessions`),
        fetch(`${API_URL}/api/training/admin/bookings`)
      ]);
      const [vData, sData, bData] = await Promise.all([vRes.json(), sRes.json(), bRes.json()]);
      if (Array.isArray(vData)) setVideos(vData);
      if (Array.isArray(sData)) setSessions(sData);
      if (Array.isArray(bData)) setBookings(bData);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveVideo = async (e) => {
    e.preventDefault();
    const parsed = parseVideoSource(vForm.videoUrl);
    if (!parsed.supported) {
      Swal.fire('Invalid Video URL', parsed.error, 'error');
      return;
    }
    const url = editingVideoId ? `${API_URL}/api/training/admin/videos/${editingVideoId}` : `${API_URL}/api/training/admin/videos`;
    const method = editingVideoId ? 'PUT' : 'POST';
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(vForm) });
    if (res.ok) {
      setVForm({ title: '', videoUrl: '', category: '', description: '', thumbnail: '', duration: '', isFree: true, status: 'Active' });
      setEditingVideoId(null);
      setPreviewVideoUrl('');
      loadAll();
      Swal.fire('Saved!', 'Video saved successfully.', 'success');
    }
  };

  const handleDeleteVideo = async (id) => {
    if (!window.confirm('Delete this video?')) return;
    await fetch(`${API_URL}/api/training/admin/videos/${id}`, { method: 'DELETE' });
    loadAll();
  };

  const handleSaveSession = async (e) => {
    e.preventDefault();
    const url = editingSessionId ? `${API_URL}/api/training/admin/sessions/${editingSessionId}` : `${API_URL}/api/training/admin/sessions`;
    const method = editingSessionId ? 'PUT' : 'POST';
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sForm) });
    if (res.ok) {
      setSForm({ title: '', topic: '', category: '', description: '', trainingType: 'Online Training', date: '', startTime: '', duration: '', trainingFee: 0, meetingLink: '', contactDetails: '', status: 'Active' });
      setEditingSessionId(null);
      loadAll();
      Swal.fire('Saved!', 'Training session saved.', 'success');
    }
  };

  const handleDeleteSession = async (id) => {
    if (!window.confirm('Delete this training session?')) return;
    await fetch(`${API_URL}/api/training/admin/sessions/${id}`, { method: 'DELETE' });
    loadAll();
  };

  const handleUpdateBookingStatus = async () => {
    if (!selectedBooking) return;
    const res = await fetch(`${API_URL}/api/training/admin/bookings/${selectedBooking._id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingStatus: bStatus, certificateUrl: certUrl })
    });
    const data = await res.json();
    if (res.ok) {
      setSelectedBooking(data.booking);
      loadAll();
      Swal.fire('Updated!', 'Booking status updated.', 'success');
    }
  };

  const handleProcessRefund = async () => {
    if (!selectedBooking) return;
    const res = await fetch(`${API_URL}/api/training/admin/bookings/${selectedBooking._id}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        decision: refundDecision,
        refundAmount: refundDecision === 'PARTIALLY APPROVED' ? Number(partialAmount) : undefined,
        adminRemarks
      })
    });
    const data = await res.json();
    if (!res.ok) {
      Swal.fire('Refund Error', data.message || 'Failed to process refund.', 'error');
      return;
    }
    setSelectedBooking(data.booking);
    loadAll();
    Swal.fire('Refund Processed', `Decision: ${refundDecision}`, 'success');
  };

  const inputStyle = { width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' };
  const brandOrange = '#ea580c';

  return (
    <div style={{ padding: '16px', color: '#0f172a', textAlign: 'left' }}>
      <h2 style={{ margin: '0 0 14px', fontSize: '20px', fontWeight: 800 }}>Video & Training Management</h2>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '18px', flexWrap: 'wrap' }}>
        {[
          { id: 'videos', label: `Video Management (${videos.length})` },
          { id: 'sessions', label: `Training Sessions (${sessions.length})` },
          { id: 'bookings', label: `Booking & Refund Requests (${bookings.length})` }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: tab === t.id ? 'none' : '1px solid #cbd5e1',
              background: tab === t.id ? brandOrange : '#ffffff',
              color: tab === t.id ? '#ffffff' : '#0f172a',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: VIDEO MANAGEMENT */}
      {tab === 'videos' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px', alignItems: 'start' }}>
          <form onSubmit={handleSaveVideo} style={{ background: '#ffffff', padding: '18px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'grid', gap: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '16px' }}>{editingVideoId ? 'Edit Video' : 'Add Video'}</h3>
            <input required style={inputStyle} placeholder="Video Title *" value={vForm.title} onChange={(e) => setVForm({ ...vForm, title: e.target.value })} />
            <input required style={inputStyle} placeholder="Video URL (YouTube, Vimeo, MP4) *" value={vForm.videoUrl} onChange={(e) => setVForm({ ...vForm, videoUrl: e.target.value })} />
            <input required style={inputStyle} placeholder="Category *" value={vForm.category} onChange={(e) => setVForm({ ...vForm, category: e.target.value })} />
            <input style={inputStyle} placeholder="Duration (e.g. 12:30)" value={vForm.duration} onChange={(e) => setVForm({ ...vForm, duration: e.target.value })} />
            <input style={inputStyle} placeholder="Thumbnail URL (optional)" value={vForm.thumbnail} onChange={(e) => setVForm({ ...vForm, thumbnail: e.target.value })} />
            <textarea rows={2} style={inputStyle} placeholder="Description (optional)" value={vForm.description} onChange={(e) => setVForm({ ...vForm, description: e.target.value })} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <select style={inputStyle} value={vForm.isFree ? 'free' : 'paid'} onChange={(e) => setVForm({ ...vForm, isFree: e.target.value === 'free', price: e.target.value === 'free' ? 0 : vForm.price })}>
                <option value="free">Free</option>
                <option value="paid">Paid</option>
              </select>
              <select style={inputStyle} value={vForm.status} onChange={(e) => setVForm({ ...vForm, status: e.target.value })}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            {!vForm.isFree && (
              <input
                type="number"
                min="1"
                required
                style={inputStyle}
                placeholder="Video Price (₹) *"
                value={vForm.price || ''}
                onChange={(e) => setVForm({ ...vForm, price: Number(e.target.value) })}
              />
            )}
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" onClick={() => setPreviewVideoUrl(vForm.videoUrl)} style={{ flex: 1, padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 700, cursor: 'pointer' }}>
                Preview Embed
              </button>
              <button type="submit" style={{ flex: 1, padding: '9px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                {editingVideoId ? 'Update Video' : 'Save Video'}
              </button>
            </div>
            {previewVideoUrl && (() => {
              const p = parseVideoSource(previewVideoUrl);
              if (!p.supported) return <div style={{ color: '#b91c1c', fontSize: '12px' }}>{p.error}</div>;
              return p.type === 'direct' ? (
                <video controls src={p.embedUrl} style={{ width: '100%', borderRadius: '8px' }} />
              ) : (
                <iframe src={p.embedUrl} title="Admin Preview" style={{ width: '100%', height: '190px', border: 0, borderRadius: '8px' }} allowFullScreen />
              );
            })()}
          </form>

          <div style={{ background: '#ffffff', padding: '18px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'grid', gap: '10px' }}>
            {videos.map((v) => (
              <div key={v._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px', borderRadius: '8px', border: '1px solid #f1f5f9', gap: '10px' }}>
                <div>
                  <strong>{v.title}</strong>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>{v.category} • {v.isFree ? 'Free' : `Paid (₹${v.price || 0})`} • {v.status}</div>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button type="button" onClick={() => { setEditingVideoId(v._id); setVForm(v); }} style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', cursor: 'pointer' }}>Edit</button>
                  <button type="button" onClick={() => handleDeleteVideo(v._id)} style={{ padding: '4px 10px', borderRadius: '6px', border: 'none', background: '#fee2e2', color: '#b91c1c', cursor: 'pointer' }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: TRAINING SESSIONS */}
      {tab === 'sessions' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px', alignItems: 'start' }}>
          <form onSubmit={handleSaveSession} style={{ background: '#ffffff', padding: '22px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 4px 16px rgba(15,23,42,0.04)', display: 'grid', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                {editingSessionId ? 'Edit Training Session' : 'Create Training Session'}
              </h3>
              {editingSessionId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSessionId(null);
                    setSForm({ title: '', topic: '', category: '', description: '', trainingType: 'Online Training', date: '', startTime: '', duration: '', trainingFee: 0, meetingLink: '', contactDetails: '', status: 'Active' });
                  }}
                  style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Training Type *</label>
              <select style={{ ...inputStyle, background: '#f8fafc' }} value={sForm.trainingType} onChange={(e) => setSForm({ ...sForm, trainingType: e.target.value })}>
                <option value="Online Training">Online Training (Manual / Live Session)</option>
                <option value="YouTube Video Training">YouTube Video Training</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Training Title *</label>
              <input required style={{ ...inputStyle, background: '#f8fafc' }} placeholder="e.g. B2B Agent Training" value={sForm.title} onChange={(e) => setSForm({ ...sForm, title: e.target.value })} />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Topic</label>
              <input style={{ ...inputStyle, background: '#f8fafc' }} placeholder="e.g. PAN Card & AePS Onboarding" value={sForm.topic} onChange={(e) => setSForm({ ...sForm, topic: e.target.value })} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Training Date *</label>
                <input required type="date" style={{ ...inputStyle, background: '#f8fafc' }} value={sForm.date} onChange={(e) => setSForm({ ...sForm, date: e.target.value })} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Start Time *</label>
                <input required style={{ ...inputStyle, background: '#f8fafc' }} placeholder="e.g. 11:00 AM" value={sForm.startTime} onChange={(e) => setSForm({ ...sForm, startTime: e.target.value })} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Duration</label>
                <input style={{ ...inputStyle, background: '#f8fafc' }} placeholder="e.g. 2 Hours" value={sForm.duration} onChange={(e) => setSForm({ ...sForm, duration: e.target.value })} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Training Fee (₹ INR) *</label>
                <input required type="number" min="0" style={{ ...inputStyle, background: '#f8fafc' }} placeholder="e.g. 199" value={sForm.trainingFee} onChange={(e) => setSForm({ ...sForm, trainingFee: e.target.value === '' ? '' : Number(e.target.value) })} />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Google Meet / Zoom Link</label>
              <input style={{ ...inputStyle, background: '#f8fafc' }} placeholder="https://meet.google.com/..." value={sForm.meetingLink} onChange={(e) => setSForm({ ...sForm, meetingLink: e.target.value })} />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Contact Details</label>
              <input style={{ ...inputStyle, background: '#f8fafc' }} placeholder="Trainer Name / Support Mobile" value={sForm.contactDetails} onChange={(e) => setSForm({ ...sForm, contactDetails: e.target.value })} />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Description</label>
              <textarea rows={2} style={{ ...inputStyle, background: '#f8fafc' }} placeholder="Brief overview of what participants will learn..." value={sForm.description} onChange={(e) => setSForm({ ...sForm, description: e.target.value })} />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Session Status</label>
              <select style={{ ...inputStyle, background: '#f8fafc' }} value={sForm.status} onChange={(e) => setSForm({ ...sForm, status: e.target.value })}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <button type="submit" style={{ padding: '11px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #f97316, #ea580c)', color: '#fff', fontWeight: 700, fontSize: '13.5px', cursor: 'pointer', boxShadow: '0 2px 8px rgba(234,88,12,0.25)' }}>
              {editingSessionId ? 'Update Training Session' : 'Create Training Session'}
            </button>
          </form>

          <div style={{ background: '#ffffff', padding: '18px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'grid', gap: '10px' }}>
            {sessions.map((s) => (
              <div key={s._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px', borderRadius: '8px', border: '1px solid #f1f5f9', gap: '10px' }}>
                <div>
                  <strong>{s.title}</strong> — ₹{s.trainingFee}
                  <div style={{ fontSize: '12px', color: '#64748b' }}>{s.date} {s.startTime} • {s.status}</div>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button type="button" onClick={() => { setEditingSessionId(s._id); setSForm(s); }} style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', cursor: 'pointer' }}>Edit</button>
                  <button type="button" onClick={() => handleDeleteSession(s._id)} style={{ padding: '4px 10px', borderRadius: '6px', border: 'none', background: '#fee2e2', color: '#b91c1c', cursor: 'pointer' }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: BOOKING & REFUND REQUESTS */}
      {tab === 'bookings' && (
        <div style={{ display: 'grid', gridTemplateColumns: selectedBooking ? '1.2fr 1fr' : '1fr', gap: '16px', alignItems: 'start' }}>
          <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0f172a' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '10px' }}>Booking ID</th>
                  <th style={{ padding: '10px' }}>Retailer</th>
                  <th style={{ padding: '10px' }}>Training</th>
                  <th style={{ padding: '10px' }}>Paid</th>
                  <th style={{ padding: '10px' }}>Status</th>
                  <th style={{ padding: '10px' }}>Refund</th>
                  <th style={{ padding: '10px' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b._id} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'left' }}>
                    <td style={{ padding: '10px', fontWeight: 700, whiteSpace: 'nowrap' }}>{b.bookingId}</td>
                    <td style={{ padding: '10px', whiteSpace: 'nowrap' }}>{b.retailerName}</td>
                    <td style={{ padding: '10px' }}>{b.trainingTitle}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>₹{b.amountPaid}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{b.bookingStatus}</td>
                    <td style={{ padding: '10px', whiteSpace: 'nowrap' }}>{b.refundDecision}</td>
                    <td style={{ padding: '10px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBooking(b);
                          setBStatus(b.bookingStatus);
                          setCertUrl(b.certificateUrl || '');
                          setRefundDecision('REJECT');
                          setPartialAmount('');
                          setAdminRemarks(b.adminRemarks || '');
                        }}
                        style={{ padding: '5px 10px', borderRadius: '6px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selectedBooking && (
            <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '16px', display: 'grid', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{selectedBooking.bookingId}</strong>
                <button type="button" onClick={() => setSelectedBooking(null)} style={{ border: 'none', background: 'transparent', fontSize: '18px', cursor: 'pointer' }}>×</button>
              </div>
              <div style={{ fontSize: '13px', color: '#334155' }}>
                <div><strong>Retailer:</strong> {selectedBooking.retailerName} ({selectedBooking.retailerMobile})</div>
                <div><strong>Original Amount Paid:</strong> ₹{selectedBooking.amountPaid} ({selectedBooking.paymentReference})</div>
              </div>

              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Booking Status</label>
                <select style={{ ...inputStyle, marginBottom: '8px' }} value={bStatus} onChange={(e) => setBStatus(e.target.value)}>
                  <option value="Pending">Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
                <input style={{ ...inputStyle, marginBottom: '8px' }} placeholder="Certificate URL (optional)" value={certUrl} onChange={(e) => setCertUrl(e.target.value)} />
                <button type="button" onClick={handleUpdateBookingStatus} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: 'none', background: '#0f172a', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                  Update Booking Status
                </button>
              </div>

              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px' }}>
                <strong style={{ display: 'block', fontSize: '13.5px', marginBottom: '6px', color: brandOrange }}>Refund Decision</strong>
                {selectedBooking.refundDecision !== 'None' ? (
                  <div style={{ fontSize: '13px', background: '#fff7ed', padding: '10px', borderRadius: '8px' }}>
                    <div><strong>Decision:</strong> {selectedBooking.refundDecision}</div>
                    <div><strong>Refunded:</strong> ₹{selectedBooking.approvedRefundAmount} | <strong>Retained:</strong> ₹{selectedBooking.retainedAmount}</div>
                    <div><strong>Status:</strong> {selectedBooking.refundStatus}</div>
                    {selectedBooking.refundReference && <div><strong>Ref:</strong> {selectedBooking.refundReference}</div>}
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: '8px' }}>
                    <select style={inputStyle} value={refundDecision} onChange={(e) => setRefundDecision(e.target.value)}>
                      <option value="REJECT">REJECT (Refund ₹0)</option>
                      <option value="FULLY APPROVED">FULLY APPROVED (Refund ₹{selectedBooking.amountPaid})</option>
                      <option value="PARTIALLY APPROVED">PARTIALLY APPROVED (Custom Amount)</option>
                    </select>
                    {refundDecision === 'PARTIALLY APPROVED' && (
                      <div>
                        <input
                          type="number"
                          min="1"
                          max={Math.max(1, selectedBooking.amountPaid - 1)}
                          style={inputStyle}
                          placeholder={`Enter refund amount (< ₹${selectedBooking.amountPaid})`}
                          value={partialAmount}
                          onChange={(e) => setPartialAmount(e.target.value)}
                        />
                        {partialAmount > 0 && (
                          <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
                            Returned: ₹{partialAmount} | Retained: ₹{Math.max(0, selectedBooking.amountPaid - Number(partialAmount))}
                          </div>
                        )}
                      </div>
                    )}
                    <textarea rows={2} style={inputStyle} placeholder="Admin remarks..." value={adminRemarks} onChange={(e) => setAdminRemarks(e.target.value)} />
                    <button type="button" onClick={handleProcessRefund} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                      Submit Refund Decision
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminTrainingManager;
