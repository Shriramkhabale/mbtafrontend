import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import Swal from 'sweetalert2';

const API_URL = process.env.REACT_APP_API_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? 'https://api.mbmitra.in' : 'http://localhost:5000');
const resolveAssetUrl = (value) => /^https?:\/\//i.test(value || '') ? value : `${API_URL}${value || ''}`;

const SlidesBannersView = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('gallery'); // 'gallery' | 'downloads'
  const [banners, setBanners] = useState([]);
  const [categories, setCategories] = useState([]);
  const [downloads, setDownloads] = useState([]);
  const [profile, setProfile] = useState({ shopName: '', shopLogo: '', shopAddress: '', mobile: '', missingFields: [] });
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Preview & Download modal
  const [selectedBanner, setSelectedBanner] = useState(null);
  const [selectedFormat, setSelectedFormat] = useState('JPG');
  const [selectedSizeIdx, setSelectedSizeIdx] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);

  const userObj = JSON.parse(localStorage.getItem('user') || '{}');
  const currentUserId = localStorage.getItem('currentUser') || userObj?.userId || '';
  const token =
    localStorage.getItem('sessionToken') ||
    localStorage.getItem('token') ||
    localStorage.getItem('authToken') ||
    userObj?.sessionToken ||
    '';

  const getHeaders = useCallback(
    () => ({
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(currentUserId ? { 'x-user-id': currentUserId } : {})
    }),
    [token, currentUserId]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, cRes, pRes, dRes] = await Promise.all([
        fetch(`${API_URL}/api/slides-banners/gallery`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/slides-banners/categories`),
        fetch(`${API_URL}/api/slides-banners/profile`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/slides-banners/my-downloads`, { headers: getHeaders() })
      ]);
      const [bData, cData, pData, dData] = await Promise.all([bRes.json(), cRes.json(), pRes.json(), dRes.json()]);
      if (Array.isArray(bData)) setBanners(bData);
      if (Array.isArray(cData)) setCategories(cData);
      if (pData && !pData.message) setProfile(pData);
      if (Array.isArray(dData)) setDownloads(dData);
    } catch (err) {
      console.error('Failed to load Slides & Banners:', err);
    } finally {
      setLoading(false);
    }
  }, [getHeaders]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openBannerPreview = (banner) => {
    setSelectedBanner(banner);
    setSelectedFormat('JPG');
    setSelectedSizeIdx(0);
  };

  const renderPersonalisedCanvas = async (banner, targetW, targetH) => {
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);

    const loadImg = (src) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    const masterImg = await loadImg(resolveAssetUrl(banner.masterFile));
    ctx.drawImage(masterImg, 0, 0, targetW, targetH);

    const p = banner.personalisation || {};
    const scaleFactor = targetW / 1080;

    if (p.logo?.enabled && profile.shopLogo) {
      try {
        const logoSrc = profile.shopLogo.startsWith('http') || profile.shopLogo.startsWith('data:') ? profile.shopLogo : `${API_URL}${profile.shopLogo}`;
        const logoImg = await loadImg(logoSrc);
        const lx = ((p.logo.x || 5) / 100) * targetW;
        const ly = ((p.logo.y || 5) / 100) * targetH;
        const lw = ((p.logo.width || 15) / 100) * targetW;
        const lh = ((p.logo.height || 15) / 100) * targetH;
        ctx.drawImage(logoImg, lx, ly, lw, lh);
      } catch {
        // Skip logo if unreachable
      }
    }

    const drawTextField = (cfg, text, bold = false) => {
      if (!cfg?.enabled || !text) return;
      const fs = Math.max(12, Math.round((cfg.fontSize || 24) * scaleFactor));
      ctx.font = `${bold ? '800' : '600'} ${fs}px Inter, Arial, sans-serif`;
      ctx.fillStyle = cfg.color || '#0f172a';
      ctx.textBaseline = 'top';
      ctx.fillText(text, ((cfg.x || 5) / 100) * targetW, ((cfg.y || 80) / 100) * targetH);
    };

    drawTextField(p.shopName, profile.shopName, true);
    drawTextField(p.shopAddress, profile.shopAddress, false);
    drawTextField(p.mobile, profile.mobile, true);

    return canvas;
  };

  const handleDownload = async () => {
    if (!selectedBanner) return;
    if (profile.missingFields && profile.missingFields.length > 0) {
      Swal.fire(
        'Profile Incomplete',
        `Please update your ${profile.missingFields.join(', ')} in your profile before downloading.`,
        'warning'
      );
      return;
    }

    const sizes = selectedBanner.outputSizes?.length
      ? selectedBanner.outputSizes
      : [{ label: '1080 × 1080', width: 1080, height: 1080 }];
    const sizeObj = sizes[selectedSizeIdx] || sizes[0];

    setIsDownloading(true);
    try {
      const res = await fetch(`${API_URL}/api/slides-banners/download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({
          bannerId: selectedBanner._id,
          format: selectedFormat,
          outputSize: `${sizeObj.width} × ${sizeObj.height}`
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Download authorization failed.');

      const canvas = await renderPersonalisedCanvas(selectedBanner, sizeObj.width, sizeObj.height);
      const safeTitle = (selectedBanner.title || 'banner').toLowerCase().replace(/[^a-z0-9]+/g, '-');

      if (selectedFormat === 'PDF') {
        const orientation = sizeObj.width > sizeObj.height ? 'l' : 'p';
        const pdf = new jsPDF(orientation, 'px', [sizeObj.width, sizeObj.height]);
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, sizeObj.width, sizeObj.height);
        pdf.save(`${safeTitle}-${sizeObj.width}x${sizeObj.height}.pdf`);
      } else {
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/jpeg', 0.95);
        link.download = `${safeTitle}-${sizeObj.width}x${sizeObj.height}.jpg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }

      loadAll();
      Swal.fire('Downloaded!', 'Your personalised banner has been downloaded.', 'success');
    } catch (err) {
      Swal.fire('Download Failed', err.message, 'error');
    } finally {
      setIsDownloading(false);
    }
  };

  const filtered = banners.filter((b) => {
    const matchCat = categoryFilter === 'All' || b.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchQ = !q || (b.title || '').toLowerCase().includes(q) || (b.category || '').toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const brandOrange = '#ea580c';

  return (
    <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto', padding: '20px 28px', boxSizing: 'border-box', textAlign: 'left', maxHeight: 'calc(100vh - 135px)', overflowY: 'auto' }}>
      {/* Header */}
      <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '20px 24px', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', boxShadow: '0 4px 18px rgba(15,23,42,0.05)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#fff7ed', border: '1px solid #fed7aa', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px' }}>
            🎨
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>Slides & Banners</h2>
            <p style={{ margin: '3px 0 0', fontSize: '13.5px', color: '#64748b' }}>
              Download ready-to-share marketing banners personalised automatically with your shop details.
            </p>
          </div>
        </div>
        <button type="button" onClick={() => navigate('/dashboard')} style={{ padding: '9px 16px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}>
          ← Back to Dashboard
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'inline-flex', background: '#ffffff', padding: '5px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '18px', gap: '4px' }}>
        <button type="button" onClick={() => setActiveTab('gallery')} style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: activeTab === 'gallery' ? brandOrange : 'transparent', color: activeTab === 'gallery' ? '#fff' : '#475569', fontWeight: 700, fontSize: '13.5px', cursor: 'pointer' }}>
          Banner Gallery
        </button>
        <button type="button" onClick={() => setActiveTab('downloads')} style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: activeTab === 'downloads' ? brandOrange : 'transparent', color: activeTab === 'downloads' ? '#fff' : '#475569', fontWeight: 700, fontSize: '13.5px', cursor: 'pointer' }}>
          My Downloads ({downloads.length})
        </button>
      </div>

      {/* TAB 1: GALLERY */}
      {activeTab === 'gallery' && (
        <div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="Search banners..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ flex: '1 1 240px', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', background: '#ffffff' }}
            />
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {['All', ...categories.map((c) => c.name)].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '999px',
                    border: categoryFilter === cat ? 'none' : '1px solid #cbd5e1',
                    background: categoryFilter === cat ? brandOrange : '#ffffff',
                    color: categoryFilter === cat ? '#fff' : '#334155',
                    fontWeight: 700,
                    fontSize: '12.5px',
                    cursor: 'pointer'
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p style={{ color: '#64748b' }}>Loading banners...</p>
          ) : filtered.length === 0 ? (
            <div style={{ background: '#ffffff', padding: '32px', borderRadius: '14px', textAlign: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
              No banners available in this category.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
              {filtered.map((b) => (
                <div key={b._id} style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 14px rgba(15,23,42,0.05)', display: 'flex', flexDirection: 'column' }}>
                  <div style={{ position: 'relative', height: '180px', background: '#f1f5f9' }}>
                    <img src={resolveAssetUrl(b.masterFile)} alt={b.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <span style={{ position: 'absolute', top: '10px', right: '10px', padding: '3px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: b.price > 0 ? '#fef3c7' : '#dcfce7', color: b.price > 0 ? '#b45309' : '#166534' }}>
                      {b.price > 0 ? `₹${b.price}` : 'FREE'}
                    </span>
                  </div>
                  <div style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: 700, color: brandOrange, marginBottom: '4px' }}>{b.category}</div>
                    <h4 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#0f172a', flex: 1 }}>{b.title}</h4>
                    <button
                      type="button"
                      onClick={() => openBannerPreview(b)}
                      style={{ width: '100%', padding: '9px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
                    >
                      Preview & Download
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MY DOWNLOADS */}
      {activeTab === 'downloads' && (
        <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '20px', overflowX: 'auto' }}>
          {downloads.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#64748b', padding: '24px 0' }}>No downloads yet.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0f172a' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '10px' }}>Banner</th>
                  <th style={{ padding: '10px' }}>Category</th>
                  <th style={{ padding: '10px' }}>Format & Size</th>
                  <th style={{ padding: '10px' }}>Amount</th>
                  <th style={{ padding: '10px' }}>Status</th>
                  <th style={{ padding: '10px' }}>Date</th>
                </tr>
              </thead>
              <tbody>
                {downloads.map((d) => (
                  <tr key={d._id} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'left' }}>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{d.bannerTitle}</td>
                    <td style={{ padding: '10px' }}>{d.category}</td>
                    <td style={{ padding: '10px' }}>{d.format} • {d.outputSize}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{d.amountPaid > 0 ? `₹${d.amountPaid}` : 'Free'}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{d.paymentStatus}</td>
                    <td style={{ padding: '10px', color: '#64748b' }}>{new Date(d.createdAt).toLocaleString('en-GB')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* PERSONALISED PREVIEW & DOWNLOAD MODAL */}
      {selectedBanner &&
        createPortal(
          <div onClick={() => setSelectedBanner(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.72)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: '#ffffff', borderRadius: '14px', maxWidth: '820px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '22px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>{selectedBanner.title}</h3>
                <button type="button" onClick={() => setSelectedBanner(null)} style={{ border: 'none', background: 'transparent', fontSize: '20px', cursor: 'pointer' }}>×</button>
              </div>

              {profile.missingFields?.length > 0 && (
                <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '13px', fontWeight: 600, marginBottom: '14px' }}>
                  Missing profile details: {profile.missingFields.join(', ')}. Please update your profile before downloading.
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '18px', alignItems: 'start' }}>
                {/* Live Personalised Preview */}
                <div style={{ position: 'relative', borderRadius: '10px', overflow: 'hidden', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                  <img src={resolveAssetUrl(selectedBanner.masterFile)} alt={selectedBanner.title} style={{ width: '100%', display: 'block' }} />
                  {selectedBanner.personalisation?.shopName?.enabled && (
                    <div style={{ position: 'absolute', left: `${selectedBanner.personalisation.shopName.x}%`, top: `${selectedBanner.personalisation.shopName.y}%`, color: selectedBanner.personalisation.shopName.color, fontWeight: 800, fontSize: '14px' }}>
                      {profile.shopName || 'Shop Name'}
                    </div>
                  )}
                  {selectedBanner.personalisation?.shopAddress?.enabled && (
                    <div style={{ position: 'absolute', left: `${selectedBanner.personalisation.shopAddress.x}%`, top: `${selectedBanner.personalisation.shopAddress.y}%`, color: selectedBanner.personalisation.shopAddress.color, fontWeight: 600, fontSize: '11px' }}>
                      {profile.shopAddress || 'Shop Address'}
                    </div>
                  )}
                  {selectedBanner.personalisation?.mobile?.enabled && (
                    <div style={{ position: 'absolute', left: `${selectedBanner.personalisation.mobile.x}%`, top: `${selectedBanner.personalisation.mobile.y}%`, color: selectedBanner.personalisation.mobile.color, fontWeight: 700, fontSize: '12px' }}>
                      {profile.mobile || 'Mobile'}
                    </div>
                  )}
                </div>

                {/* Format & Size Controls */}
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '4px' }}>Output Format</label>
                    <select value={selectedFormat} onChange={(e) => setSelectedFormat(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                      <option value="JPG">JPG Image</option>
                      <option value="PDF">PDF Document</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '4px' }}>Output Size</label>
                    <select value={selectedSizeIdx} onChange={(e) => setSelectedSizeIdx(Number(e.target.value))} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                      {(selectedBanner.outputSizes?.length ? selectedBanner.outputSizes : [{ label: '1080 × 1080', width: 1080, height: 1080 }]).map((sz, i) => (
                        <option key={i} value={i}>{sz.label || `${sz.width} × ${sz.height}`}</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ padding: '10px', borderRadius: '8px', background: '#f8fafc', fontSize: '13px' }}>
                    <strong>Price:</strong> {selectedBanner.price > 0 ? `₹${selectedBanner.price} (Wallet)` : 'Free'}
                  </div>
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={handleDownload}
                    style={{ width: '100%', padding: '11px', borderRadius: '10px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 800, fontSize: '14px', cursor: 'pointer' }}
                  >
                    {isDownloading ? 'Generating...' : selectedBanner.price > 0 ? `Pay ₹${selectedBanner.price} & Download ${selectedFormat}` : `Download ${selectedFormat}`}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default SlidesBannersView;
