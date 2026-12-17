import React, { useState, useEffect, useCallback } from 'react';
import Swal from 'sweetalert2';

const API_URL = process.env.REACT_APP_API_URL || '';
const resolveAssetUrl = (value) => /^https?:\/\//i.test(value || '') ? value : `${API_URL}${value || ''}`;

const DEFAULT_PERS = {
  logo: { enabled: true, x: 5, y: 5, width: 15, height: 15 },
  shopName: { enabled: true, x: 5, y: 80, fontSize: 28, color: '#0f172a' },
  shopAddress: { enabled: true, x: 5, y: 87, fontSize: 18, color: '#334155' },
  mobile: { enabled: true, x: 5, y: 93, fontSize: 20, color: '#ea580c' }
};

const STANDARD_SIZES = [
  { label: '1080 × 1080', width: 1080, height: 1080 },
  { label: '1080 × 1920', width: 1080, height: 1920 },
  { label: '1920 × 1080', width: 1920, height: 1080 }
];

const AdminSlidesBannersManager = () => {
  const [tab, setTab] = useState('library'); // 'library' | 'form' | 'reports'
  const [banners, setBanners] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reports, setReports] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [newCatName, setNewCatName] = useState('');

  // Form state
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Festival');
  const [price, setPrice] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [visibility, setVisibility] = useState('all');
  const [masterFile, setMasterFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [outputSizes, setOutputSizes] = useState([STANDARD_SIZES[0]]);
  const [customW, setCustomW] = useState('');
  const [customH, setCustomH] = useState('');
  const [pers, setPers] = useState(DEFAULT_PERS);

  const loadAll = useCallback(async () => {
    try {
      const [bRes, cRes, rRes] = await Promise.all([
        fetch(`${API_URL}/api/slides-banners/admin/banners`),
        fetch(`${API_URL}/api/slides-banners/admin/categories`),
        fetch(`${API_URL}/api/slides-banners/admin/reports`)
      ]);
      const [bData, cData, rData] = await Promise.all([bRes.json(), cRes.json(), rRes.json()]);
      if (Array.isArray(bData)) setBanners(bData);
      if (Array.isArray(cData)) setCategories(cData);
      if (Array.isArray(rData)) setReports(rData);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory(categories[0]?.name || 'Festival');
    setPrice(0);
    setIsActive(true);
    setVisibility('all');
    setMasterFile(null);
    setPreviewUrl('');
    setOutputSizes([STANDARD_SIZES[0]]);
    setPers(DEFAULT_PERS);
  };

  const handleEditBanner = (b) => {
    setEditingId(b._id);
    setTitle(b.title);
    setCategory(b.category);
    setPrice(b.price || 0);
    setIsActive(b.isActive !== false);
    setVisibility(b.visibility || 'all');
    setPreviewUrl(resolveAssetUrl(b.masterFile));
    setOutputSizes(b.outputSizes?.length ? b.outputSizes : [STANDARD_SIZES[0]]);
    setPers(b.personalisation || DEFAULT_PERS);
    setTab('form');
  };

  const handleSaveBanner = async (e) => {
    e.preventDefault();
    if (!editingId && !masterFile) {
      Swal.fire('Master Banner Required', 'Please upload a JPG or PNG master banner.', 'warning');
      return;
    }
    const fd = new FormData();
    fd.append('title', title);
    fd.append('category', category);
    fd.append('price', price === '' ? 0 : price);
    fd.append('isActive', String(isActive));
    fd.append('visibility', visibility);
    fd.append('outputSizes', JSON.stringify(outputSizes));
    fd.append('personalisation', JSON.stringify(pers));
    if (masterFile) fd.append('masterBanner', masterFile);

    const url = editingId ? `${API_URL}/api/slides-banners/admin/banners/${editingId}` : `${API_URL}/api/slides-banners/admin/banners`;
    const method = editingId ? 'PUT' : 'POST';
    const res = await fetch(url, { method, body: fd });
    if (res.ok) {
      resetForm();
      loadAll();
      setTab('library');
      Swal.fire('Saved!', 'Banner saved successfully.', 'success');
    } else {
      const err = await res.json();
      Swal.fire('Error', err.message || 'Failed to save banner.', 'error');
    }
  };

  const handleDeleteBanner = async (id) => {
    if (!window.confirm('Delete this banner?')) return;
    await fetch(`${API_URL}/api/slides-banners/admin/banners/${id}`, { method: 'DELETE' });
    loadAll();
  };

  const toggleStandardSize = (sz) => {
    setOutputSizes((prev) => {
      const exists = prev.some((s) => s.width === sz.width && s.height === sz.height);
      if (exists) return prev.length > 1 ? prev.filter((s) => !(s.width === sz.width && s.height === sz.height)) : prev;
      return [...prev, sz];
    });
  };

  const addCustomSize = () => {
    const w = Number(customW);
    const h = Number(customH);
    if (w > 0 && h > 0) {
      setOutputSizes((prev) => [...prev, { label: `${w} × ${h}`, width: w, height: h }]);
      setCustomW('');
      setCustomH('');
    }
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim()) return;
    await fetch(`${API_URL}/api/slides-banners/admin/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newCatName.trim() })
    });
    setNewCatName('');
    loadAll();
  };

  const handleDeleteCategory = async (id) => {
    await fetch(`${API_URL}/api/slides-banners/admin/categories/${id}`, { method: 'DELETE' });
    loadAll();
  };

  const filteredBanners = banners.filter((b) => {
    const matchCat = catFilter === 'All' || b.category === catFilter;
    const matchQ = !search.trim() || (b.title || '').toLowerCase().includes(search.toLowerCase());
    return matchCat && matchQ;
  });

  const brandOrange = '#ea580c';
  const inputStyle = { width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' };

  return (
    <div style={{ padding: '16px', color: '#0f172a', textAlign: 'left' }}>
      <h2 style={{ margin: '0 0 14px', fontSize: '20px', fontWeight: 800 }}>Slides & Banners Management</h2>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '18px', flexWrap: 'wrap' }}>
        {[
          { id: 'library', label: `Banner Library (${banners.length})` },
          { id: 'form', label: editingId ? 'Edit Banner' : '+ Add New Banner' },
          { id: 'reports', label: `Categories & Reports (${reports.length})` }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              if (t.id === 'form' && tab !== 'form') resetForm();
              setTab(t.id);
            }}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: tab === t.id ? 'none' : '1px solid #cbd5e1',
              background: tab === t.id ? brandOrange : '#ffffff',
              color: tab === t.id ? '#fff' : '#0f172a',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: BANNER LIBRARY */}
      {tab === 'library' && (
        <div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
            <input style={{ ...inputStyle, flex: '1 1 220px' }} placeholder="Search by banner title..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <select style={{ ...inputStyle, width: 'auto' }} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
              <option value="All">All Categories</option>
              {categories.map((c) => <option key={c._id} value={c.name}>{c.name}</option>)}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '14px' }}>
            {filteredBanners.map((b) => (
              <div key={b._id} style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                <img src={resolveAssetUrl(b.masterFile)} alt={b.title} style={{ width: '100%', height: '150px', objectFit: 'cover' }} />
                <div style={{ padding: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700, color: brandOrange }}>
                    <span>{b.category}</span>
                    <span>{b.price > 0 ? `₹${b.price}` : 'Free'} • {b.isActive ? 'Active' : 'Inactive'}</span>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '14.5px', margin: '4px 0 10px' }}>{b.title}</div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="button" onClick={() => handleEditBanner(b)} style={{ flex: 1, padding: '6px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', fontWeight: 600, cursor: 'pointer' }}>Edit</button>
                    <button type="button" onClick={() => handleDeleteBanner(b._id)} style={{ flex: 1, padding: '6px', borderRadius: '6px', border: 'none', background: '#fee2e2', color: '#b91c1c', fontWeight: 600, cursor: 'pointer' }}>Delete</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: ADD / EDIT BANNER + PERSONALISATION EDITOR */}
      {tab === 'form' && (
        <form onSubmit={handleSaveBanner} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px', alignItems: 'start' }}>
          <div style={{ background: '#ffffff', padding: '18px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'grid', gap: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '16px' }}>{editingId ? 'Edit Banner' : 'Add New Banner'}</h3>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Banner Title *</label>
              <input required style={inputStyle} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Diwali Travel Offer" />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Category *</label>
                <select style={inputStyle} value={category} onChange={(e) => setCategory(e.target.value)}>
                  {categories.map((c) => <option key={c._id} value={c.name}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Price (₹, 0 = Free)</label>
                <input type="number" min="0" style={inputStyle} value={price} onChange={(e) => setPrice(e.target.value === '' ? '' : Number(e.target.value))} />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Status</label>
                <select style={inputStyle} value={isActive ? 'active' : 'inactive'} onChange={(e) => setIsActive(e.target.value === 'active')}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Retailer Visibility</label>
                <select style={inputStyle} value={visibility} onChange={(e) => setVisibility(e.target.value)}>
                  <option value="all">All Retailers</option>
                  <option value="selected">Selected Retailers</option>
                </select>
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Master Banner (JPG/PNG) *</label>
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setMasterFile(f);
                    setPreviewUrl(URL.createObjectURL(f));
                  }
                }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Output Sizes</label>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                {STANDARD_SIZES.map((sz) => {
                  const active = outputSizes.some((s) => s.width === sz.width && s.height === sz.height);
                  return (
                    <button key={sz.label} type="button" onClick={() => toggleStandardSize(sz)} style={{ padding: '5px 10px', borderRadius: '6px', border: active ? 'none' : '1px solid #cbd5e1', background: active ? brandOrange : '#fff', color: active ? '#fff' : '#0f172a', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
                      {sz.label}
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input type="number" placeholder="Custom W" style={inputStyle} value={customW} onChange={(e) => setCustomW(e.target.value)} />
                <input type="number" placeholder="Custom H" style={inputStyle} value={customH} onChange={(e) => setCustomH(e.target.value)} />
                <button type="button" onClick={addCustomSize} style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 700, cursor: 'pointer' }}>Add</button>
              </div>
            </div>
            <button type="submit" style={{ padding: '10px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              {editingId ? 'Update Banner' : 'Publish Banner'}
            </button>
          </div>

          {/* Personalisation Area Editor */}
          <div style={{ background: '#ffffff', padding: '18px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'grid', gap: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '16px' }}>Personalisation Area Editor</h3>
            {previewUrl && (
              <div style={{ position: 'relative', borderRadius: '8px', overflow: 'hidden', border: '1px solid #cbd5e1' }}>
                <img src={previewUrl} alt="Master Preview" style={{ width: '100%', display: 'block' }} />
                {pers.shopName.enabled && (
                  <div style={{ position: 'absolute', left: `${pers.shopName.x}%`, top: `${pers.shopName.y}%`, color: pers.shopName.color, fontWeight: 800, fontSize: '14px' }}>[Shop Name]</div>
                )}
                {pers.shopAddress.enabled && (
                  <div style={{ position: 'absolute', left: `${pers.shopAddress.x}%`, top: `${pers.shopAddress.y}%`, color: pers.shopAddress.color, fontWeight: 600, fontSize: '11px' }}>[Shop Address]</div>
                )}
                {pers.mobile.enabled && (
                  <div style={{ position: 'absolute', left: `${pers.mobile.x}%`, top: `${pers.mobile.y}%`, color: pers.mobile.color, fontWeight: 700, fontSize: '12px' }}>[Mobile]</div>
                )}
              </div>
            )}
            {['shopName', 'shopAddress', 'mobile'].map((key) => (
              <div key={key} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #f1f5f9', display: 'grid', gridTemplateColumns: 'auto 1fr 1fr auto', gap: '6px', alignItems: 'center', fontSize: '12px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
                  <input type="checkbox" checked={pers[key].enabled} onChange={(e) => setPers({ ...pers, [key]: { ...pers[key], enabled: e.target.checked } })} />
                  {key}
                </label>
                <input type="number" min="0" max="95" placeholder="X %" style={inputStyle} value={pers[key].x} onChange={(e) => setPers({ ...pers, [key]: { ...pers[key], x: Number(e.target.value) } })} />
                <input type="number" min="0" max="95" placeholder="Y %" style={inputStyle} value={pers[key].y} onChange={(e) => setPers({ ...pers, [key]: { ...pers[key], y: Number(e.target.value) } })} />
                <input type="color" value={pers[key].color} onChange={(e) => setPers({ ...pers, [key]: { ...pers[key], color: e.target.value } })} />
              </div>
            ))}
          </div>
        </form>
      )}

      {/* TAB 3: CATEGORIES & REPORTS */}
      {tab === 'reports' && (
        <div style={{ display: 'grid', gap: '18px' }}>
          <div style={{ background: '#ffffff', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: '15px' }}>Manage Categories</h3>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
              <input style={{ ...inputStyle, maxWidth: '260px' }} placeholder="New category name..." value={newCatName} onChange={(e) => setNewCatName(e.target.value)} />
              <button type="button" onClick={handleAddCategory} style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Add</button>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {categories.map((c) => (
                <span key={c._id} style={{ padding: '4px 10px', borderRadius: '999px', background: '#f1f5f9', fontSize: '12px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  {c.name}
                  <button type="button" onClick={() => handleDeleteCategory(c._id)} style={{ border: 'none', background: 'transparent', color: '#b91c1c', fontWeight: 700, cursor: 'pointer' }}>×</button>
                </span>
              ))}
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: '15px' }}>Download & Payment Reports</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0f172a' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '8px' }}>Banner</th>
                  <th style={{ padding: '8px' }}>Retailer</th>
                  <th style={{ padding: '8px' }}>Format & Size</th>
                  <th style={{ padding: '8px' }}>Price</th>
                  <th style={{ padding: '8px' }}>Status</th>
                  <th style={{ padding: '8px' }}>Ref</th>
                  <th style={{ padding: '8px' }}>Date</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r._id} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'left' }}>
                    <td style={{ padding: '8px', fontWeight: 700 }}>{r.bannerTitle}</td>
                    <td style={{ padding: '8px' }}>{r.retailerName}</td>
                    <td style={{ padding: '8px' }}>{r.format} • {r.outputSize}</td>
                    <td style={{ padding: '8px' }}>{r.amountPaid > 0 ? `₹${r.amountPaid}` : 'Free'}</td>
                    <td style={{ padding: '8px', fontWeight: 700 }}>{r.paymentStatus}</td>
                    <td style={{ padding: '8px', fontFamily: 'monospace', fontSize: '11.5px' }}>{r.paymentReference || '—'}</td>
                    <td style={{ padding: '8px', color: '#64748b' }}>{new Date(r.createdAt).toLocaleString('en-GB')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminSlidesBannersManager;
