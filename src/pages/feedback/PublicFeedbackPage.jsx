import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';

const API_URL = process.env.REACT_APP_API_URL || '';
const CATEGORIES = ['New Idea / Suggestion', 'Feedback / Experience', 'Complaint / Issue'];

const PublicFeedbackPage = () => {
  const { token } = useParams();
  const [checking, setChecking] = useState(true);
  const [linkValid, setLinkValid] = useState(false);
  const [linkError, setLinkError] = useState('');

  const [category, setCategory] = useState('Feedback / Experience');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [visitorName, setVisitorName] = useState('');
  const [visitorContact, setVisitorContact] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState('');
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    const verify = async () => {
      try {
        const res = await fetch(`${API_URL}/api/feedback/public/${token}`);
        const data = await res.json();
        if (res.ok && data.valid) {
          setLinkValid(true);
        } else {
          setLinkError(data.message || 'This feedback link is invalid or disabled.');
        }
      } catch {
        setLinkError('Unable to verify feedback link.');
      } finally {
        setChecking(false);
      }
    };
    verify();
  }, [token]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setSubmitError('Only JPG, JPEG, PNG, and PDF files are allowed.');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSubmitError('Maximum attachment size is 5 MB.');
      e.target.value = '';
      return;
    }
    setSubmitError('');
    setAttachment(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!subject.trim() || !details.trim()) {
      setSubmitError('Subject and Details are required.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('category', category);
      formData.append('subject', subject.trim());
      formData.append('details', details.trim());
      formData.append('visitorName', visitorName.trim());
      formData.append('visitorContact', visitorContact.trim());
      if (attachment) formData.append('attachment', attachment);

      const res = await fetch(`${API_URL}/api/feedback/public/${token}/submit`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to submit feedback.');
      setSubmittedId(data.submissionId);
    } catch (err) {
      setSubmitError(err.message || 'Failed to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#fafaf9', padding: '24px 16px', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ maxWidth: '580px', margin: '0 auto', background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '28px', boxShadow: '0 6px 24px rgba(15,23,42,0.06)' }}>
        <div style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '14px', marginBottom: '20px' }}>
          <div style={{ fontSize: '12px', fontWeight: 800, color: '#ea580c', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            MB Mitra One
          </div>
          <h2 style={{ margin: '4px 0 0', fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>
            Share Your Feedback
          </h2>
        </div>

        {checking ? (
          <p style={{ color: '#64748b', fontSize: '14px' }}>Verifying feedback link...</p>
        ) : !linkValid ? (
          <div style={{ padding: '16px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontWeight: 600, fontSize: '14px' }}>
            {linkError}
          </div>
        ) : submittedId ? (
          <div style={{ padding: '20px', borderRadius: '10px', background: '#dcfce7', border: '1px solid #86efac', color: '#166534', textAlign: 'center' }}>
            <h3 style={{ margin: '0 0 8px' }}>Thank You for Your Feedback!</h3>
            <p style={{ margin: 0, fontSize: '14px' }}>
              Your submission has been recorded. Reference ID: <strong>{submittedId}</strong>
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {submitError && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '13px', fontWeight: 600, marginBottom: '14px' }}>
                {submitError}
              </div>
            )}

            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>Subject *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Enter subject..."
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>Details *</label>
                <span style={{ fontSize: '12px', color: '#64748b' }}>{500 - details.length} left</span>
              </div>
              <textarea
                rows={4}
                required
                maxLength={500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Write your feedback..."
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Your Name (Optional)</label>
                <input
                  type="text"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="Name"
                  style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Contact (Optional)</label>
                <input
                  type="text"
                  value={visitorContact}
                  onChange={(e) => setVisitorContact(e.target.value)}
                  placeholder="Mobile or Email"
                  style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px', boxSizing: 'border-box' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '18px' }}>
              <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Attachment (Optional — JPG/PNG/PDF, max 5 MB)</label>
              <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={handleFileChange} />
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{ width: '100%', padding: '12px', borderRadius: '10px', border: 'none', background: '#ea580c', color: '#fff', fontWeight: 800, fontSize: '14.5px', cursor: 'pointer' }}
            >
              {submitting ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default PublicFeedbackPage;
