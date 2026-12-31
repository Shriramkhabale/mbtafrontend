import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import openQuickLink from '../../utils/openQuickLink';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const MyLinksSection = ({ activeUser, searchQuery = '' }) => {
  const navigate = useNavigate();
  const storageKey = `mbmitra_my_links_${activeUser || 'default'}`;
  const [myLinks, setMyLinks] = useState(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('link');
  const [url, setUrl] = useState('');
  const [icon, setIcon] = useState('🔗');
  const [imgData, setImgData] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(myLinks));
    } catch {
      // ignore storage quota errors
    }
  }, [myLinks, storageKey]);

  useEffect(() => {
    if (!activeUser) return;
    fetch(`${API_BASE}/api/quick-links/my-links/${encodeURIComponent(activeUser)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.data) && d.data.length > 0) {
          setMyLinks(d.data.map((x) => ({ id: x._id, _id: x._id, title: x.title, category: x.category, url: x.url, icon: x.icon, img: x.imgData })));
        } else if (d.success && Array.isArray(d.data) && d.data.length === 0 && myLinks.length > 0) {
          myLinks.forEach((item) => {
            fetch(`${API_BASE}/api/quick-links/my-links`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ userId: activeUser, title: item.title, category: item.category, url: item.url, icon: item.icon || '🔗', imgData: item.img || '' }),
            }).catch(() => {});
          });
        }
      })
      .catch(() => {});
  }, [activeUser]);

  const resetForm = () => {
    setTitle('');
    setCategory('link');
    setUrl('');
    setIcon('🔗');
    setImgData('');
    setEditingId(null);
    setError('');
    setShowForm(false);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImgData(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Title is required.');
      return;
    }
    if (!url.trim()) {
      setError('Link URL is required.');
      return;
    }
    const normalizedUrl = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    if (editingId) {
      setMyLinks((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? { ...item, title: title.trim(), category, url: normalizedUrl, icon: icon || '🔗', img: imgData || item.img }
            : item
        )
      );
      if (editingId && !String(editingId).startsWith('ml_')) {
        fetch(`${API_BASE}/api/quick-links/my-links/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: title.trim(), category, url: normalizedUrl, icon: icon || '🔗', imgData }),
        }).catch(() => {});
      }
    } else {
      const tempId = `ml_${Date.now()}`;
      setMyLinks((prev) => [
        { id: tempId, title: title.trim(), category, url: normalizedUrl, icon: icon || '🔗', img: imgData },
        ...prev
      ]);
      if (activeUser) {
        fetch(`${API_BASE}/api/quick-links/my-links`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: activeUser, title: title.trim(), category, url: normalizedUrl, icon: icon || '🔗', imgData }),
        })
          .then((r) => r.json())
          .then((d) => {
            if (d.success && d.data?._id) {
              setMyLinks((prev) => prev.map((it) => (it.id === tempId ? { ...it, id: d.data._id, _id: d.data._id } : it)));
            }
          })
          .catch(() => {});
      }
    }
    resetForm();
  };

  const handleEdit = (e, item) => {
    e.stopPropagation();
    setEditingId(item.id);
    setTitle(item.title || '');
    setCategory(item.category || 'link');
    setUrl(item.url || '');
    setIcon(item.icon || '🔗');
    setImgData(item.img || '');
    setShowForm(true);
  };

  const handleDelete = (e, id) => {
    e.stopPropagation();
    if (!window.confirm('Delete this link?')) return;
    setMyLinks((prev) => prev.filter((item) => item.id !== id));
    if (id && !String(id).startsWith('ml_')) {
      fetch(`${API_BASE}/api/quick-links/my-links/${id}`, { method: 'DELETE' }).catch(() => {});
    }
  };

  const filtered = myLinks.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (item.title || '').toLowerCase().includes(q) || (item.url || '').toLowerCase().includes(q);
  });

  return (
    <div style={{ marginTop: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '14px' }}>
        <button
          type="button"
          onClick={() => {
            if (showForm) resetForm();
            else setShowForm(true);
          }}
          style={{
            padding: '9px 18px',
            borderRadius: '10px',
            border: 'none',
            background: showForm ? '#64748b' : 'linear-gradient(135deg, #10b981, #059669)',
            color: '#ffffff',
            fontWeight: 800,
            fontSize: '13px',
            cursor: 'pointer'
          }}
        >
          {showForm ? '✕ Close Form' : '+ Add My Link'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          style={{
            background: '#ffffff',
            padding: '20px',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            marginBottom: '20px',
            maxWidth: '640px',
            marginLeft: 'auto',
            marginRight: 'auto',
            color: '#0f172a'
          }}
        >
          <h3 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: 800 }}>
            {editingId ? 'Edit My Link' : 'Add My Link'}
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Title / Display Name *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Income Tax Portal"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Category / Type</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              >
                <option value="link">Web Link / Portal</option>
                <option value="service">Service</option>
                <option value="video">Video Guide</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px', marginBottom: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Link URL *</label>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Emoji / Icon</label>
              <input
                type="text"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                placeholder="🔗"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>
          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Square Icon Photo / Logo (Optional)</label>
            <input type="file" accept="image/*" onChange={handleImageUpload} />
          </div>
          {error && <div style={{ color: '#dc2626', fontSize: '12.5px', fontWeight: 700, marginBottom: '10px' }}>{error}</div>}
          <button
            type="submit"
            style={{ padding: '9px 20px', borderRadius: '8px', border: 'none', background: '#10b981', color: '#ffffff', fontWeight: 800, cursor: 'pointer' }}
          >
            {editingId ? 'Update Link' : '+ Add Link'}
          </button>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="quick-links-empty">
          No personal links added yet. Click &quot;+ Add My Link&quot; to add your own quick links.
        </div>
      ) : (
        <div className="quick-links-grid my-links-grid">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="quick-link-card"
              onClick={() => openQuickLink(item.url, navigate)}
              title={`Open ${item.title}`}
              style={{ position: 'relative' }}
            >
              <div style={{ position: 'absolute', top: '8px', right: '8px', display: 'flex', gap: '4px', zIndex: 3 }}>
                <button
                  type="button"
                  onClick={(e) => handleEdit(e, item)}
                  style={{ padding: '2px 7px', borderRadius: '5px', border: 'none', background: '#2563eb', color: '#fff', fontSize: '10.5px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={(e) => handleDelete(e, item.id)}
                  style={{ padding: '2px 7px', borderRadius: '5px', border: 'none', background: '#dc2626', color: '#fff', fontSize: '10.5px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Del
                </button>
              </div>
              <div className="quick-link-media">
                {item.img ? (
                  <img src={item.img} alt={item.title} className="quick-link-img" />
                ) : (
                  <span className="quick-link-emoji">{item.icon || '🔗'}</span>
                )}
              </div>
              <div className="quick-link-title">{item.title}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyLinksSection;
