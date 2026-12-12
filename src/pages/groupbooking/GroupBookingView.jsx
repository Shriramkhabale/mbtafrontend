import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const CATEGORIES = [
  { id: 'Bus', label: 'Bus Group Booking', icon: '🚌' },
  { id: 'Flight', label: 'Flight Group Booking', icon: '✈️' },
  { id: 'Train', label: 'Train Group Booking', icon: '🚆' },
];

const STATUS_BADGE = {
  Pending: { bg: '#FEF3C7', color: '#92400E' },
  'In Process': { bg: '#DBEAFE', color: '#1E40AF' },
  Quoted: { bg: '#EDE9FE', color: '#5B21B6' },
  'Awaiting Payment': { bg: '#FFEDD5', color: '#9A3412' },
  Confirmed: { bg: '#D1FAE5', color: '#065F46' },
  Completed: { bg: '#DCFCE7', color: '#166534' },
  Closed: { bg: '#F3F4F6', color: '#374151' },
};

const getAuthHeaders = () => {
  const token = localStorage.getItem('sessionToken') || '';
  const userStr = localStorage.getItem('user');
  let userId = '';
  try {
    userId = userStr ? JSON.parse(userStr)?.userId || '' : '';
  } catch {
    userId = '';
  }
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (userId) headers['x-user-id'] = userId;
  return headers;
};

const resolveFileUrl = (path) => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path}`;
};

export default function GroupBookingView() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('new'); // 'new' | 'requests'
  const [bookingType, setBookingType] = useState('Bus');
  const [tripType, setTripType] = useState('One Way');
  const [fromCity, setFromCity] = useState('');
  const [toCity, setToCity] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [passengers, setPassengers] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [groupName, setGroupName] = useState('');
  const [requirementDetails, setRequirementDetails] = useState('');
  const [attachment, setAttachment] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [requests, setRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [defaultServiceFee, setDefaultServiceFee] = useState(0);

  const fetchMyRequests = useCallback(async () => {
    setLoadingRequests(true);
    try {
      const res = await fetch(`${API_BASE}/api/group-bookings/my-requests`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        setRequests(data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch group booking requests:', err);
    } finally {
      setLoadingRequests(false);
    }
  }, []);

  useEffect(() => {
    fetchMyRequests();
    fetch(`${API_BASE}/api/group-bookings/config`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.data) setDefaultServiceFee(Number(d.data.defaultServiceFee || 0));
      })
      .catch(() => {});
  }, [fetchMyRequests]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setAttachment(null);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'Attachment size must be 10 MB or less.' });
      e.target.value = '';
      return;
    }
    setMessage({ type: '', text: '' });
    setAttachment(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (!fromCity.trim() || !toCity.trim() || !travelDate || !passengers || !contactPerson.trim() || !mobileNumber.trim()) {
      setMessage({ type: 'error', text: 'Please fill all required fields.' });
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('bookingType', bookingType);
      formData.append('tripType', tripType);
      formData.append('fromCity', fromCity.trim());
      formData.append('toCity', toCity.trim());
      formData.append('travelDate', travelDate);
      formData.append('returnDate', tripType !== 'One Way' ? returnDate : '');
      formData.append('passengers', passengers);
      formData.append('contactPerson', contactPerson.trim());
      formData.append('mobileNumber', mobileNumber.trim());
      formData.append('groupName', groupName.trim());
      formData.append('requirementDetails', requirementDetails.trim());
      if (attachment) {
        formData.append('attachment', attachment);
      }

      const res = await fetch(`${API_BASE}/api/group-bookings/submit`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setMessage({ type: 'error', text: data.message || 'Failed to submit request.' });
      } else {
        setMessage({ type: 'success', text: data.message });
        setFromCity('');
        setToCity('');
        setTravelDate('');
        setReturnDate('');
        setPassengers('');
        setContactPerson('');
        setMobileNumber('');
        setGroupName('');
        setRequirementDetails('');
        setAttachment(null);
        fetchMyRequests();
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Network error while submitting request.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRespondQuote = async (id, action) => {
    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/group-bookings/${id}/respond-quote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (data.success) {
        setSelectedRequest(data.data);
        fetchMyRequests();
        setMessage({ type: 'success', text: data.message });
      } else {
        setMessage({ type: 'error', text: data.message || 'Action failed.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error while responding to quotation.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handlePayNow = async (id) => {
    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/group-bookings/${id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      });
      const data = await res.json();
      if (data.success) {
        setSelectedRequest(data.data);
        fetchMyRequests();
        setMessage({ type: 'success', text: data.message });
      } else {
        setMessage({ type: 'error', text: data.message || 'Payment failed.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error during payment.' });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1150px', margin: '0 auto', maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '14px',
          padding: '20px 24px',
          border: '1px solid #E5E7EB',
          marginBottom: '20px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '22px', color: '#0F172A', fontWeight: 700 }}>
            Group Booking Request
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748B' }}>
            Submit bulk Bus, Flight, or Train group travel requests. No payment is deducted at submission.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setActiveSection('new')}
            style={{
              padding: '9px 16px',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '13px',
              background: activeSection === 'new' ? '#F97316' : '#F1F5F9',
              color: activeSection === 'new' ? '#FFFFFF' : '#334155',
            }}
          >
            + New Request
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveSection('requests');
              fetchMyRequests();
            }}
            style={{
              padding: '9px 16px',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '13px',
              background: activeSection === 'requests' ? '#F97316' : '#F1F5F9',
              color: activeSection === 'requests' ? '#FFFFFF' : '#334155',
            }}
          >
            My Requests ({requests.length})
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            style={{
              padding: '9px 16px',
              borderRadius: '8px',
              border: '1px solid #E2E8F0',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '13px',
              background: '#FFFFFF',
              color: '#334155',
            }}
          >
            ← Back to Dashboard
          </button>
        </div>
      </div>

      {message.text && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            marginBottom: '16px',
            fontSize: '14px',
            fontWeight: 500,
            background: message.type === 'success' ? '#ECFDF5' : '#FEF2F2',
            color: message.type === 'success' ? '#065F46' : '#991B1B',
            border: `1px solid ${message.type === 'success' ? '#A7F3D0' : '#FECACA'}`,
          }}
        >
          {message.text}
        </div>
      )}

      {activeSection === 'new' ? (
        <div
          style={{
            background: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E2E8F0',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)',
            overflow: 'hidden',
          }}
        >
          {/* Attractive Blue Gradient Banner */}
          <div
            style={{
              background: 'linear-gradient(135deg, #0A4BB5 0%, #1D4ED8 60%, #1E3A8A 100%)',
              padding: '20px 26px',
              color: '#FFFFFF',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '12px',
                  background: 'rgba(255,255,255,0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '22px',
                }}
              >
                👥
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: '#FFFFFF' }}>
                  Group Booking Request
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: 'rgba(255,255,255,0.88)' }}>
                  Send your group travel requirement. Our team will share the best options &amp; price.
                </p>
              </div>
            </div>
            <div style={{ fontSize: '26px', letterSpacing: '6px', opacity: 0.9 }}>
              🚌 ✈️ 🚆
            </div>
          </div>

          <div style={{ padding: '24px' }}>
            {/* Category Tabs */}
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '22px' }}>
              {CATEGORIES.map((cat) => {
                const isActive = bookingType === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setBookingType(cat.id)}
                    style={{
                      flex: '1 1 180px',
                      padding: '11px 18px',
                      borderRadius: '10px',
                      border: isActive ? 'none' : '1px solid #CBD5E1',
                      background: isActive ? 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)' : '#FFFFFF',
                      color: isActive ? '#FFFFFF' : '#1E293B',
                      fontWeight: 700,
                      fontSize: '14px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      boxShadow: isActive ? '0 4px 12px rgba(249, 115, 22, 0.28)' : 'none',
                    }}
                  >
                    <span>{cat.icon}</span>
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit}>
              {/* Trip Type Radio Row */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap', marginBottom: '16px', paddingBottom: '14px', borderBottom: '1px solid #F1F5F9' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B', minWidth: '130px' }}>
                  🚌 Trip Type <span style={{ color: '#EF4444' }}>*</span>
                </span>
                <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                  {['One Way', 'Round Trip', 'Multi-City'].map((t) => (
                    <label key={t} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="tripType"
                        value={t}
                        checked={tripType === t}
                        onChange={(e) => setTripType(e.target.value)}
                        style={{ accentColor: '#F97316' }}
                      />
                      {t}
                    </label>
                  ))}
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: '16px',
                }}
              >
                <div>
                  <label style={labelStyle}>📍 From (Departure City) <span style={{ color: '#EF4444' }}>*</span></label>
                  <input
                    type="text"
                    value={fromCity}
                    onChange={(e) => setFromCity(e.target.value)}
                    placeholder="Enter departure city"
                    required
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>⇄ To (Destination City) <span style={{ color: '#EF4444' }}>*</span></label>
                  <input
                    type="text"
                    value={toCity}
                    onChange={(e) => setToCity(e.target.value)}
                    placeholder="Enter destination city"
                    required
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>📅 Travel Date <span style={{ color: '#EF4444' }}>*</span></label>
                  <input
                    type="date"
                    value={travelDate}
                    onChange={(e) => setTravelDate(e.target.value)}
                    required
                    style={inputStyle}
                  />
                </div>
                {tripType !== 'One Way' && (
                  <div>
                    <label style={labelStyle}>📅 Return Date</label>
                    <input
                      type="date"
                      value={returnDate}
                      onChange={(e) => setReturnDate(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                )}
                <div>
                  <label style={labelStyle}>👥 No. of Passengers <span style={{ color: '#EF4444' }}>*</span></label>
                  <input
                    type="number"
                    min="1"
                    value={passengers}
                    onChange={(e) => setPassengers(e.target.value)}
                    placeholder="e.g. 25"
                    required
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>👤 Contact Person <span style={{ color: '#EF4444' }}>*</span></label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="Enter name"
                    required
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>📞 Mobile No. <span style={{ color: '#EF4444' }}>*</span></label>
                  <input
                    type="tel"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="Enter 10-digit mobile number"
                    required
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>🏢 Organization / Group Name</label>
                  <input
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="e.g. School, Office, Club, Tour Group"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div style={{ marginTop: '16px' }}>
                <label style={labelStyle}>📄 Requirement Details</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={requirementDetails}
                  onChange={(e) => setRequirementDetails(e.target.value)}
                  placeholder="Enter details (e.g. preferred timing, travel class, baggage, special request, etc.)"
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
                <div style={{ textAlign: 'right', fontSize: '11px', color: '#64748B', marginTop: '4px' }}>
                  {requirementDetails.length} / 500
                </div>
              </div>

              {/* Attach File */}
              <div style={{ marginTop: '12px' }}>
                <label style={labelStyle}>📎 Attach File (Optional — PDF, Excel, JPG, PNG, Max 10 MB)</label>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    padding: '14px',
                    borderRadius: '10px',
                    border: '1.5px dashed #CBD5E1',
                    background: '#F8FAFC',
                    cursor: 'pointer',
                    fontSize: '13px',
                    color: '#475569',
                  }}
                >
                  <span>☁️</span>
                  <span>
                    {attachment ? (
                      <strong>{attachment.name}</strong>
                    ) : (
                      <>
                        Drag &amp; drop or <strong style={{ color: '#EA580C' }}>Choose File</strong> (PDF, XLS, XLSX, JPG, PNG)
                      </>
                    )}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.xls,.xlsx,.jpg,.jpeg,.png"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>

              {/* Highlighted Pay Service Fee Info Box */}
              <div
                style={{
                  marginTop: '16px',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>
                  <span>💳</span>
                  <span>Pay Service Fee <span style={{ color: '#EF4444' }}>*</span></span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>Amount (Dynamic):</span>
                  <span
                    style={{
                      padding: '5px 14px',
                      borderRadius: '7px',
                      border: '1px solid #CBD5E1',
                      background: '#FFFFFF',
                      fontWeight: 700,
                      fontSize: '13px',
                      color: '#0F172A',
                    }}
                  >
                    ₹ {defaultServiceFee}
                  </span>
                </div>
              </div>

              <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center' }}>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    padding: '12px 32px',
                    borderRadius: '10px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '15px',
                    cursor: submitting ? 'not-allowed' : 'pointer',
                    opacity: submitting ? 0.7 : 1,
                    boxShadow: '0 4px 14px rgba(249, 115, 22, 0.3)',
                  }}
                >
                  {submitting ? 'Submitting...' : '✈ Submit Group Booking Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : (
        <div
          style={{
            background: '#FFFFFF',
            borderRadius: '14px',
            padding: '20px',
            border: '1px solid #E5E7EB',
            overflowX: 'auto',
          }}
        >
          {loadingRequests ? (
            <p style={{ textAlign: 'center', color: '#64748B', padding: '24px' }}>Loading your requests...</p>
          ) : requests.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#64748B', padding: '24px' }}>
              No group booking requests submitted yet.
            </p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', textAlign: 'left', color: '#475569' }}>
                  <th style={thStyle}>Request ID</th>
                  <th style={thStyle}>Category</th>
                  <th style={thStyle}>Journey Details</th>
                  <th style={thStyle}>Travel Date</th>
                  <th style={thStyle}>Passengers</th>
                  <th style={thStyle}>Quoted Fare</th>
                  <th style={thStyle}>Service Fee</th>
                  <th style={thStyle}>Final Payable</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Action</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => {
                  const badge = STATUS_BADGE[r.requestStatus] || STATUS_BADGE.Pending;
                  return (
                    <tr key={r._id} style={{ borderTop: '1px solid #E2E8F0' }}>
                      <td style={tdStyle}><strong>{r.requestId}</strong></td>
                      <td style={tdStyle}>{r.bookingType}</td>
                      <td style={tdStyle}>{r.fromCity} → {r.toCity} ({r.tripType})</td>
                      <td style={tdStyle}>{r.travelDate}</td>
                      <td style={tdStyle}>{r.passengers}</td>
                      <td style={tdStyle}>₹{Number(r.bookingFare || 0).toFixed(2)}</td>
                      <td style={tdStyle}>₹{Number(r.serviceFee || 0).toFixed(2)}</td>
                      <td style={tdStyle}><strong>₹{Number(r.finalPayableAmount || 0).toFixed(2)}</strong></td>
                      <td style={tdStyle}>
                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: '999px',
                            fontSize: '12px',
                            fontWeight: 600,
                            background: badge.bg,
                            color: badge.color,
                          }}
                        >
                          {r.requestStatus}
                        </span>
                      </td>
                      <td style={tdStyle}>
                        <button
                          type="button"
                          onClick={() => setSelectedRequest(r)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            border: '1px solid #F97316',
                            background: '#FFF7ED',
                            color: '#C2410C',
                            fontWeight: 600,
                            fontSize: '12px',
                            cursor: 'pointer',
                          }}
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {selectedRequest && (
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
              borderRadius: '14px',
              maxWidth: '640px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '24px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', color: '#0F172A' }}>
                Request Details — {selectedRequest.requestId}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                style={{ border: 'none', background: 'transparent', fontSize: '20px', cursor: 'pointer' }}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '13px', marginBottom: '16px' }}>
              <div><strong>Category:</strong> {selectedRequest.bookingType} ({selectedRequest.tripType})</div>
              <div><strong>Status:</strong> {selectedRequest.requestStatus}</div>
              <div><strong>Route:</strong> {selectedRequest.fromCity} → {selectedRequest.toCity}</div>
              <div><strong>Travel Date:</strong> {selectedRequest.travelDate}</div>
              {selectedRequest.returnDate && <div><strong>Return Date:</strong> {selectedRequest.returnDate}</div>}
              <div><strong>Passengers:</strong> {selectedRequest.passengers}</div>
              <div><strong>Contact:</strong> {selectedRequest.contactPerson} ({selectedRequest.mobileNumber})</div>
              {selectedRequest.groupName && <div><strong>Group:</strong> {selectedRequest.groupName}</div>}
            </div>

            {selectedRequest.requirementDetails && (
              <div style={{ background: '#F8FAFC', padding: '10px 12px', borderRadius: '8px', fontSize: '13px', marginBottom: '14px' }}>
                <strong>Requirement Details:</strong> {selectedRequest.requirementDetails}
              </div>
            )}

            {selectedRequest.adminRemarks && (
              <div style={{ background: '#FFFBEB', padding: '10px 12px', borderRadius: '8px', fontSize: '13px', marginBottom: '14px' }}>
                <strong>Admin Remarks:</strong> {selectedRequest.adminRemarks}
              </div>
            )}

            {(selectedRequest.bookingFare > 0 || selectedRequest.requestStatus === 'Quoted' || selectedRequest.quotationAccepted) && (
              <div style={{ border: '1px solid #E2E8F0', borderRadius: '10px', padding: '14px', marginBottom: '16px', fontSize: '13px' }}>
                <div style={{ fontWeight: 700, marginBottom: '8px', color: '#0F172A' }}>Quotation Breakdown</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span>Booking Fare</span>
                  <span>₹{Number(selectedRequest.bookingFare || 0).toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span>MB Mitra Service Fee</span>
                  <span>₹{Number(selectedRequest.serviceFee || 0).toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #E2E8F0', paddingTop: '6px', fontWeight: 700 }}>
                  <span>Final Payable Amount</span>
                  <span>₹{Number(selectedRequest.finalPayableAmount || 0).toFixed(2)}</span>
                </div>
                {selectedRequest.quotationValidity && (
                  <div style={{ marginTop: '6px', color: '#64748B', fontSize: '12px' }}>
                    Valid Until: {selectedRequest.quotationValidity}
                  </div>
                )}
              </div>
            )}

            {selectedRequest.requestStatus === 'Quoted' && (
              <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleRespondQuote(selectedRequest._id, 'accept')}
                  style={{
                    flex: 1,
                    padding: '10px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#16A34A',
                    color: '#FFFFFF',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Accept Quotation
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleRespondQuote(selectedRequest._id, 'reject')}
                  style={{
                    flex: 1,
                    padding: '10px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#DC2626',
                    color: '#FFFFFF',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Reject Quotation
                </button>
              </div>
            )}

            {selectedRequest.quotationAccepted &&
              selectedRequest.requestStatus === 'Awaiting Payment' &&
              selectedRequest.paymentStatus !== 'Paid' && (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handlePayNow(selectedRequest._id)}
                  style={{
                    width: '100%',
                    padding: '11px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#F97316',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '14px',
                    cursor: 'pointer',
                    marginBottom: '16px',
                  }}
                >
                  {actionLoading
                    ? 'Processing Payment...'
                    : `Pay ₹${Number(selectedRequest.finalPayableAmount || 0).toFixed(2)} via MB Mitra Wallet`}
                </button>
              )}

            {(selectedRequest.pnrDetails || selectedRequest.ticketPath) && (
              <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '10px', padding: '12px', fontSize: '13px' }}>
                <div style={{ fontWeight: 700, color: '#065F46', marginBottom: '4px' }}>Confirmed Ticket & PNR</div>
                {selectedRequest.pnrDetails && <div><strong>PNR / Details:</strong> {selectedRequest.pnrDetails}</div>}
                {selectedRequest.ticketPath && (
                  <div style={{ marginTop: '6px' }}>
                    <a
                      href={resolveFileUrl(selectedRequest.ticketPath)}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: '#047857', fontWeight: 600, textDecoration: 'underline' }}
                    >
                      Download Ticket ({selectedRequest.ticketName || 'Ticket'})
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '12px',
  fontWeight: 600,
  color: '#334155',
  marginBottom: '6px',
};

const inputStyle = {
  width: '100%',
  padding: '9px 12px',
  borderRadius: '8px',
  border: '1px solid #CBD5E1',
  fontSize: '13px',
  boxSizing: 'border-box',
};

const thStyle = {
  padding: '10px 12px',
  fontWeight: 600,
  whiteSpace: 'nowrap',
};

const tdStyle = {
  padding: '10px 12px',
  verticalAlign: 'middle',
};
