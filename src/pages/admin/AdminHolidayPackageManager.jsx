import React, { useState, useEffect, useCallback } from 'react';
import { API_URL } from '../../utils/apiClient';

const API_BASE = API_URL;
const CATEGORIES = ['Umrah', 'Hajj', 'International Tours', 'Domestic Tours'];
const ENQUIRY_STATUSES = ['New', 'In Review', 'Contacted', 'Approved', 'Rejected', 'Confirmed'];

const resolveImg = (path) => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path}`;
};

export default function AdminHolidayPackageManager() {
  const [tab, setTab] = useState('packages'); // 'packages' | 'enquiries'
  const [packages, setPackages] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Package Add/Edit Modal
  const [editingPkg, setEditingPkg] = useState(null); // null = closed, {} = new, pkg = edit
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Umrah');
  const [destination, setDestination] = useState('');
  const [duration, setDuration] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [priceOnRequest, setPriceOnRequest] = useState(false);
  const [availability, setAvailability] = useState('Available');
  const [isActive, setIsActive] = useState(true);
  const [inclusionsText, setInclusionsText] = useState('');
  const [exclusionsText, setExclusionsText] = useState('');
  const [terms, setTerms] = useState('');
  const [itinerary, setItinerary] = useState([]);
  const [coverFile, setCoverFile] = useState(null);
  const [existingCover, setExistingCover] = useState('');
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [existingGallery, setExistingGallery] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // Enquiry Manage Modal
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [newStatus, setNewStatus] = useState('New');
  const [remarks, setRemarks] = useState('');

  const fetchPackages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/holiday-packages/admin/packages`);
      const data = await res.json();
      if (data.success) setPackages(data.data || []);
    } catch (err) {
      console.error('Admin fetch packages error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchEnquiries = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`${API_BASE}/api/holiday-packages/admin/enquiries?${params.toString()}`);
      const data = await res.json();
      if (data.success) setEnquiries(data.data || []);
    } catch (err) {
      console.error('Admin fetch enquiries error:', err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    fetchPackages();
    fetchEnquiries();
  }, [fetchPackages, fetchEnquiries]);

  const openPkgModal = (pkg = null) => {
    setMsg({ type: '', text: '' });
    if (!pkg) {
      setEditingPkg({});
      setTitle('');
      setCategory('Umrah');
      setDestination('');
      setDuration('');
      setDescription('');
      setPrice('');
      setPriceOnRequest(false);
      setAvailability('Available');
      setIsActive(true);
      setInclusionsText('');
      setExclusionsText('');
      setTerms('');
      setItinerary([]);
      setCoverFile(null);
      setExistingCover('');
      setGalleryFiles([]);
      setExistingGallery([]);
    } else {
      setEditingPkg(pkg);
      setTitle(pkg.title || '');
      setCategory(pkg.category || 'Umrah');
      setDestination(pkg.destination || '');
      setDuration(pkg.duration || '');
      setDescription(pkg.description || '');
      setPrice(String(pkg.price ?? ''));
      setPriceOnRequest(Boolean(pkg.priceOnRequest));
      setAvailability(pkg.availability || 'Available');
      setIsActive(pkg.isActive !== false);
      setInclusionsText((pkg.inclusions || []).join('\n'));
      setExclusionsText((pkg.exclusions || []).join('\n'));
      setTerms(pkg.terms || '');
      setItinerary(pkg.itinerary || []);
      setCoverFile(null);
      setExistingCover(pkg.coverImage || '');
      setGalleryFiles([]);
      setExistingGallery(pkg.galleryImages || []);
    }
  };

  const handleSavePackage = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('category', category);
      formData.append('destination', destination);
      formData.append('duration', duration);
      formData.append('description', description);
      formData.append('price', priceOnRequest ? '0' : String(Number(price || 0)));
      formData.append('priceOnRequest', String(priceOnRequest));
      formData.append('availability', availability);
      formData.append('isActive', String(isActive));
      formData.append('terms', terms);
      formData.append('itinerary', JSON.stringify(itinerary));
      formData.append(
        'inclusions',
        JSON.stringify(inclusionsText.split('\n').map((s) => s.trim()).filter(Boolean))
      );
      formData.append(
        'exclusions',
        JSON.stringify(exclusionsText.split('\n').map((s) => s.trim()).filter(Boolean))
      );
      if (coverFile) formData.append('coverImage', coverFile);
      else formData.append('existingCoverImage', existingCover);
      formData.append('existingGalleryImages', JSON.stringify(existingGallery));
      galleryFiles.forEach((f) => formData.append('galleryImages', f));

      const isEdit = Boolean(editingPkg?._id);
      const url = isEdit
        ? `${API_BASE}/api/holiday-packages/admin/packages/${editingPkg._id}`
        : `${API_BASE}/api/holiday-packages/admin/packages`;

      const res = await fetch(url, { method: isEdit ? 'PUT' : 'POST', body: formData });
      const data = await res.json();
      if (data.success) {
        setEditingPkg(null);
        fetchPackages();
      } else {
        setMsg({ type: 'error', text: data.message || 'Failed to save package.' });
      }
    } catch {
      setMsg({ type: 'error', text: 'Network error while saving package.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (id) => {
    await fetch(`${API_BASE}/api/holiday-packages/admin/packages/${id}/toggle`, { method: 'PATCH' });
    fetchPackages();
  };

  const handleDeletePackage = async (id) => {
    if (!window.confirm('Remove this holiday package?')) return;
    await fetch(`${API_BASE}/api/holiday-packages/admin/packages/${id}`, { method: 'DELETE' });
    fetchPackages();
  };

  const handleUpdateEnquiry = async (e) => {
    e.preventDefault();
    if (!selectedEnquiry) return;
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/holiday-packages/admin/enquiries/${selectedEnquiry._id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, remarks }),
      });
      const data = await res.json();
      if (data.success) {
        setSelectedEnquiry(data.data);
        fetchEnquiries();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding: '20px', maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>
      {/* Header */}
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
        <div>
          <h2 style={{ margin: 0, fontSize: '20px', color: '#FFFFFF', fontWeight: 700 }}>
            🌴 Holiday Packages &amp; Enquiries
          </h2>
          <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: 'rgba(255,255,255,0.88)' }}>
            Manage Umrah, Hajj, International &amp; Domestic packages and retailer interest requests.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setTab('packages')}
            style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '13px', background: tab === 'packages' ? '#F97316' : 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}
          >
            Manage Packages ({packages.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('enquiries');
              fetchEnquiries();
            }}
            style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '13px', background: tab === 'enquiries' ? '#F97316' : 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}
          >
            Interest Requests ({enquiries.length})
          </button>
        </div>
      </div>

      {tab === 'packages' ? (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '12px' }}>
            <button type="button" onClick={() => openPkgModal(null)} style={btnPrimaryStyle}>
              + Add New Package
            </button>
          </div>
          <div style={{ background: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
            {loading ? (
              <p style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>Loading packages...</p>
            ) : packages.length === 0 ? (
              <p style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>No holiday packages created yet.</p>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0F172A' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', color: '#475569' }}>
                    <th style={thStyle}>Package</th>
                    <th style={thStyle}>Category</th>
                    <th style={thStyle}>Destination</th>
                    <th style={thStyle}>Duration</th>
                    <th style={thStyle}>Price</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {packages.map((p) => (
                    <tr key={p._id} style={{ borderTop: '1px solid #E2E8F0' }}>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          {p.coverImage && (
                            <img src={resolveImg(p.coverImage)} alt="" style={{ width: '44px', height: '34px', objectFit: 'cover', borderRadius: '6px' }} />
                          )}
                          <strong>{p.title}</strong>
                        </div>
                      </td>
                      <td style={tdStyle}>{p.category}</td>
                      <td style={tdStyle}>{p.destination}</td>
                      <td style={tdStyle}>{p.duration}</td>
                      <td style={tdStyle}>{p.priceOnRequest ? 'Price on Request' : `₹${Number(p.price || 0).toLocaleString('en-IN')}`}</td>
                      <td style={tdStyle}>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(p._id)}
                          style={{ padding: '4px 10px', borderRadius: '999px', border: 'none', cursor: 'pointer', fontSize: '12px', fontWeight: 600, background: p.isActive ? '#DCFCE7' : '#F1F5F9', color: p.isActive ? '#166534' : '#475569' }}
                        >
                          {p.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button type="button" onClick={() => openPkgModal(p)} style={{ padding: '5px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', cursor: 'pointer', fontSize: '12px' }}>Edit</button>
                          <button type="button" onClick={() => handleDeletePackage(p._id)} style={{ padding: '5px 10px', borderRadius: '6px', border: 'none', background: '#FEE2E2', color: '#DC2626', cursor: 'pointer', fontSize: '12px' }}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : (
        <div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={inputStyleInline}>
              <option value="All">All Statuses</option>
              {ENQUIRY_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Request ID, retailer, package..." style={{ ...inputStyleInline, minWidth: '240px' }} />
          </div>
          <div style={{ background: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
            {enquiries.length === 0 ? (
              <p style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>No interest requests found.</p>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0F172A' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', color: '#475569' }}>
                    <th style={thStyle}>Request ID</th>
                    <th style={thStyle}>Retailer</th>
                    <th style={thStyle}>Mobile</th>
                    <th style={thStyle}>Package</th>
                    <th style={thStyle}>Members</th>
                    <th style={thStyle}>Month</th>
                    <th style={thStyle}>Date</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {enquiries.map((eq) => (
                    <tr key={eq._id} style={{ borderTop: '1px solid #E2E8F0' }}>
                      <td style={tdStyle}><strong>{eq.requestId}</strong></td>
                      <td style={tdStyle}>{eq.retailerName || eq.userId}</td>
                      <td style={tdStyle}>{eq.mobileNumber}</td>
                      <td style={tdStyle}>{eq.packageName}</td>
                      <td style={tdStyle}>{eq.members}</td>
                      <td style={tdStyle}>{eq.preferredMonth}</td>
                      <td style={tdStyle}>{new Date(eq.createdAt).toLocaleDateString('en-GB')}</td>
                      <td style={tdStyle}><strong>{eq.status}</strong></td>
                      <td style={tdStyle}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEnquiry(eq);
                            setNewStatus(eq.status);
                            setRemarks(eq.latestRemarks || '');
                          }}
                          style={btnPrimaryStyle}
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
        </div>
      )}

      {/* Package Add/Edit Modal */}
      {editingPkg !== null && (
        <div style={modalBackdropStyle}>
          <div style={{ ...modalBoxStyle, maxWidth: '760px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0 }}>{editingPkg._id ? 'Edit Holiday Package' : 'Add New Holiday Package'}</h3>
              <button type="button" onClick={() => setEditingPkg(null)} style={{ border: 'none', background: 'transparent', fontSize: '20px', cursor: 'pointer' }}>×</button>
            </div>
            {msg.text && <div style={{ padding: '10px', borderRadius: '8px', background: '#FEF2F2', color: '#991B1B', marginBottom: '10px', fontSize: '13px' }}>{msg.text}</div>}
            <form onSubmit={handleSavePackage}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Package Title *</label>
                  <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Category *</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} style={inputStyle}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Country / Destination *</label>
                  <input type="text" value={destination} onChange={(e) => setDestination(e.target.value)} required style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Duration (e.g. 7 Nights / 8 Days) *</label>
                  <input type="text" value={duration} onChange={(e) => setDuration(e.target.value)} required style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Package Price (₹)</label>
                  <input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} disabled={priceOnRequest} style={inputStyle} />
                  <label style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px' }}>
                    <input type="checkbox" checked={priceOnRequest} onChange={(e) => setPriceOnRequest(e.target.checked)} />
                    Price on Request (hide numeric price)
                  </label>
                </div>
                <div>
                  <label style={labelStyle}>Availability</label>
                  <input type="text" value={availability} onChange={(e) => setAvailability(e.target.value)} style={inputStyle} />
                  <label style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px' }}>
                    <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                    Active (Visible to Retailers)
                  </label>
                </div>
              </div>

              <div style={{ marginTop: '12px' }}>
                <label style={labelStyle}>Package Description</label>
                <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} style={inputStyle} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '12px' }}>
                <div>
                  <label style={labelStyle}>Main Cover Image</label>
                  <input type="file" accept="image/*" onChange={(e) => setCoverFile(e.target.files?.[0] || null)} style={inputStyle} />
                  {existingCover && !coverFile && (
                    <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <img src={resolveImg(existingCover)} alt="" style={{ width: '50px', height: '36px', objectFit: 'cover', borderRadius: '4px' }} />
                      <button type="button" onClick={() => setExistingCover('')} style={{ fontSize: '11px', color: '#DC2626', border: 'none', background: 'transparent', cursor: 'pointer' }}>Remove</button>
                    </div>
                  )}
                </div>
                <div>
                  <label style={labelStyle}>Additional Gallery Images</label>
                  <input type="file" accept="image/*" multiple onChange={(e) => setGalleryFiles(Array.from(e.target.files || []))} style={inputStyle} />
                  {existingGallery.length > 0 && (
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                      {existingGallery.map((g, idx) => (
                        <div key={idx} style={{ position: 'relative' }}>
                          <img src={resolveImg(g)} alt="" style={{ width: '44px', height: '32px', objectFit: 'cover', borderRadius: '4px' }} />
                          <button
                            type="button"
                            onClick={() => setExistingGallery(existingGallery.filter((_, i) => i !== idx))}
                            style={{ position: 'absolute', top: '-4px', right: '-4px', background: '#DC2626', color: '#FFF', border: 'none', borderRadius: '999px', width: '16px', height: '16px', fontSize: '10px', cursor: 'pointer' }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Day-wise Itinerary */}
              <div style={{ marginTop: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ ...labelStyle, margin: 0 }}>Day-wise Itinerary</label>
                  <button
                    type="button"
                    onClick={() => setItinerary([...itinerary, { day: itinerary.length + 1, title: '', details: '' }])}
                    style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontSize: '12px', cursor: 'pointer' }}
                  >
                    + Add Day
                  </button>
                </div>
                {itinerary.map((item, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '60px 1fr 1fr 30px', gap: '6px', marginBottom: '6px' }}>
                    <input type="number" value={item.day} onChange={(e) => { const next = [...itinerary]; next[idx].day = Number(e.target.value); setItinerary(next); }} style={inputStyle} />
                    <input type="text" placeholder="Day title" value={item.title} onChange={(e) => { const next = [...itinerary]; next[idx].title = e.target.value; setItinerary(next); }} style={inputStyle} />
                    <input type="text" placeholder="Details" value={item.details} onChange={(e) => { const next = [...itinerary]; next[idx].details = e.target.value; setItinerary(next); }} style={inputStyle} />
                    <button type="button" onClick={() => setItinerary(itinerary.filter((_, i) => i !== idx))} style={{ border: 'none', background: '#FEE2E2', color: '#DC2626', borderRadius: '6px', cursor: 'pointer' }}>×</button>
                  </div>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '12px' }}>
                <div>
                  <label style={labelStyle}>Inclusions (one per line)</label>
                  <textarea rows={3} value={inclusionsText} onChange={(e) => setInclusionsText(e.target.value)} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Exclusions (one per line)</label>
                  <textarea rows={3} value={exclusionsText} onChange={(e) => setExclusionsText(e.target.value)} style={inputStyle} />
                </div>
              </div>

              <div style={{ marginTop: '12px' }}>
                <label style={labelStyle}>Terms &amp; Additional Information</label>
                <textarea rows={2} value={terms} onChange={(e) => setTerms(e.target.value)} style={inputStyle} />
              </div>

              <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setEditingPkg(null)} style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={saving} style={btnPrimaryStyle}>{saving ? 'Saving...' : 'Save Package'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enquiry Manage Modal */}
      {selectedEnquiry && (
        <div style={modalBackdropStyle}>
          <div style={modalBoxStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0 }}>Enquiry {selectedEnquiry.requestId}</h3>
              <button type="button" onClick={() => setSelectedEnquiry(null)} style={{ border: 'none', background: 'transparent', fontSize: '20px', cursor: 'pointer' }}>×</button>
            </div>
            <div style={{ fontSize: '13px', background: '#F8FAFC', padding: '12px', borderRadius: '8px', marginBottom: '14px' }}>
              <div><strong>Retailer:</strong> {selectedEnquiry.retailerName} ({selectedEnquiry.userId})</div>
              <div><strong>Contact:</strong> {selectedEnquiry.fullName} | {selectedEnquiry.mobileNumber}</div>
              <div><strong>Package:</strong> {selectedEnquiry.packageName}</div>
              <div><strong>Members:</strong> {selectedEnquiry.members} | <strong>Preferred Month:</strong> {selectedEnquiry.preferredMonth}</div>
              {selectedEnquiry.requirements && <div><strong>Requirements:</strong> {selectedEnquiry.requirements}</div>}
            </div>
            <form onSubmit={handleUpdateEnquiry}>
              <div style={{ marginBottom: '10px' }}>
                <label style={labelStyle}>Update Status</label>
                <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} style={inputStyle}>
                  {ENQUIRY_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
              <div style={{ marginBottom: '12px' }}>
                <label style={labelStyle}>Call Remarks</label>
                <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} style={inputStyle} />
              </div>
              <button type="submit" disabled={saving} style={btnPrimaryStyle}>{saving ? 'Updating...' : 'Save Status & Remarks'}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const thStyle = { padding: '10px 12px', fontWeight: 600, whiteSpace: 'nowrap', textAlign: 'left' };
const tdStyle = { padding: '10px 12px', verticalAlign: 'middle', color: '#0F172A', textAlign: 'left', whiteSpace: 'nowrap' };
const labelStyle = { display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' };
const inputStyle = { width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' };
const inputStyleInline = { padding: '8px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' };
const btnPrimaryStyle = { padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#F97316', color: '#FFFFFF', fontWeight: 600, fontSize: '13px', cursor: 'pointer' };
const modalBackdropStyle = { position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' };
const modalBoxStyle = { background: '#FFFFFF', borderRadius: '14px', maxWidth: '560px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '22px', color: '#0F172A' };
