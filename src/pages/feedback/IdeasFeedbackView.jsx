import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';

const API_URL = process.env.REACT_APP_API_URL || '';

const CATEGORIES = [
  { id: 'New Idea / Suggestion', icon: '💡', desc: 'Propose a new feature or improvement' },
  { id: 'Feedback / Experience', icon: '⭐', desc: 'Share your experience with MB Mitra' },
  { id: 'Complaint / Issue', icon: '⚠️', desc: 'Report a problem or service issue' }
];

const STATUS_BADGE = {
  Submitted: { bg: '#e0f2fe', color: '#0369a1' },
  'Under Review': { bg: '#fef3c7', color: '#b45309' },
  'In Progress': { bg: '#ede9fe', color: '#6d28d9' },
  Resolved: { bg: '#dcfce7', color: '#15803d' },
  Closed: { bg: '#f1f5f9', color: '#475569' }
};

const IdeasFeedbackView = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState('submit'); // 'submit' | 'submissions'
  const [category, setCategory] = useState('New Idea / Suggestion');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [successInfo, setSuccessInfo] = useState(null);

  const [submissions, setSubmissions] = useState([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewItem, setViewItem] = useState(null);

  // Feedback Link Dialog
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [links, setLinks] = useState([]);
  const [latestLinkUrl, setLatestLinkUrl] = useState('');
  const [generatingLink, setGeneratingLink] = useState(false);

  const userObj = JSON.parse(localStorage.getItem('user') || '{}');
  const currentUserId = localStorage.getItem('currentUser') || userObj?.userId || '';
  const token =
    localStorage.getItem('sessionToken') ||
    localStorage.getItem('token') ||
    localStorage.getItem('authToken') ||
    userObj?.sessionToken ||
    '';
  const authHeaders = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(currentUserId ? { 'x-user-id': currentUserId } : {})
  };

  const fetchSubmissions = useCallback(async () => {
    setLoadingSubs(true);
    try {
      const res = await fetch(`${API_URL}/api/feedback/my-submissions`, {
        headers: authHeaders
      });
      const data = await res.json();
      if (Array.isArray(data)) setSubmissions(data);
    } catch (err) {
      console.error('Failed to load submissions:', err);
    } finally {
      setLoadingSubs(false);
    }
  }, [token]);

  const fetchLinks = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/feedback/links`, {
        headers: authHeaders
      });
      const data = await res.json();
      if (Array.isArray(data)) setLinks(data);
    } catch (err) {
      console.error('Failed to load links:', err);
    }
  }, [token]);

  useEffect(() => {
    if (activeTab === 'submissions') fetchSubmissions();
  }, [activeTab, fetchSubmissions]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      Swal.fire('Invalid File', 'Only JPG, JPEG, PNG, and PDF files are allowed.', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      Swal.fire('File Too Large', 'Maximum attachment size is 5 MB.', 'error');
      e.target.value = '';
      return;
    }
    setAttachment(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !details.trim()) {
      Swal.fire('Required Fields', 'Please fill in both Subject and Details.', 'warning');
      return;
    }
    if (details.trim().length > 500) {
      Swal.fire('Character Limit', 'Details cannot exceed 500 characters.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('category', category);
      formData.append('subject', subject.trim());
      formData.append('details', details.trim());
      if (attachment) formData.append('attachment', attachment);

      const res = await fetch(`${API_URL}/api/feedback/submit`, {
        method: 'POST',
        headers: authHeaders,
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Submission failed.');

      setSuccessInfo(data.submission);
      setSubject('');
      setDetails('');
      setAttachment(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      Swal.fire('Submitted!', `Your submission ID is ${data.submission.submissionId}`, 'success');
    } catch (err) {
      Swal.fire('Error', err.message || 'Failed to submit feedback.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateLink = async () => {
    setGeneratingLink(true);
    try {
      const res = await fetch(`${API_URL}/api/feedback/links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to generate link.');
      const url = `${window.location.origin}/feedback/${data.rawToken}`;
      setLatestLinkUrl(url);
      fetchLinks();
      Swal.fire('Link Generated', 'Your secure public feedback link is ready.', 'success');
    } catch (err) {
      Swal.fire('Error', err.message, 'error');
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleToggleLink = async (linkId) => {
    try {
      const res = await fetch(`${API_URL}/api/feedback/links/${linkId}/toggle`, {
        method: 'PATCH',
        headers: authHeaders
      });
      if (res.ok) fetchLinks();
    } catch (err) {
      console.error(err);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    Swal.fire('Copied!', 'Feedback link copied to clipboard.', 'success');
  };

  const filteredSubs = submissions.filter((s) => {
    const matchStatus = statusFilter === 'All' || s.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      (s.submissionId || '').toLowerCase().includes(q) ||
      (s.subject || '').toLowerCase().includes(q) ||
      (s.category || '').toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  const brandOrange = '#ea580c';

  return (
    <div style={{ maxWidth: '1220px', margin: '0 auto', padding: '16px 20px', textAlign: 'left', maxHeight: 'calc(100vh - 135px)', overflowY: 'auto' }}>
      {/* Hero Header Card */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '20px 24px',
          marginBottom: '20px',
          boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: '#fff7ed',
              border: '1px solid #fed7aa',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '24px',
              flexShrink: 0
            }}
          >
            💡
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em' }}>
              Ideas & Feedback
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: '13.5px', color: '#64748b' }}>
              Share your ideas, suggestions and experiences to help us improve MB Mitra One.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              setShowLinkModal(true);
              fetchLinks();
            }}
            style={{
              padding: '10px 16px',
              borderRadius: '10px',
              border: `1px solid ${brandOrange}`,
              background: '#fff7ed',
              color: brandOrange,
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            🔗 Generate Feedback Link
          </button>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            style={{
              padding: '10px 16px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#0f172a',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            ← Back to Dashboard
          </button>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div
        style={{
          display: 'inline-flex',
          background: '#ffffff',
          padding: '5px',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          marginBottom: '20px',
          gap: '4px',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('submit')}
          style={{
            padding: '9px 20px',
            borderRadius: '8px',
            border: 'none',
            background: activeTab === 'submit' ? brandOrange : 'transparent',
            color: activeTab === 'submit' ? '#ffffff' : '#475569',
            fontWeight: 700,
            fontSize: '13.5px',
            cursor: 'pointer'
          }}
        >
          Submit Idea or Feedback
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('submissions')}
          style={{
            padding: '9px 20px',
            borderRadius: '8px',
            border: 'none',
            background: activeTab === 'submissions' ? brandOrange : 'transparent',
            color: activeTab === 'submissions' ? '#ffffff' : '#475569',
            fontWeight: 700,
            fontSize: '13.5px',
            cursor: 'pointer'
          }}
        >
          My Submissions
        </button>
      </div>

      {/* TAB 1: Submit Idea or Feedback (Two-Column Balanced Layout) */}
      {activeTab === 'submit' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', alignItems: 'start' }}>
          {/* Left: Form Card */}
          <div
            style={{
              gridColumn: 'span 2',
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '24px 28px',
              boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)'
            }}
          >
            {successInfo && (
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: '10px',
                  background: '#dcfce7',
                  border: '1px solid #86efac',
                  color: '#166534',
                  marginBottom: '20px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px'
                }}
              >
                <div>
                  <strong>Submission Received!</strong> Reference ID: <strong>{successInfo.submissionId}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('submissions')}
                  style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: '#15803d', color: '#fff', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}
                >
                  View in My Submissions →
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '10px' }}>
                  Select Submission Type <span style={{ color: brandOrange }}>*</span>
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
                  {CATEGORIES.map((cat) => {
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        style={{
                          textAlign: 'left',
                          padding: '12px 14px',
                          borderRadius: '12px',
                          border: active ? `2px solid ${brandOrange}` : '1px solid #e2e8f0',
                          background: active ? '#fff7ed' : '#f8fafc',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ fontSize: '18px', marginBottom: '4px' }}>{cat.icon}</div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: active ? brandOrange : '#0f172a' }}>{cat.id}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{cat.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
                  Subject <span style={{ color: brandOrange }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Enter a short, clear subject..."
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '14px',
                    background: '#f8fafc',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ marginBottom: '18px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                    Details <span style={{ color: brandOrange }}>*</span>
                  </label>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: details.length >= 480 ? '#b91c1c' : '#64748b' }}>
                    {500 - details.length} characters remaining
                  </span>
                </div>
                <textarea
                  rows={5}
                  required
                  maxLength={500}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Describe your idea, feedback, or issue in detail (max 500 characters)..."
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '14px',
                    background: '#f8fafc',
                    boxSizing: 'border-box',
                    resize: 'vertical'
                  }}
                />
              </div>

              <div style={{ marginBottom: '22px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
                  Attachment <span style={{ fontWeight: 500, color: '#64748b' }}>(Optional — JPG, JPEG, PNG, PDF • Max 5 MB)</span>
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    border: '1.5px dashed #cbd5e1',
                    borderRadius: '10px',
                    padding: '14px 16px',
                    background: '#f8fafc',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap'
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />
                  <span style={{ fontSize: '13px', color: attachment ? '#0f172a' : '#64748b', fontWeight: attachment ? 600 : 500 }}>
                    {attachment ? `📎 ${attachment.name} (${(attachment.size / 1024).toFixed(1)} KB)` : 'Click to attach a screenshot or document'}
                  </span>
                  {attachment ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAttachment(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      style={{ border: 'none', background: '#fee2e2', color: '#b91c1c', padding: '5px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Remove
                    </button>
                  ) : (
                    <span style={{ padding: '5px 12px', borderRadius: '6px', background: '#ffffff', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: 700, color: '#334155' }}>
                      Browse File
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
                <button
                  type="button"
                  onClick={() => {
                    setSubject('');
                    setDetails('');
                    setAttachment(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  style={{ padding: '10px 20px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontWeight: 600, fontSize: '13.5px', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    padding: '10px 26px',
                    borderRadius: '10px',
                    border: 'none',
                    background: brandOrange,
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '13.5px',
                    cursor: 'pointer',
                    boxShadow: '0 2px 10px rgba(234, 88, 12, 0.25)'
                  }}
                >
                  {submitting ? 'Submitting...' : 'Submit Feedback'}
                </button>
              </div>
            </form>
          </div>

          {/* Right: Info & Public Link Card */}
          <div style={{ display: 'grid', gap: '16px' }}>
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '20px', boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)' }}>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                Collect Customer Feedback
              </div>
              <p style={{ margin: '0 0 14px', fontSize: '13px', color: '#64748b', lineHeight: 1.5 }}>
                Generate a secure public link to collect feedback from walk-in customers or team members without requiring them to log in.
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowLinkModal(true);
                  fetchLinks();
                }}
                style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: `1px solid ${brandOrange}`, background: '#fff7ed', color: brandOrange, fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
              >
                🔗 Generate Feedback Link
              </button>
            </div>

            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '20px', boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)' }}>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '10px' }}>
                How It Works
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#475569', lineHeight: 1.7 }}>
                <li>Every submission receives a unique tracking ID.</li>
                <li>Track admin replies & status updates in <strong>My Submissions</strong>.</li>
                <li>Shared-link responses appear automatically in your list.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: My Submissions */}
      {activeTab === 'submissions' && (
        <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '22px', boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
            <input
              type="text"
              placeholder="Search by ID, subject, or type..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ flex: '1 1 240px', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
            >
              <option value="All">All Statuses</option>
              {Object.keys(STATUS_BADGE).map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          {loadingSubs ? (
            <p style={{ color: '#64748b', fontSize: '14px' }}>Loading submissions...</p>
          ) : filteredSubs.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '14px', textAlign: 'center', padding: '32px 0' }}>
              No submissions found.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                    <th style={{ padding: '10px' }}>Submission ID</th>
                    <th style={{ padding: '10px' }}>Type</th>
                    <th style={{ padding: '10px' }}>Subject</th>
                    <th style={{ padding: '10px' }}>Date & Time</th>
                    <th style={{ padding: '10px' }}>Source</th>
                    <th style={{ padding: '10px' }}>Status</th>
                    <th style={{ padding: '10px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSubs.map((s) => {
                    const badge = STATUS_BADGE[s.status] || STATUS_BADGE.Submitted;
                    return (
                      <tr key={s._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px', fontWeight: 700, color: '#0f172a' }}>{s.submissionId}</td>
                        <td style={{ padding: '10px', color: '#334155' }}>{s.category}</td>
                        <td style={{ padding: '10px', color: '#0f172a', fontWeight: 600 }}>{s.subject}</td>
                        <td style={{ padding: '10px', color: '#64748b' }}>{new Date(s.createdAt).toLocaleString('en-GB')}</td>
                        <td style={{ padding: '10px', color: '#475569' }}>{s.source === 'shared_link' ? 'Shared Link' : 'Direct'}</td>
                        <td style={{ padding: '10px' }}>
                          <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '11.5px', fontWeight: 700, background: badge.bg, color: badge.color }}>
                            {s.status}
                          </span>
                        </td>
                        <td style={{ padding: '10px' }}>
                          <button
                            type="button"
                            onClick={() => setViewItem(s)}
                            style={{ padding: '5px 12px', borderRadius: '6px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Generate Feedback Link Modal */}
      {showLinkModal &&
        createPortal(
          <div onClick={() => setShowLinkModal(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.7)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: '#ffffff', borderRadius: '14px', maxWidth: '560px', width: '100%', padding: '22px', maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>Generate Public Feedback Link</h3>
                <button type="button" onClick={() => setShowLinkModal(false)} style={{ border: 'none', background: 'transparent', fontSize: '18px', cursor: 'pointer' }}>×</button>
              </div>
              <p style={{ margin: '0 0 14px', fontSize: '13px', color: '#64748b' }}>
                Share this link with customers or visitors to collect feedback directly into your My Submissions list without requiring them to log in.
              </p>

              <button
                type="button"
                disabled={generatingLink}
                onClick={handleGenerateLink}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '13.5px', cursor: 'pointer', marginBottom: '14px' }}
              >
                {generatingLink ? 'Generating...' : '+ Generate New Feedback Link'}
              </button>

              {latestLinkUrl && (
                <div style={{ padding: '12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #cbd5e1', marginBottom: '14px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>Latest Generated URL:</div>
                  <div style={{ fontSize: '12.5px', wordBreak: 'break-all', color: '#0369a1', marginBottom: '8px' }}>{latestLinkUrl}</div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" onClick={() => copyToClipboard(latestLinkUrl)} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: '#0f172a', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                      Copy Link
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(`Please share your feedback here: ${latestLinkUrl}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ padding: '6px 12px', borderRadius: '6px', background: '#16a34a', color: '#fff', fontSize: '12px', fontWeight: 700, textDecoration: 'none' }}
                    >
                      Share on WhatsApp
                    </a>
                  </div>
                </div>
              )}

              <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>Your Generated Links ({links.length})</div>
              <div style={{ display: 'grid', gap: '8px' }}>
                {links.map((lnk) => (
                  <div key={lnk.linkId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12.5px' }}>
                    <div>
                      <strong>{lnk.linkId}</strong> • {lnk.submissionCount || 0} submissions
                      <div style={{ fontSize: '11px', color: '#64748b' }}>{new Date(lnk.createdAt).toLocaleDateString('en-GB')}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleLink(lnk.linkId)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '6px',
                        border: 'none',
                        background: lnk.isActive ? '#dcfce7' : '#fee2e2',
                        color: lnk.isActive ? '#166534' : '#b91c1c',
                        fontWeight: 700,
                        fontSize: '11.5px',
                        cursor: 'pointer'
                      }}
                    >
                      {lnk.isActive ? 'Active (Disable)' : 'Disabled (Enable)'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* View Submission Modal */}
      {viewItem &&
        createPortal(
          <div onClick={() => setViewItem(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.7)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: '#ffffff', borderRadius: '14px', maxWidth: '580px', width: '100%', padding: '22px', maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>{viewItem.submissionId}</h3>
                <button type="button" onClick={() => setViewItem(null)} style={{ border: 'none', background: 'transparent', fontSize: '18px', cursor: 'pointer' }}>×</button>
              </div>
              <div style={{ display: 'grid', gap: '8px', fontSize: '13.5px', color: '#334155' }}>
                <div><strong>Type:</strong> {viewItem.category}</div>
                {(viewItem.submitterName || viewItem.retailerName) && (
                  <div><strong>Submitted By:</strong> {viewItem.submitterName || viewItem.retailerName}</div>
                )}
                {(viewItem.submitterMobile || viewItem.retailerMobile) && (
                  <div><strong>Mobile:</strong> {viewItem.submitterMobile || viewItem.retailerMobile}</div>
                )}
                {viewItem.submitterEmail && (
                  <div><strong>Email:</strong> {viewItem.submitterEmail}</div>
                )}
                <div><strong>Subject:</strong> {viewItem.subject}</div>
                <div><strong>Status:</strong> {viewItem.status}</div>
                <div><strong>Submitted:</strong> {new Date(viewItem.createdAt).toLocaleString('en-GB')}</div>
                <div><strong>Details:</strong><p style={{ margin: '4px 0', whiteSpace: 'pre-line', background: '#f8fafc', padding: '10px', borderRadius: '8px' }}>{viewItem.details}</p></div>
                {viewItem.attachmentPath && (
                  <div>
                    <strong>Attachment:</strong>{' '}
                    <a href={`${API_URL}${viewItem.attachmentPath}`} target="_blank" rel="noreferrer" style={{ color: brandOrange, fontWeight: 700 }}>
                      {viewItem.attachmentName || 'View Attachment'}
                    </a>
                  </div>
                )}
                {viewItem.adminResponse && (
                  <div style={{ marginTop: '8px', padding: '12px', borderRadius: '8px', background: '#fff7ed', border: '1px solid #fed7aa' }}>
                    <strong style={{ color: brandOrange }}>Admin Response:</strong>
                    <p style={{ margin: '4px 0', color: '#0f172a' }}>{viewItem.adminResponse}</p>
                    {viewItem.respondedAt && (
                      <div style={{ fontSize: '11.5px', color: '#64748b' }}>Responded on {new Date(viewItem.respondedAt).toLocaleString('en-GB')}</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default IdeasFeedbackView;
