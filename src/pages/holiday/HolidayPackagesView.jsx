import React, { useState, useEffect, useCallback } from 'react';

import { useNavigate, useLocation } from 'react-router-dom';

import { useNavigate } from 'react-router-dom';

import { API_URL } from '../../utils/apiClient';

const API_BASE = API_URL;
const CATEGORIES = ['All', 'Umrah', 'Hajj', 'International Tours', 'Domestic Tours'];

const STATUS_COLORS = {
  New: { bg: '#DBEAFE', color: '#1E40AF' },
  'In Review': { bg: '#FEF3C7', color: '#92400E' },
  Contacted: { bg: '#EDE9FE', color: '#5B21B6' },
  Approved: { bg: '#D1FAE5', color: '#065F46' },
  Rejected: { bg: '#FEE2E2', color: '#991B1B' },
  Confirmed: { bg: '#DCFCE7', color: '#166534' },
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

const resolveImg = (path) => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path}`;
};

export default function HolidayPackagesView() {
  const navigate = useNavigate();
  const location = useLocation();
  const [viewMode, setViewMode] = useState('packages'); // 'packages' | 'enquiries'
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(false);

  const [selectedDestination, setSelectedDestination] = useState(null);
  const [selectedPkg, setSelectedPkg] = useState(null);
  const [activeDetailTab, setActiveDetailTab] = useState('overview');
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  // Show Interest Modal
  const [interestPkg, setInterestPkg] = useState(null);
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [members, setMembers] = useState('2');
  const [preferredMonth, setPreferredMonth] = useState('');
  const [requirements, setRequirements] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // My Enquiries
  const [enquiries, setEnquiries] = useState([]);
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);

  const fetchPackages = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'All') params.set('category', category);
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`${API_BASE}/api/holiday-packages/packages?${params.toString()}`);
      const data = await res.json();
      if (data.success) setPackages(data.data || []);
    } catch (err) {
      console.error('Fetch holiday packages error:', err);
    } finally {
      setLoading(false);
    }
  }, [category, search]);

  const fetchMyEnquiries = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/holiday-packages/my-enquiries`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) setEnquiries(data.data || []);
    } catch (err) {
      console.error('Fetch enquiries error:', err);
    }
  }, []);

  useEffect(() => {
    fetchPackages();
  }, [fetchPackages]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const pkgId = params.get('pkg');
    if (pkgId && packages.length > 0) {
      const found = packages.find((p) => p._id === pkgId);
      if (found) {
        setSelectedDestination(found.destination || 'Other');
        setSelectedPkg(found);
        setActiveDetailTab('overview');
        setActiveImageIdx(0);
      }
    }
  }, [location.search, packages]);

  useEffect(() => {
    fetchMyEnquiries();
  }, [fetchMyEnquiries]);

  const openDetails = (pkg) => {
    setSelectedPkg(pkg);
    setActiveDetailTab('overview');
    setActiveImageIdx(0);
  };

  const openInterestModal = (pkg) => {
    setInterestPkg(pkg);
    setMsg({ type: '', text: '' });
  };

  const handleSubmitInterest = async (e) => {
    e.preventDefault();
    if (!interestPkg) return;
    setSubmitting(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE}/api/holiday-packages/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          packageId: interestPkg._id,
          fullName,
          mobileNumber,
          members: Number(members),
          preferredMonth,
          requirements,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMsg({ type: 'success', text: data.message });
        setFullName('');
        setMobileNumber('');
        setMembers('2');
        setPreferredMonth('');
        setRequirements('');
        fetchMyEnquiries();
        setTimeout(() => {
          setInterestPkg(null);
        }, 1800);
      } else {
        setMsg({ type: 'error', text: data.message || 'Failed to submit enquiry.' });
      }
    } catch {
      setMsg({ type: 'error', text: 'Network error while submitting enquiry.' });
    } finally {
      setSubmitting(false);
    }
  };

  const allImagesForPkg = (pkg) => {
    if (!pkg) return [];
    return [pkg.coverImage, ...(pkg.galleryImages || [])].filter(Boolean);
  };

  return (
    <div style={{ padding: '20px', width: '100%', boxSizing: 'border-box', maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>
      {/* Header */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0A4BB5 0%, #1D4ED8 60%, #1E3A8A 100%)',
          borderRadius: '14px',
          padding: '20px 24px',
          color: '#FFFFFF',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '18px',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#FFFFFF' }}>
            🌴 Holiday Packages
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'rgba(255,255,255,0.88)' }}>
            Explore Umrah, Hajj, International &amp; Domestic tour packages and submit enquiries.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              setViewMode('packages');
              setSelectedPkg(null);
              setSelectedDestination(null);
            }}
            style={{
              padding: '9px 16px',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '13px',
              background: viewMode === 'packages' ? '#F97316' : 'rgba(255,255,255,0.16)',
              color: '#FFFFFF',
            }}
          >
            Browse Packages
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('enquiries');
              setSelectedPkg(null);
              setSelectedDestination(null);
              fetchMyEnquiries();
            }}
            style={{
              padding: '9px 16px',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '13px',
              background: viewMode === 'enquiries' ? '#F97316' : 'rgba(255,255,255,0.16)',
              color: '#FFFFFF',
            }}
          >
            My Holiday Enquiries ({enquiries.length})
          </button>
          <button
            type="button"
            onClick={() => {
              if (selectedPkg) setSelectedPkg(null);
              else if (selectedDestination) setSelectedDestination(null);
              else navigate(-1);
            }}
            style={{
              padding: '9px 14px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.4)',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '13px',
              background: 'transparent',
              color: '#FFFFFF',
            }}
          >
            {selectedPkg ? '← Back to Packages' : selectedDestination ? '← Back to Destinations' : '← Back to Dashboard'}
          </button>
        </div>
      </div>

      {viewMode === 'enquiries' ? (
        <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '20px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
          <h3 style={{ margin: '0 0 14px', fontSize: '17px', color: '#0F172A' }}>My Holiday Enquiries</h3>
          {enquiries.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#64748B', padding: '24px' }}>No holiday enquiries submitted yet.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', textAlign: 'left', color: '#475569' }}>
                  <th style={thStyle}>Request ID</th>
                  <th style={thStyle}>Package Name</th>
                  <th style={thStyle}>Submission Date</th>
                  <th style={thStyle}>Members</th>
                  <th style={thStyle}>Preferred Month</th>
                  <th style={thStyle}>Latest Status</th>
                  <th style={thStyle}>Latest Admin Remarks</th>
                  <th style={thStyle}>Action</th>
                </tr>
              </thead>
              <tbody>
                {enquiries.map((eq) => {
                  const badge = STATUS_COLORS[eq.status] || STATUS_COLORS.New;
                  return (
                    <tr key={eq._id} style={{ borderTop: '1px solid #E2E8F0' }}>
                      <td style={tdStyle}><strong>{eq.requestId}</strong></td>
                      <td style={tdStyle}>{eq.packageName}</td>
                      <td style={tdStyle}>{new Date(eq.createdAt).toLocaleDateString('en-GB')}</td>
                      <td style={tdStyle}>{eq.members}</td>
                      <td style={tdStyle}>{eq.preferredMonth}</td>
                      <td style={tdStyle}>
                        <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 600, background: badge.bg, color: badge.color }}>
                          {eq.status}
                        </span>
                      </td>
                      <td style={tdStyle}>{eq.latestRemarks || '—'}</td>
                      <td style={tdStyle}>
                        <button
                          type="button"
                          onClick={() => setSelectedEnquiry(eq)}
                          style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #F97316', background: '#FFF7ED', color: '#C2410C', fontWeight: 600, fontSize: '12px', cursor: 'pointer' }}
                        >
                          View History
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : selectedPkg ? (
        /* LEVEL 3: PACKAGE DETAILS PAGE (Reference Screenshot 4) */
        <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '22px', border: '1px solid #E2E8F0' }}>
          {(() => {
            const imgs = allImagesForPkg(selectedPkg);
            const mainImg = imgs[activeImageIdx] || imgs[0] || '';
            const sideImgs = imgs.slice(1, 5);
            return (
              <div>
                {/* Hero Image Collage */}
                <div style={{ display: 'grid', gridTemplateColumns: sideImgs.length > 0 ? '2fr 1.2fr' : '1fr', gap: '10px', marginBottom: '20px' }}>
                  <div style={{ position: 'relative', borderRadius: '12px', overflow: 'hidden', height: '300px', background: '#0F172A' }}>
                    {mainImg ? (
                      <img src={resolveImg(mainImg)} alt={selectedPkg.title} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.88 }} />
                    ) : (
                      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>No Image</div>
                    )}
                    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(15,23,42,0.85) 0%, transparent 60%)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '20px', color: '#FFFFFF' }}>
                      <span style={{ alignSelf: 'flex-start', padding: '3px 10px', borderRadius: '999px', background: '#F97316', color: '#FFFFFF', fontSize: '11px', fontWeight: 700, marginBottom: '6px' }}>
                        {selectedPkg.category}
                      </span>
                      <h2 style={{ margin: '0 0 4px', fontSize: '24px', fontWeight: 800, color: '#FFFFFF' }}>{selectedPkg.title}</h2>
                      <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.9)' }}>
                        📍 {selectedPkg.destination} &nbsp;&nbsp;|&nbsp;&nbsp; ⏱ {selectedPkg.duration}
                      </div>
                    </div>
                  </div>
                  {sideImgs.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', height: '300px' }}>
                      {sideImgs.map((img, i) => (
                        <div
                          key={i}
                          onClick={() => setActiveImageIdx(i + 1)}
                          style={{ borderRadius: '10px', overflow: 'hidden', cursor: 'pointer', position: 'relative', background: '#F1F5F9' }}
                        >
                          <img src={resolveImg(img)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          {i === sideImgs.length - 1 && imgs.length > 5 && (
                            <div style={{ position: 'absolute', inset: 0, background: 'rgba(15,23,42,0.55)', color: '#FFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700 }}>
                              📷 View Gallery ({imgs.length})
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tabs + Right Price Sidebar */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', alignItems: 'start' }}>
                  <div style={{ gridColumn: 'span 2' }}>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderBottom: '1px solid #E2E8F0', paddingBottom: '12px', marginBottom: '16px' }}>
                      {[
                        { id: 'overview', label: 'Overview' },
                        { id: 'itinerary', label: 'Itinerary' },
                        { id: 'inc_exc', label: 'Inclusion & Exclusion' },
                        { id: 'terms', label: 'Terms & Conditions' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setActiveDetailTab(t.id)}
                          style={{
                            padding: '7px 16px',
                            borderRadius: '999px',
                            border: 'none',
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: '13px',
                            background: activeDetailTab === t.id ? '#0A4BB5' : '#F1F5F9',
                            color: activeDetailTab === t.id ? '#FFFFFF' : '#334155',
                          }}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    {activeDetailTab === 'overview' && (
                      <div style={{ background: '#F8FAFC', padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                        <h4 style={{ margin: '0 0 8px', color: '#0F172A' }}>Package Overview</h4>
                        <p style={{ margin: 0, fontSize: '14px', color: '#334155', lineHeight: 1.65 }}>
                          {selectedPkg.description || 'No description provided.'}
                        </p>
                      </div>
                    )}

                    {activeDetailTab === 'itinerary' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {selectedPkg.itinerary && selectedPkg.itinerary.length > 0 ? (
                          selectedPkg.itinerary.map((item, idx) => (
                            <div key={idx} style={{ background: '#F8FAFC', padding: '12px 16px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                              <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '14px' }}>
                                Day {item.day}: {item.title}
                              </div>
                              {item.details && <div style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>{item.details}</div>}
                            </div>
                          ))
                        ) : (
                          <p style={{ color: '#64748B', fontSize: '13px' }}>Itinerary not added for this package.</p>
                        )}
                      </div>
                    )}

                    {activeDetailTab === 'inc_exc' && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                        <div style={{ background: '#ECFDF5', padding: '14px', borderRadius: '10px', border: '1px solid #A7F3D0' }}>
                          <h4 style={{ margin: '0 0 8px', color: '#065F46' }}>✅ Inclusions</h4>
                          {selectedPkg.inclusions?.length > 0 ? (
                            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: '#065F46' }}>
                              {selectedPkg.inclusions.map((inc, i) => <li key={i}>{inc}</li>)}
                            </ul>
                          ) : <span style={{ fontSize: '12.5px', color: '#065F46' }}>Not specified</span>}
                        </div>
                        <div style={{ background: '#FEF2F2', padding: '14px', borderRadius: '10px', border: '1px solid #FECACA' }}>
                          <h4 style={{ margin: '0 0 8px', color: '#991B1B' }}>❌ Exclusions</h4>
                          {selectedPkg.exclusions?.length > 0 ? (
                            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: '#991B1B' }}>
                              {selectedPkg.exclusions.map((exc, i) => <li key={i}>{exc}</li>)}
                            </ul>
                          ) : <span style={{ fontSize: '12.5px', color: '#991B1B' }}>Not specified</span>}
                        </div>
                      </div>
                    )}

                    {activeDetailTab === 'terms' && (
                      <div style={{ background: '#F8FAFC', padding: '16px', borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '13.5px', color: '#334155', whiteSpace: 'pre-line' }}>
                        {selectedPkg.terms || 'Standard terms and conditions apply.'}
                      </div>
                    )}
                  </div>

                  {/* Right Price & Enquire Card */}
                  <div style={{ background: '#F8FAFC', borderRadius: '12px', padding: '18px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Starting From</div>
                    <div style={{ fontSize: '24px', fontWeight: 800, color: '#0F172A', margin: '4px 0 8px' }}>
                      {selectedPkg.priceOnRequest ? 'Price on Request' : `₹${Number(selectedPkg.price || 0).toLocaleString('en-IN')}`}
                    </div>
                    <div style={{ display: 'inline-block', padding: '3px 10px', borderRadius: '6px', background: '#DBEAFE', color: '#1E40AF', fontSize: '12px', fontWeight: 600, marginBottom: '14px' }}>
                      {selectedPkg.duration} • {selectedPkg.availability || 'Available'}
                    </div>
                    <button
                      type="button"
                      onClick={() => openInterestModal(selectedPkg)}
                      style={{
                        width: '100%',
                        padding: '11px',
                        borderRadius: '999px',
                        border: 'none',
                        background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
                        color: '#FFFFFF',
                        fontWeight: 700,
                        fontSize: '14px',
                        cursor: 'pointer',
                      }}
                    >
                      Show Interest
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      ) : selectedDestination ? (
        /* LEVEL 2: HOLIDAY PACKAGE LIST FOR SELECTED DESTINATION (Reference Screenshot 3) */
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '20px', color: '#0F172A' }}>{selectedDestination} — Holiday Package List</h3>
              <p style={{ margin: '2px 0 0', fontSize: '13px', color: '#64748B' }}>Handpicked holidays, best prices guaranteed.</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDestination(null)}
              style={{ padding: '7px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#0F172A', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
            >
              ← All Destinations
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '18px' }}>
            {packages
              .filter((p) => (p.destination || 'Other').trim().toLowerCase() === selectedDestination.trim().toLowerCase())
              .map((pkg) => (
                <div
                  key={pkg._id}
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '14px',
                    border: '1px solid #E2E8F0',
                    overflow: 'hidden',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div onClick={() => openDetails(pkg)} style={{ height: '175px', background: '#F1F5F9', cursor: 'pointer', position: 'relative' }}>
                    {pkg.coverImage ? (
                      <img src={resolveImg(pkg.coverImage)} alt={pkg.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>No Image</div>
                    )}
                    <span style={{ position: 'absolute', top: '10px', right: '10px', padding: '4px 10px', borderRadius: '999px', background: '#FFFFFF', color: '#0F172A', fontSize: '11px', fontWeight: 700, boxShadow: '0 2px 6px rgba(0,0,0,0.15)' }}>
                      {pkg.priceOnRequest ? pkg.duration : `₹${Number(pkg.price || 0).toLocaleString('en-IN')}`}
                    </span>
                  </div>
                  <div style={{ padding: '14px 16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <span style={{ alignSelf: 'flex-start', padding: '2px 8px', borderRadius: '6px', background: '#EFF6FF', color: '#1D4ED8', fontSize: '11px', fontWeight: 600, marginBottom: '6px' }}>
                      {pkg.category}
                    </span>
                    <h4 style={{ margin: '0 0 4px', fontSize: '16px', color: '#0F172A', fontWeight: 700 }}>{pkg.title}</h4>
                    <div style={{ fontSize: '12.5px', color: '#64748B', marginBottom: '12px' }}>
                      📍 {pkg.destination} &nbsp;•&nbsp; ⏱ {pkg.duration}
                    </div>
                    <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
                      <button
                        type="button"
                        onClick={() => openDetails(pkg)}
                        style={{ flex: 1, padding: '8px', borderRadius: '999px', border: 'none', background: '#15803D', color: '#FFFFFF', fontWeight: 600, fontSize: '12.5px', cursor: 'pointer' }}
                      >
                        View Details
                      </button>
                      <button
                        type="button"
                        onClick={() => openInterestModal(pkg)}
                        style={{ flex: 1, padding: '8px', borderRadius: '999px', border: 'none', background: '#F97316', color: '#FFFFFF', fontWeight: 600, fontSize: '12.5px', cursor: 'pointer' }}
                      >
                        Show Interest
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const link = `${window.location.origin}/holiday-packages?pkg=${pkg._id}`;
                          navigator.clipboard?.writeText(link);
                          const btn = e.currentTarget;
                          const orig = btn.textContent;
                          btn.textContent = '✓';
                          setTimeout(() => { btn.textContent = orig; }, 1200);
                        }}
                        title="Copy Package Reference Link"
                        style={{ padding: '8px 11px', borderRadius: '999px', border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#334155', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}
                      >
                        🔗
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      ) : (
        /* LEVEL 1: EXPLORE DIFFERENT PACKAGES BY DESTINATION (Reference Screenshot 2) */
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '20px', color: '#0F172A', fontWeight: 800 }}>Explore Different Packages</h3>
              <p style={{ margin: '2px 0 0', fontSize: '13px', color: '#64748B' }}>
                Travels Booking website with Amazing packages worldwide with best price.
              </p>
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search packages or destinations..."
              style={{ padding: '9px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', minWidth: '240px' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '18px' }}>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '999px',
                  border: category === cat ? 'none' : '1px solid #CBD5E1',
                  background: category === cat ? '#F97316' : '#FFFFFF',
                  color: category === cat ? '#FFFFFF' : '#334155',
                  fontWeight: 600,
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          {loading ? (
            <p style={{ textAlign: 'center', color: '#64748B', padding: '32px' }}>Loading holiday packages...</p>
          ) : packages.length === 0 ? (
            <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '40px', textAlign: 'center', color: '#64748B', border: '1px solid #E2E8F0' }}>
              No active holiday packages found.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '22px' }}>
              {Array.from(
                packages.reduce((map, pkg) => {
                  const dest = (pkg.destination || 'Other').trim();
                  const key = dest.toLowerCase();
                  if (!map.has(key)) map.set(key, { destination: dest, coverImage: pkg.coverImage, count: 0 });
                  map.get(key).count += 1;
                  return map;
                }, new Map()).values()
              ).map((group) => (
                <div
                  key={group.destination}
                  onClick={() => setSelectedDestination(group.destination)}
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '16px',
                    border: '1px solid #E2E8F0',
                    overflow: 'hidden',
                    boxShadow: '0 8px 22px rgba(15, 23, 42, 0.08)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ height: '215px', background: '#F1F5F9', position: 'relative' }}>
                    {group.coverImage ? (
                      <img src={resolveImg(group.coverImage)} alt={group.destination} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>No Image</div>
                    )}
                    <span style={{ position: 'absolute', top: '12px', right: '12px', padding: '4px 10px', borderRadius: '999px', background: 'rgba(15,23,42,0.75)', color: '#FFFFFF', fontSize: '11.5px', fontWeight: 700 }}>
                      {group.count} {group.count === 1 ? 'Package' : 'Packages'}
                    </span>
                  </div>
                  <div style={{ padding: '16px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800, fontSize: '16px', color: '#0F172A', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                      {group.destination}
                    </span>
                    <button
                      type="button"
                      style={{
                        padding: '7px 18px',
                        borderRadius: '8px',
                        border: 'none',
                        background: 'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)',
                        color: '#FFFFFF',
                        fontWeight: 700,
                        fontSize: '12.5px',
                        cursor: 'pointer',
                        boxShadow: '0 3px 8px rgba(22, 163, 74, 0.25)',
                      }}
                    >
                      SEE ALL
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Show Interest Modal */}
      {interestPkg && (
        <div style={modalBackdropStyle}>
          <div style={modalBoxStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>Show Interest — {interestPkg.title}</h3>
              <button type="button" onClick={() => setInterestPkg(null)} style={{ border: 'none', background: 'transparent', fontSize: '20px', cursor: 'pointer' }}>×</button>
            </div>
            {msg.text && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', marginBottom: '12px', fontSize: '13px', background: msg.type === 'success' ? '#ECFDF5' : '#FEF2F2', color: msg.type === 'success' ? '#065F46' : '#991B1B' }}>
                {msg.text}
              </div>
            )}
            <form onSubmit={handleSubmitInterest}>
              <div style={{ display: 'grid', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Full Name *</label>
                  <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Mobile Number *</label>
                  <input type="tel" value={mobileNumber} onChange={(e) => setMobileNumber(e.target.value)} required style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Number of Members *</label>
                  <input type="number" min="1" value={members} onChange={(e) => setMembers(e.target.value)} required style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Preferred Travel Month *</label>
                  <input type="text" value={preferredMonth} onChange={(e) => setPreferredMonth(e.target.value)} placeholder="e.g. January 2027" required style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Additional Requirements (Optional)</label>
                  <textarea rows={3} value={requirements} onChange={(e) => setRequirements(e.target.value)} style={inputStyle} />
                </div>
              </div>
              <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setInterestPkg(null)} style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={submitting} style={{ padding: '9px 20px', borderRadius: '8px', border: 'none', background: '#F97316', color: '#FFFFFF', fontWeight: 600, cursor: 'pointer' }}>
                  {submitting ? 'Submitting...' : 'Submit Enquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enquiry History Modal */}
      {selectedEnquiry && (
        <div style={modalBackdropStyle}>
          <div style={modalBoxStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>Enquiry {selectedEnquiry.requestId}</h3>
              <button type="button" onClick={() => setSelectedEnquiry(null)} style={{ border: 'none', background: 'transparent', fontSize: '20px', cursor: 'pointer' }}>×</button>
            </div>
            <div style={{ fontSize: '13px', marginBottom: '14px' }}>
              <div><strong>Package:</strong> {selectedEnquiry.packageName}</div>
              <div><strong>Status:</strong> {selectedEnquiry.status}</div>
              <div><strong>Members:</strong> {selectedEnquiry.members} | <strong>Month:</strong> {selectedEnquiry.preferredMonth}</div>
              {selectedEnquiry.latestRemarks && <div><strong>Latest Remarks:</strong> {selectedEnquiry.latestRemarks}</div>}
            </div>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '8px' }}>Update History</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(selectedEnquiry.updates || []).map((u, i) => (
                <div key={i} style={{ background: '#F8FAFC', padding: '10px', borderRadius: '8px', fontSize: '12.5px', border: '1px solid #E2E8F0' }}>
                  <div><strong>{u.newStatus}</strong> — {new Date(u.updatedAt).toLocaleString('en-GB')}</div>
                  {u.remarks && <div style={{ color: '#475569', marginTop: '2px' }}>{u.remarks}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const thStyle = { padding: '10px 12px', fontWeight: 600, whiteSpace: 'nowrap' };
const tdStyle = { padding: '10px 12px', verticalAlign: 'middle' };
const labelStyle = { display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' };
const inputStyle = { width: '100%', padding: '9px 11px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' };
const modalBackdropStyle = { position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' };
const modalBoxStyle = { background: '#FFFFFF', borderRadius: '14px', maxWidth: '540px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '22px', color: '#0F172A' };
