import React, { useState, useEffect } from 'react';
import Swal from 'sweetalert2';
import { API_URL } from '../../utils/apiClient';
import '../quicklinks/QuickLinksView.css';

const PdfFormView = ({ theme = 'light', currentUser, userId, onBalanceUpdate }) => {
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [processingId, setProcessingId] = useState(null);
  const isLightTheme = theme === 'light';

  const activeUser = currentUser || userId || localStorage.getItem('currentUser') || sessionStorage.getItem('userId') || sessionStorage.getItem('retailerId') || '';

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetch(`${API_URL}/api/pdf-forms`)
      .then((res) => res.json())
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          setForms(data.filter((item) => item.isActive !== false));
        }
      })
      .catch((err) => console.error('Error fetching PDF forms:', err))
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  const filteredForms = forms.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (item.title || '').toLowerCase().includes(q) ||
      (item.category || '').toLowerCase().includes(q)
    );
  });

  const resolvePdfFormUrl = (rawPath) => {
    if (!rawPath) return '';
    if (rawPath.startsWith('http')) return rawPath;
    const mapped = rawPath.startsWith('/uploads/pdf-forms/')
      ? `/api/pdf-forms/file/${rawPath.split('/').pop()}`
      : rawPath;
    return `${API_URL}${mapped}`;
  };

  const openPdfUrl = (form, dataOverride) => {
    const rawPdfPath = dataOverride?.pdfFile || form?.pdfFile;
    const pdfPath = rawPdfPath && rawPdfPath.startsWith('r2://')
      ? `/api/pdf-forms/${form._id}/asset/pdf`
      : rawPdfPath;
    if (!pdfPath) return;
    window.open(resolvePdfFormUrl(pdfPath), '_blank', 'noopener,noreferrer');
  };

  const handleOpenPdf = async (form) => {
    if (!form || processingId) return;
    const feeAmount = Number(form.fee) || 0;
    const itemId = form._id || form.id;

    if (feeAmount <= 0) {
      openPdfUrl(form);
      return;
    }

    if (!activeUser) {
      return Swal.fire({
        icon: 'warning',
        title: 'Login Required',
        text: 'Please log in to your account to access this PDF form.'
      });
    }

    const confirmRes = await Swal.fire({
      title: 'Visiting Fee Confirmation',
      html: `
        <div style="text-align: center; margin-top: 6px;">
          <div style="font-size: 15px; font-weight: 700; color: #1e293b; margin-bottom: 8px;">
            ${form.title}
          </div>
          <div style="background: #fff7ed; border: 1.5px solid #fed7aa; border-radius: 12px; padding: 12px; margin: 12px 0;">
            <div style="font-size: 13px; color: #9a3412; font-weight: 600;">Visiting Fee to Access:</div>
            <div style="font-size: 26px; font-weight: 900; color: #ea580c; margin-top: 4px;">
              ₹${feeAmount.toFixed(2)}
            </div>
            <div style="font-size: 12px; color: #64748b; margin-top: 6px;">
              This amount will be deducted directly from your wallet balance.
            </div>
          </div>
        </div>
      `,
      icon: 'info',
      showCancelButton: true,
      confirmButtonText: `💳 Pay ₹${feeAmount.toFixed(2)} & Open`,
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#ea580c',
      cancelButtonColor: '#64748b',
      reverseButtons: true
    });

    if (!confirmRes.isConfirmed) return;

    setProcessingId(itemId);
    try {
      const res = await fetch(`${API_URL}/api/pdf-forms/visit/${itemId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: activeUser })
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to process visiting fee deduction.');
      }

      if (typeof onBalanceUpdate === 'function' && data.walletBalance !== undefined) {
        onBalanceUpdate(data.walletBalance);
      }
      if (typeof window !== 'undefined' && data.walletBalance !== undefined) {
        window.dispatchEvent(new CustomEvent('walletUpdated', { detail: data.walletBalance }));
      }

      Swal.fire({
        icon: 'success',
        title: 'Fee Paid Successfully!',
        text: `₹${feeAmount.toFixed(2)} deducted. Opening PDF...`,
        timer: 1500,
        showConfirmButton: false,
        toast: true,
        position: 'top-end'
      });

      openPdfUrl(form, data);
    } catch (err) {
      console.error('Error visiting PDF form:', err);
      Swal.fire({
        icon: 'error',
        title: 'Payment Failed',
        text: err.message || 'Could not deduct visiting fee from wallet.'
      });
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className={`quick-links-container ${isLightTheme ? 'light-theme' : 'dark-theme'}`}>
      <div className="quick-links-header">
        <div>
          <h2 className="quick-links-title">PDF FORM</h2>
          <p className="quick-links-subtitle">View and download official PDF forms instantly</p>
        </div>
        <div className="quick-links-search-bar-wrap">
          <span className="quick-links-search-icon">🔍</span>
          <input
            type="text"
            className="quick-links-search-input"
            placeholder="Search in PDF FORM..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="quick-links-search-clear"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="quick-links-empty">Loading PDF forms...</div>
      ) : filteredForms.length === 0 ? (
        <div className="quick-links-empty">No PDF forms available right now.</div>
      ) : (
        <div className="quick-links-grid">
          {filteredForms.map((form) => {
            const imgSrc = form.img && form.img.startsWith('r2://')
              ? `${API_URL}/api/pdf-forms/${form._id}/asset/img`
              : resolvePdfFormUrl(form.img);
            return (
              <div
                key={form._id}
                className="quick-link-card"
                onClick={() => handleOpenPdf(form)}
                title={form.fee > 0 ? `Pay ₹${form.fee} & Open: ${form.title}` : `Open ${form.title}`}
                style={{ position: 'relative', overflow: 'hidden', flexDirection: 'column', alignItems: 'stretch', padding: 0 }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: '8px',
                    left: '8px',
                    background: form.fee > 0 ? '#f59e0b' : '#16a34a',
                    color: '#ffffff',
                    fontSize: '10px',
                    fontWeight: 800,
                    padding: '2px 8px',
                    borderRadius: '6px',
                    zIndex: 2
                  }}
                >
                  {form.fee > 0 ? `₹${form.fee}` : 'FREE'}
                </span>
                {form.category && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '8px',
                      right: '8px',
                      background: '#0f172a',
                      color: '#ffffff',
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '6px',
                      textTransform: 'uppercase',
                      zIndex: 2
                    }}
                  >
                    {form.category}
                  </span>
                )}
                <div style={{ height: '130px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
                  {imgSrc ? (
                    <img src={imgSrc} alt={form.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <span style={{ fontSize: '44px' }}>{form.icon || '📄'}</span>
                  )}
                </div>
                <div style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, fontSize: '14px' }}>
                  {form.title}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PdfFormView;
