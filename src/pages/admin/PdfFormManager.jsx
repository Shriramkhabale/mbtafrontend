import React, { useState, useEffect } from 'react';
import { API_URL } from '../../utils/apiClient';

const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
};

const labelStyle = {
  display: 'block',
  fontWeight: 700,
  fontSize: '12.5px',
  color: '#1e293b',
  marginBottom: '6px'
};

const inputStyle = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#0f172a',
  fontSize: '13.5px',
  boxSizing: 'border-box'
};

const PdfFormManager = ({ apiFetch }) => {
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('form');
  const [icon, setIcon] = useState('📄');
  const [fee, setFee] = useState('0');
  const [order, setOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [pdfFile, setPdfFile] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [dragIndex, setDragIndex] = useState(null);

  const fetchForms = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/pdf-forms');
      const data = await res.json();
      if (Array.isArray(data)) setForms(data);
    } catch (err) {
      setError('Failed to load PDF forms.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForms();
  }, []);

  const resetForm = () => {
    setTitle('');
    setCategory('form');
    setIcon('📄');
    setFee('0');
    setOrder(0);
    setIsActive(true);
    setPdfFile(null);
    setImageFile(null);
    setEditingId(null);
    setError('');
  };

  const handleFileChange = (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) {
      setPdfFile(null);
      return;
    }
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError('Only valid PDF files (.pdf) are allowed.');
      e.target.value = '';
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('PDF file size must be 25 MB or less.');
      e.target.value = '';
      return;
    }
    setPdfFile(file);
  };

  const handleImageChange = (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) {
      setImageFile(null);
      return;
    }
    if (file.type && !file.type.startsWith('image/')) {
      setError('Only valid image files are allowed for the logo/icon.');
      e.target.value = '';
      return;
    }
    setImageFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!title.trim()) {
      setError('Title is required.');
      return;
    }
    if (!editingId && !pdfFile) {
      setError('Please upload a PDF file.');
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('category', category || 'form');
    formData.append('icon', icon || '📄');
    formData.append('fee', String(Number(fee) || 0));
    formData.append('order', String(Number(order) || 0));
    formData.append('isActive', String(isActive));
    if (pdfFile) {
      formData.append('pdfFile', pdfFile);
    }
    if (imageFile) {
      formData.append('image', imageFile);
    }

    setSubmitting(true);
    try {
      const url = editingId ? `${API_URL}/api/pdf-forms/${editingId}` : `${API_URL}/api/pdf-forms`;
      const method = editingId ? 'PUT' : 'POST';
      const token = sessionStorage.getItem('adminToken') || sessionStorage.getItem('sessionToken') || '';
      const res = await fetch(url, {
        method,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Failed to save PDF form.');
        return;
      }
      setSuccessMsg(editingId ? 'PDF Form updated successfully.' : 'PDF Form added successfully.');
      resetForm();
      fetchForms();
    } catch (err) {
      setError('Network error while saving PDF form.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item._id);
    setTitle(item.title || '');
    setCategory(item.category || 'form');
    setIcon(item.icon || '📄');
    setFee(String(item.fee || 0));
    setOrder(item.order || 0);
    setIsActive(item.isActive !== false);
    setPdfFile(null);
    setImageFile(null);
    setError('');
    setSuccessMsg('');
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this PDF Form?')) return;
    try {
      await apiFetch(`/api/pdf-forms/${id}`, { method: 'DELETE' });
      fetchForms();
    } catch {
      setError('Failed to delete PDF form.');
    }
  };

  const handleDrop = async (dropIndex) => {
    if (dragIndex === null || dragIndex === dropIndex) return;
    const reordered = [...forms];
    const [moved] = reordered.splice(dragIndex, 1);
    reordered.splice(dropIndex, 0, moved);
    setForms(reordered);
    setDragIndex(null);
    try {
      await apiFetch('/api/pdf-forms/reorder', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: reordered.map((f) => f._id) })
      });
    } catch {
      fetchForms();
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(340px, 1fr) minmax(380px, 1.2fr)', gap: '22px', padding: '8px 0', alignItems: 'start' }}>
      <form
        onSubmit={handleSubmit}
        style={{
          background: '#ffffff',
          padding: '24px',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
          color: '#0f172a'
        }}
      >
        <div style={{ marginBottom: '18px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
            {editingId ? '✏️ Edit PDF FORM' : '📄 Add PDF FORM'}
          </h3>
          <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#64748b' }}>
            Upload official PDF forms, icons, and fees for Retailer Panel
          </p>
        </div>

        <div style={{ marginBottom: '14px' }}>
          <label style={labelStyle}>Title / Display Name *</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. PAN Application Form 49A"
            style={inputStyle}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
          <div>
            <label style={labelStyle}>Category / Type</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="form"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Emoji / Fallback Icon</label>
            <input
              type="text"
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              placeholder="📄"
              style={inputStyle}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
          <div>
            <label style={labelStyle}>Visiting Fee (₹)</label>
            <input
              type="number"
              min="0"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              placeholder="0"
              style={inputStyle}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '24px' }}>
            <input
              id="pdf-form-active"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: '#10b981' }}
            />
            <label htmlFor="pdf-form-active" style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a', cursor: 'pointer' }}>
              Active
            </label>
          </div>
        </div>

        <div style={{
          marginBottom: '14px',
          padding: '12px',
          borderRadius: '10px',
          border: '1.5px dashed #cbd5e1',
          background: '#f8fafc',
          textAlign: 'center'
        }}>
          <label style={{ ...labelStyle, marginBottom: '6px' }}>Square Icon Photo / Logo (Optional)</label>
          <input type="file" accept="image/*" onChange={handleImageChange} style={{ color: '#0f172a', fontSize: '12.5px' }} />
        </div>

        <div style={{
          marginBottom: '16px',
          padding: '12px',
          borderRadius: '10px',
          border: '1.5px dashed #fb923c',
          background: '#fff7ed',
          textAlign: 'center'
        }}>
          <label style={{ ...labelStyle, color: '#c2410c', marginBottom: '6px' }}>
            {editingId ? 'Replace PDF File (Optional)' : 'Upload PDF File (.pdf) *'}
          </label>
          <input type="file" accept="application/pdf,.pdf" onChange={handleFileChange} style={{ color: '#0f172a', fontSize: '12.5px' }} />
        </div>

        {error && (
          <div style={{ color: '#dc2626', fontSize: '13px', marginBottom: '12px', fontWeight: 600, padding: '8px 12px', background: '#fef2f2', borderRadius: '8px' }}>
            {error}
          </div>
        )}
        {successMsg && (
          <div style={{ color: '#15803d', fontSize: '13px', marginBottom: '12px', fontWeight: 600, padding: '8px 12px', background: '#f0fdf4', borderRadius: '8px' }}>
            {successMsg}
          </div>
        )}

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="submit"
            disabled={submitting}
            style={{
              flex: 1,
              padding: '11px 18px',
              borderRadius: '10px',
              border: 'none',
              background: '#10b981',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '14px',
              cursor: 'pointer'
            }}
          >
            {submitting ? 'Saving...' : editingId ? 'Update PDF FORM' : '+ Add PDF FORM'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              style={{
                padding: '11px 16px',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#0f172a',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div
        style={{
          background: '#ffffff',
          padding: '24px',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
          color: '#0f172a'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
            Available PDF FORMS ({forms.length})
          </h3>
          <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Drag ☰ to reorder</span>
        </div>

        {loading ? (
          <p style={{ color: '#475569' }}>Loading PDF forms...</p>
        ) : forms.length === 0 ? (
          <p style={{ color: '#64748b' }}>No PDF forms uploaded yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {forms.map((item, idx) => (
              <div
                key={item._id}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(idx)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                  gap: '12px'
                }}
              >
                <span style={{ cursor: 'grab', color: '#64748b', fontSize: '16px' }}>☰</span>
                {item.img ? (
                  <img
                    src={item.img.startsWith('r2://') ? `${API_URL}/api/pdf-forms/${item._id}/asset/img` : (item.img.startsWith('http') ? item.img : `${API_URL}${item.img.startsWith('/uploads/pdf-forms/') ? `/api/pdf-forms/file/${item.img.split('/').pop()}` : item.img}`)}
                    alt={item.title}
                    style={{ width: '44px', height: '44px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                  />
                ) : (
                  <div style={{ width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '22px' }}>
                    {item.icon || '📄'}
                  </div>
                )}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a', marginBottom: '4px' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 7px', borderRadius: '5px', fontWeight: 700, fontSize: '10.5px', textTransform: 'uppercase' }}>
                      {item.category || 'form'}
                    </span>
                    <span style={{ background: item.fee > 0 ? '#fef3c7' : '#dcfce7', color: item.fee > 0 ? '#b45309' : '#15803d', padding: '2px 7px', borderRadius: '5px', fontWeight: 700, fontSize: '10.5px' }}>
                      {item.fee > 0 ? `₹${item.fee}` : 'FREE'}
                    </span>
                    <span>{item.originalFileName || 'PDF'} ({formatBytes(item.fileSize)})</span>
                    <span>• {item.isActive !== false ? 'Active' : 'Hidden'}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => handleEdit(item)}
                    style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: '#2563eb', color: '#ffffff', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item._id)}
                    style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: '#dc2626', color: '#ffffff', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PdfFormManager;
