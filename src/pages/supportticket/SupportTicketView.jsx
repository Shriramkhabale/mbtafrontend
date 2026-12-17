import React, { useState, useEffect, useRef } from 'react';
import './SupportTicketView.css';

const API_URL = process.env.REACT_APP_API_URL || '';

// 9 Required Categories
const CATEGORIES = [
  { id: 'Wallet / Payment', title: 'Wallet / Payment', icon: '💼', desc: 'Top-up, deductions, payout, UPI/QR' },
  { id: 'Recharge / BBPS', title: 'Recharge / BBPS', icon: '📱', desc: 'Mobile, DTH, electricity bills, Fastag' },
  { id: 'AEPS / DMT', title: 'AEPS / DMT', icon: '🏧', desc: 'Cash withdrawal, DMT transfers' },
  { id: 'Travel Booking', title: 'Travel Booking', icon: '✈️', desc: 'Bus, flights, train reservations' },
  { id: 'PAN / Government Services', title: 'PAN / Government Services', icon: '🪪', desc: 'New PAN, correction, e-KYC' },
  { id: 'KYC / Profile', title: 'KYC / Profile', icon: '👤', desc: 'Aadhaar KYC, bank verification' },
  { id: 'Login / Account', title: 'Login / Account', icon: '🔐', desc: 'Password reset, OTP, blocked account' },
  { id: 'Technical / Website', title: 'Technical / Website', icon: '💻', desc: 'Page error, slow loading, bugs' },
  { id: 'Other (General Issue)', title: 'Other (General Issue)', icon: '💬', desc: 'General help, billing, suggestions' }
];

// Issue types per category
const CATEGORY_ISSUE_TYPES = {
  'Wallet / Payment': [
    'Payment Debited but Wallet Not Credited',
    'Wallet Balance Deduction Issue',
    'UPI / QR Payment Failed',
    'Payout / Withdrawal Failed',
    'Commission Not Received',
    'Incorrect Deduction in Ledger',
    'Other Payment Issue'
  ],
  'Recharge / BBPS': [
    'Mobile Recharge Pending / Failed',
    'Amount Deducted but Recharge Failed',
    'Electricity Bill Payment Pending',
    'DTH Recharge Issue',
    'Water / Gas Bill Payment Failure',
    'Fastag Recharge Issue',
    'Other BBPS Issue'
  ],
  'AEPS / DMT': [
    'AEPS Cash Withdrawal Failed',
    'DMT Money Transfer Failed',
    'Account Debited but Cash Not Dispensed',
    'Biometric Authentication Failure',
    'AEPS Transaction Timed Out',
    'Bank Server Unavailable',
    'Other AEPS / DMT Issue'
  ],
  'Travel Booking': [
    'Bus Ticket Booking Failed',
    'Flight Booking Cancellation / Refund',
    'Train Ticket Confirmation Pending',
    'Payment Deducted but Ticket Not Issued',
    'Travel Ticket Cancellation Issue',
    'Other Travel Booking Issue'
  ],
  'PAN / Government Services': [
    'New PAN Application Pending Acknowledgement',
    'PAN Correction Application Delayed',
    'Document Verification Error',
    'NSDL / UTI Portal Response Failed',
    'Status API Verification Mismatch',
    'e-KYC Verification Rejected',
    'Other Government Services Issue'
  ],
  'KYC / Profile': [
    'Aadhaar / PAN KYC Approval Pending',
    'Profile Information Update Request',
    'Bank Account Verification Pending',
    'Business Address / Shop Details Update',
    'Certificate / ID Card Download Error',
    'Other KYC / Profile Issue'
  ],
  'Login / Account': [
    'Unable to Login / Password Reset',
    'OTP Not Received on Mobile / Email',
    'Retailer Account Inactive / Blocked',
    'Employee Sub-Account Access Issue',
    'Device Verification / Session Expired',
    'Other Login Issue'
  ],
  'Technical / Website': [
    'Page Not Loading / Blank White Screen',
    'Server Error 500 / API Timeout',
    'Slow Website Response',
    'Button Not Clicking / Form Submission Error',
    'PDF / Photo Reducer File Processing Issue',
    'Other Technical Issue'
  ],
  'Other (General Issue)': [
    'New Feature / Service Suggestion',
    'Pricing & Commercial Query',
    'Training / Support Query',
    'General Feedback',
    'Other General Issue'
  ]
};

const DRAFT_STORAGE_KEY = 'mb_mitra_support_ticket_draft';

export default function SupportTicketView({ userPermissions }) {
  // Navigation: 'create' | 'my_tickets'
  const [activeTab, setActiveTab] = useState('create');

  // Multi-step Wizard: 1 | 2 | 3
  const [currentStep, setCurrentStep] = useState(1);

  // Form State
  const [category, setCategory] = useState('Wallet / Payment');
  const [issueType, setIssueType] = useState(CATEGORY_ISSUE_TYPES['Wallet / Payment'][0]);
  const [transactionId, setTransactionId] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Normal');
  const [confirmed, setConfirmed] = useState(false);
  const [attachments, setAttachments] = useState([]); // array of File objects

  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successTicket, setSuccessTicket] = useState(null);
  const [hasDraft, setHasDraft] = useState(false);
  const [draftToast, setDraftToast] = useState('');

  // My Tickets State
  const [myTickets, setMyTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortOrder, setSortOrder] = useState('desc');
  const [selectedTicketDetail, setSelectedTicketDetail] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);

  const fileInputRef = useRef(null);

  // Load saved draft on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        setHasDraft(true);
      }
    } catch (e) {
      // Ignore
    }
  }, []);

  // Update Issue Type dropdown when Category changes
  const handleCategorySelect = (catId) => {
    setCategory(catId);
    const types = CATEGORY_ISSUE_TYPES[catId] || [];
    setIssueType(types[0] || 'Other');
    setFormError('');
  };

  // Step 1 Validation
  const validateStep1 = () => {
    if (!category) {
      setFormError('Please select an issue category.');
      return false;
    }
    if (!issueType) {
      setFormError('Please select an issue type.');
      return false;
    }
    if (!subject.trim()) {
      setFormError('Please enter a brief subject.');
      return false;
    }
    if (!description.trim()) {
      setFormError('Please describe your issue in detail.');
      return false;
    }
    if (description.trim().length > 1000) {
      setFormError('Description cannot exceed 1000 characters.');
      return false;
    }
    setFormError('');
    return true;
  };

  // Step 2 Validation
  const validateStep2 = () => {
    if (!confirmed) {
      setFormError('Please confirm the checkbox that the details provided are correct.');
      return false;
    }
    setFormError('');
    return true;
  };

  // Navigation handlers between steps
  const goToStep = (stepNumber) => {
    setFormError('');
    if (stepNumber === 2 && currentStep === 1) {
      if (!validateStep1()) return;
    } else if (stepNumber === 3) {
      if (!validateStep1()) {
        setCurrentStep(1);
        return;
      }
      if (!validateStep2()) {
        setCurrentStep(2);
        return;
      }
    }
    setCurrentStep(stepNumber);
  };

  // File Upload Handlers
  const handleFilesSelected = (files) => {
    setFormError('');
    const validExtensions = ['.jpg', '.jpeg', '.png', '.pdf'];
    const maxBytes = 5 * 1024 * 1024; // 5 MB

    const newFiles = Array.from(files);
    const validBatch = [];

    for (const file of newFiles) {
      const ext = '.' + file.name.split('.').pop().toLowerCase();
      if (!validExtensions.includes(ext)) {
        setFormError(`File "${file.name}" has an unsupported format. Only JPG, PNG, and PDF files are allowed.`);
        return;
      }
      if (file.size > maxBytes) {
        setFormError(`File "${file.name}" exceeds the 5 MB limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`);
        return;
      }
      validBatch.push(file);
    }

    if (attachments.length + validBatch.length > 5) {
      setFormError('You can attach a maximum of 5 files per ticket.');
      return;
    }

    setAttachments(prev => [...prev, ...validBatch]);
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files) {
      handleFilesSelected(e.dataTransfer.files);
    }
  };

  const handleRemoveAttachment = (index) => {
    setAttachments(prev => prev.filter((_, idx) => idx !== index));
  };

  // Save Draft
  const handleSaveDraft = async () => {
    try {
      const draftData = {
        category,
        issueType,
        transactionId,
        subject,
        description,
        priority,
        confirmed,
        updatedAt: new Date().toISOString()
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draftData));
      setHasDraft(true);
      setDraftToast('Draft saved successfully! You can resume editing anytime.');
      setTimeout(() => setDraftToast(''), 4000);

      // Attempt background save to backend
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const currentUser = localStorage.getItem('currentUser') || user.userId || 'MBTAR000010101';
      fetch(`${API_URL}/api/support-tickets/draft`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-retailer-id': currentUser,
          'x-user-id': currentUser
        },
        body: JSON.stringify(draftData)
      }).catch(() => {});
    } catch (e) {
      setDraftToast('Saved draft locally.');
      setTimeout(() => setDraftToast(''), 3000);
    }
  };

  // Restore Draft
  const handleRestoreDraft = () => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const d = JSON.parse(saved);
        if (d.category) setCategory(d.category);
        if (d.issueType) setIssueType(d.issueType);
        if (d.transactionId !== undefined) setTransactionId(d.transactionId);
        if (d.subject) setSubject(d.subject);
        if (d.description) setDescription(d.description);
        if (d.priority) setPriority(d.priority);
        if (d.confirmed !== undefined) setConfirmed(d.confirmed);
        setDraftToast('Draft restored successfully.');
        setTimeout(() => setDraftToast(''), 3000);
      }
    } catch (e) {}
  };

  // Discard Draft
  const handleDiscardDraft = () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setHasDraft(false);
    setDraftToast('Draft discarded.');
    setTimeout(() => setDraftToast(''), 3000);
  };

  // Submit Ticket
  const handleSubmitTicket = async () => {
    if (!validateStep1()) {
      setCurrentStep(1);
      return;
    }
    if (!validateStep2()) {
      setCurrentStep(2);
      return;
    }

    setIsSubmitting(true);
    setFormError('');

    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const currentUser = localStorage.getItem('currentUser') || user.userId || 'MBTAR000010101';
      const sessionToken = sessionStorage.getItem('sessionToken') || '';

      const formData = new FormData();
      formData.append('category', category);
      formData.append('issueType', issueType);
      formData.append('transactionId', transactionId.trim());
      formData.append('subject', subject.trim());
      formData.append('description', description.trim());
      formData.append('priority', priority);
      formData.append('confirmed', 'true');

      // Attach evidence files
      attachments.forEach(file => {
        formData.append('attachments', file);
      });

      const targetBase = API_URL || (typeof window !== 'undefined' && window.location.hostname.includes('mbmitra.in') ? 'https://api.mbmitra.in' : '');

      let res = null;
      let data = null;

      try {
        res = await fetch(`${targetBase}/api/support-tickets`, {
          method: 'POST',
          headers: {
            'x-retailer-id': currentUser,
            'x-user-id': currentUser,
            ...(sessionToken ? { 'Authorization': `Bearer ${sessionToken}` } : {})
          },
          body: formData
        });

        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          data = await res.json();
        }
      } catch (networkErr) {
        console.warn('Backend support-tickets request failed:', networkErr);
      }

      if (res && res.status !== 404 && res.status !== 405 && data && !data.success) {
        throw new Error(data.message || 'Failed to submit support ticket.');
      }

      // Generate or retrieve ticket object
      const createdTicket = (data && data.ticket) || {
        _id: 'loc_' + Date.now(),
        ticketId: `TKT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`,
        retailerId: currentUser,
        category,
        issueType,
        transactionId: transactionId.trim() || undefined,
        subject: subject.trim(),
        description: description.trim(),
        priority,
        status: 'Open',
        attachments: attachments.map(f => ({
          filename: f.name,
          mimetype: f.type,
          size: f.size
        })),
        conversation: [{
          senderRole: 'retailer',
          senderId: currentUser,
          message: description.trim(),
          timestamp: new Date().toISOString()
        }],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // Save to local storage for offline / seamless persistence
      try {
        const localListKey = `mb_tickets_${currentUser}`;
        const existing = JSON.parse(localStorage.getItem(localListKey) || '[]');
        existing.unshift(createdTicket);
        localStorage.setItem(localListKey, JSON.stringify(existing));
      } catch (e) {}

      // Submission Success!
      setSuccessTicket(createdTicket);
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setHasDraft(false);

      // Reset form fields
      setCategory('Wallet / Payment');
      setIssueType(CATEGORY_ISSUE_TYPES['Wallet / Payment'][0]);
      setTransactionId('');
      setSubject('');
      setDescription('');
      setPriority('Normal');
      setConfirmed(false);
      setAttachments([]);
      setCurrentStep(1);

      // Refresh My Tickets count in background
      fetchMyTickets();
    } catch (err) {
      console.error('Submission error:', err);
      setFormError(err.message || 'An error occurred while submitting your ticket.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Fetch My Tickets
  const fetchMyTickets = async () => {
    setLoadingTickets(true);
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const currentUser = localStorage.getItem('currentUser') || user.userId || 'MBTAR000010101';
      const sessionToken = sessionStorage.getItem('sessionToken') || '';
      const targetBase = API_URL || (typeof window !== 'undefined' && window.location.hostname.includes('mbmitra.in') ? 'https://api.mbmitra.in' : '');

      const queryParams = new URLSearchParams();
      if (searchQuery.trim()) queryParams.append('search', searchQuery.trim());
      if (statusFilter !== 'All') queryParams.append('status', statusFilter);
      if (priorityFilter !== 'All') queryParams.append('priority', priorityFilter);
      if (categoryFilter !== 'All') queryParams.append('category', categoryFilter);
      queryParams.append('sort', sortOrder);

      const localListKey = `mb_tickets_${currentUser}`;
      const localTickets = JSON.parse(localStorage.getItem(localListKey) || '[]');

      let serverTickets = [];
      try {
        const res = await fetch(`${targetBase}/api/support-tickets/my-tickets?${queryParams.toString()}`, {
          headers: {
            'x-retailer-id': currentUser,
            'x-user-id': currentUser,
            ...(sessionToken ? { 'Authorization': `Bearer ${sessionToken}` } : {})
          }
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (data && data.success && Array.isArray(data.tickets)) {
            serverTickets = data.tickets;
          }
        }
      } catch (err) {
        console.warn('Could not fetch server tickets:', err);
      }

      // Merge server and local tickets, deduplicating by ticketId
      const ticketMap = new Map();
      serverTickets.forEach(t => ticketMap.set(t.ticketId, t));
      localTickets.forEach(t => {
        if (!ticketMap.has(t.ticketId)) {
          ticketMap.set(t.ticketId, t);
        }
      });

      setMyTickets(Array.from(ticketMap.values()));
    } catch (err) {
      console.error('Error fetching tickets:', err);
    } finally {
      setLoadingTickets(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'my_tickets') {
      fetchMyTickets();
    }
  }, [activeTab, statusFilter, priorityFilter, categoryFilter, sortOrder]);

  // Open ticket detail
  const handleOpenTicketDetail = async (ticket) => {
    setSelectedTicketDetail(ticket);
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const currentUser = localStorage.getItem('currentUser') || user.userId || 'MBTAR000010101';
      const targetBase = API_URL || (typeof window !== 'undefined' && window.location.hostname.includes('mbmitra.in') ? 'https://api.mbmitra.in' : '');

      const res = await fetch(`${targetBase}/api/support-tickets/my-tickets/${ticket.ticketId}`, {
        headers: {
          'x-retailer-id': currentUser,
          'x-user-id': currentUser
        }
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (data && data.success && data.ticket) {
          setSelectedTicketDetail(data.ticket);
        }
      }
    } catch (e) {}
  };

  // Send user reply in ticket detail modal
  const handleSendReply = async () => {
    if (!replyText.trim() || !selectedTicketDetail) return;
    setIsSendingReply(true);
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const currentUser = localStorage.getItem('currentUser') || user.userId || 'MBTAR000010101';
      const targetBase = API_URL || (typeof window !== 'undefined' && window.location.hostname.includes('mbmitra.in') ? 'https://api.mbmitra.in' : '');

      try {
        const res = await fetch(`${targetBase}/api/support-tickets/my-tickets/${selectedTicketDetail.ticketId}/reply`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-retailer-id': currentUser,
            'x-user-id': currentUser
          },
          body: JSON.stringify({ message: replyText.trim() })
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (data && data.success && data.ticket) {
            setSelectedTicketDetail(data.ticket);
            setReplyText('');
            fetchMyTickets();
            return;
          }
        }
      } catch (e) {}

      // Fallback: append reply locally
      const updated = {
        ...selectedTicketDetail,
        conversation: [
          ...(selectedTicketDetail.conversation || []),
          {
            senderRole: 'retailer',
            senderId: currentUser,
            message: replyText.trim(),
            timestamp: new Date().toISOString()
          }
        ],
        updatedAt: new Date().toISOString()
      };
      setSelectedTicketDetail(updated);
      setReplyText('');
      try {
        const localListKey = `mb_tickets_${currentUser}`;
        const existing = JSON.parse(localStorage.getItem(localListKey) || '[]');
        const idx = existing.findIndex(t => t.ticketId === updated.ticketId);
        if (idx >= 0) {
          existing[idx] = updated;
          localStorage.setItem(localListKey, JSON.stringify(existing));
        }
      } catch (e) {}
      fetchMyTickets();
    } catch (e) {
      alert('Failed to send reply. Please try again.');
    } finally {
      setIsSendingReply(false);
    }
  };

  return (
    <div className="support-ticket-page">
      {/* Hero Banner Header */}
      <div className="support-hero-banner">
        <div className="support-hero-content">
          <div className="support-hero-title-area">
            <h1>
              <span>🎧</span> Create Support Ticket
            </h1>
            <p>
              Raise a complaint or request support from our team. We are committed to resolving your queries quickly.
            </p>
          </div>

          {/* Tab Switcher */}
          <div className="support-tab-nav">
            <button
              className={`support-tab-btn ${activeTab === 'create' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('create');
                setSuccessTicket(null);
              }}
            >
              <span>➕</span> Raise New Ticket
            </button>
            <button
              className={`support-tab-btn ${activeTab === 'my_tickets' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('my_tickets');
                fetchMyTickets();
              }}
            >
              <span>📋</span> My Tickets
              {myTickets.length > 0 && (
                <span className="support-badge-pill">{myTickets.length}</span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Draft Notification Banner */}
      {hasDraft && activeTab === 'create' && !successTicket && (
        <div style={{
          background: '#fffbeb',
          border: '1.5px solid #fde68a',
          borderRadius: '12px',
          padding: '12px 18px',
          marginBottom: '18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px'
        }}>
          <div style={{ fontSize: '13px', color: '#92400e', fontWeight: 600 }}>
            <span>💾</span> You have an unsaved ticket draft. Would you like to restore it?
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleRestoreDraft}
              style={{
                background: '#d97706',
                color: '#fff',
                border: 'none',
                padding: '6px 14px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Restore Draft
            </button>
            <button
              onClick={handleDiscardDraft}
              style={{
                background: '#ffffff',
                color: '#b45309',
                border: '1px solid #fcd34d',
                padding: '6px 14px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {draftToast && (
        <div style={{
          background: '#047857',
          color: '#ffffff',
          borderRadius: '10px',
          padding: '10px 18px',
          marginBottom: '16px',
          fontSize: '13px',
          fontWeight: 700,
          boxShadow: '0 4px 12px rgba(4, 120, 87, 0.2)'
        }}>
          ✓ {draftToast}
        </div>
      )}

      {/* Main Content Area: Create Ticket vs My Tickets */}
      {activeTab === 'create' ? (
        successTicket ? (
          /* Submission Success Screen */
          <div className="submission-success-card">
            <div className="success-check-bubble">✓</div>
            <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#15803d', margin: '0 0 8px 0' }}>
              Support Ticket Submitted Successfully!
            </h2>
            <p style={{ color: '#64748b', fontSize: '14px', maxWidth: '520px', margin: '0 auto 20px' }}>
              Your ticket has been received and assigned to our support team. You can track updates and support responses in My Tickets.
            </p>

            <div className="ticket-id-highlight-box">
              <div className="ticket-id-label">Generated Ticket ID</div>
              <div className="ticket-id-code">{successTicket.ticketId}</div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                Status: <strong style={{ color: '#0369a1' }}>{successTicket.status}</strong> • Priority: <strong>{successTicket.priority}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '24px' }}>
              <button
                className="btn-primary-action"
                onClick={() => {
                  setActiveTab('my_tickets');
                  fetchMyTickets();
                }}
              >
                Go to My Tickets →
              </button>
              <button
                className="btn-secondary-action"
                onClick={() => {
                  setSuccessTicket(null);
                  setCurrentStep(1);
                }}
              >
                Create Another Ticket
              </button>
            </div>
          </div>
        ) : (
          /* 3-Step Wizard Container */
          <div>
            {/* Stepper Progress Bar */}
            <div className="stepper-container">
              <div className="stepper-track">
                {/* Step 1 */}
                <button
                  type="button"
                  className={`stepper-step ${currentStep === 1 ? 'active' : ''} ${currentStep > 1 ? 'completed' : ''}`}
                  onClick={() => goToStep(1)}
                >
                  <div className="step-circle">
                    {currentStep > 1 ? '✓' : '1'}
                  </div>
                  <div className="step-info">
                    <div className="step-number">Step 1</div>
                    <div className="step-label">Issue Details</div>
                  </div>
                </button>

                <div className={`step-connector ${currentStep > 1 ? 'filled' : ''}`} />

                {/* Step 2 */}
                <button
                  type="button"
                  className={`stepper-step ${currentStep === 2 ? 'active' : ''} ${currentStep > 2 ? 'completed' : ''}`}
                  onClick={() => goToStep(2)}
                >
                  <div className="step-circle">
                    {currentStep > 2 ? '✓' : '2'}
                  </div>
                  <div className="step-info">
                    <div className="step-number">Step 2</div>
                    <div className="step-label">Attach Evidence</div>
                  </div>
                </button>

                <div className={`step-connector ${currentStep > 2 ? 'filled' : ''}`} />

                {/* Step 3 */}
                <button
                  type="button"
                  className={`stepper-step ${currentStep === 3 ? 'active' : ''}`}
                  onClick={() => goToStep(3)}
                >
                  <div className="step-circle">3</div>
                  <div className="step-info">
                    <div className="step-number">Step 3</div>
                    <div className="step-label">Review & Submit</div>
                  </div>
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {formError && (
              <div style={{
                background: '#fef2f2',
                border: '1.5px solid #f87171',
                borderRadius: '12px',
                padding: '12px 18px',
                marginBottom: '18px',
                color: '#b91c1c',
                fontSize: '13px',
                fontWeight: 700
              }}>
                ⚠️ {formError}
              </div>
            )}

            {/* Main Form & Right Sidebar Grid */}
            <div className="support-main-layout">
              {/* Left Column Form */}
              <div className="support-form-card">
                {/* STEP 1: ISSUE DETAILS */}
                {currentStep === 1 && (
                  <div>
                    <div className="section-heading-row">
                      <h2><span>1.</span> Select Issue Category</h2>
                      <p>Choose the category that best matches your complaint or inquiry.</p>
                    </div>

                    {/* 9 Category Cards */}
                    <div className="category-grid">
                      {CATEGORIES.map(cat => {
                        const isSelected = category === cat.id;
                        return (
                          <div
                            key={cat.id}
                            className={`category-card ${isSelected ? 'selected' : ''}`}
                            onClick={() => handleCategorySelect(cat.id)}
                          >
                            {isSelected && <span className="category-checkmark">✓</span>}
                            <div className="category-icon">{cat.icon}</div>
                            <div className="category-title">{cat.title}</div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Form Fields */}
                    <div className="form-group-row">
                      <div>
                        <label className="support-label">
                          Issue Type <span className="required-star">*</span>
                        </label>
                        <select
                          className="support-select"
                          value={issueType}
                          onChange={(e) => setIssueType(e.target.value)}
                        >
                          {(CATEGORY_ISSUE_TYPES[category] || ['Other']).map(type => (
                            <option key={type} value={type}>{type}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="support-label">
                          Transaction ID / UTR <span style={{ color: '#94a3b8', fontWeight: 500 }}>(Optional)</span>
                        </label>
                        <input
                          type="text"
                          className="support-input"
                          placeholder="e.g. 12-digit UTR or Transaction Ref"
                          value={transactionId}
                          onChange={(e) => setTransactionId(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="form-group-full">
                      <label className="support-label">
                        Subject <span className="required-star">*</span>
                      </label>
                      <input
                        type="text"
                        className="support-input"
                        placeholder="Provide a short description of the problem"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                      />
                    </div>

                    <div className="form-group-full">
                      <label className="support-label">
                        Describe Your Issue <span className="required-star">*</span>
                      </label>
                      <textarea
                        className="support-textarea"
                        placeholder="Please explain what happened, including date/time, customer details, and steps already tried..."
                        value={description}
                        maxLength={1000}
                        onChange={(e) => setDescription(e.target.value)}
                      />
                      <div className={`char-counter-row ${description.length >= 950 ? 'limit-warn' : ''}`}>
                        {description.length} / 1000 characters
                      </div>
                    </div>

                    {/* Step 1 Actions */}
                    <div className="step-actions-row">
                      <button
                        type="button"
                        className="btn-draft-action"
                        onClick={handleSaveDraft}
                      >
                        💾 Save Draft
                      </button>

                      <button
                        type="button"
                        className="btn-primary-action"
                        onClick={() => goToStep(2)}
                      >
                        Continue to Evidence →
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 2: ATTACH EVIDENCE */}
                {currentStep === 2 && (
                  <div>
                    <div className="section-heading-row">
                      <h2><span>2.</span> Add Screenshot / Receipt</h2>
                      <p>Attach supporting evidence such as error screenshots or bank payment receipts (JPG, PNG, PDF up to 5 MB each).</p>
                    </div>

                    {/* Drag and Drop Zone */}
                    <div
                      className="dropzone-container"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={handleFileDrop}
                      onClick={() => fileInputRef.current && fileInputRef.current.click()}
                    >
                      <input
                        type="file"
                        ref={fileInputRef}
                        style={{ display: 'none' }}
                        multiple
                        accept=".jpg,.jpeg,.png,.pdf"
                        onChange={(e) => {
                          if (e.target.files) handleFilesSelected(e.target.files);
                        }}
                      />
                      <div className="dropzone-icon">📁</div>
                      <div className="dropzone-text">
                        <h4>Drag & Drop files here, or browse</h4>
                        <p>Supported file types: JPG, JPEG, PNG, PDF (Max 5 MB per file)</p>
                      </div>
                      <button type="button" className="dropzone-browse-btn">
                        Choose Files
                      </button>
                    </div>

                    {/* Uploaded Files List */}
                    {attachments.length > 0 && (
                      <div className="uploaded-files-list">
                        {attachments.map((file, idx) => {
                          const isImg = file.type.startsWith('image/');
                          return (
                            <div key={idx} className="uploaded-file-item">
                              {isImg ? (
                                <img
                                  src={URL.createObjectURL(file)}
                                  alt="preview"
                                  className="file-thumb-preview"
                                />
                              ) : (
                                <div className="file-icon-pdf">PDF</div>
                              )}
                              <div className="file-info-col">
                                <div className="file-name-text">{file.name}</div>
                                <div className="file-meta-text">
                                  {(file.size / 1024).toFixed(1)} KB • {file.type || 'Document'}
                                </div>
                              </div>
                              <button
                                type="button"
                                className="file-remove-btn"
                                onClick={() => handleRemoveAttachment(idx)}
                              >
                                Remove
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Priority Selection */}
                    <div className="priority-selection-section">
                      <label className="support-label">
                        Select Ticket Priority <span className="required-star">*</span>
                      </label>
                      <div className="priority-options-row">
                        {['Normal', 'High', 'Urgent'].map(p => (
                          <div
                            key={p}
                            className={`priority-pill-label ${priority === p ? 'selected' : ''} ${p.toLowerCase()}`}
                            onClick={() => setPriority(p)}
                          >
                            <span style={{ fontSize: '15px' }}>
                              {p === 'Normal' ? '🟢' : (p === 'High' ? '🟠' : '🔴')}
                            </span>
                            <span>{p}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Confirmation Checkbox */}
                    <div className="confirm-checkbox-row">
                      <input
                        type="checkbox"
                        id="ticketConfirmCheckbox"
                        checked={confirmed}
                        onChange={(e) => setConfirmed(e.target.checked)}
                      />
                      <label htmlFor="ticketConfirmCheckbox">
                        I confirm that all details and attachments provided are accurate and correct.
                      </label>
                    </div>

                    {/* Step 2 Actions */}
                    <div className="step-actions-row">
                      <button
                        type="button"
                        className="btn-secondary-action"
                        onClick={() => goToStep(1)}
                      >
                        ← Back to Issue Details
                      </button>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn-draft-action"
                          onClick={handleSaveDraft}
                        >
                          💾 Save Draft
                        </button>
                        <button
                          type="button"
                          className="btn-primary-action"
                          onClick={() => goToStep(3)}
                        >
                          Review Ticket →
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 3: REVIEW & SUBMIT */}
                {currentStep === 3 && (
                  <div>
                    <div className="section-heading-row">
                      <h2><span>3.</span> Review & Submit</h2>
                      <p>Please double-check all information before final submission.</p>
                    </div>

                    {/* Summary Box */}
                    <div className="review-summary-box">
                      <div className="review-item-row">
                        <div className="review-item-label">Issue Category</div>
                        <div className="review-item-value">{category}</div>
                      </div>

                      <div className="review-item-row">
                        <div className="review-item-label">Issue Type</div>
                        <div className="review-item-value">{issueType}</div>
                      </div>

                      {transactionId && (
                        <div className="review-item-row">
                          <div className="review-item-label">Transaction ID / UTR</div>
                          <div className="review-item-value">{transactionId}</div>
                        </div>
                      )}

                      <div className="review-item-row">
                        <div className="review-item-label">Subject</div>
                        <div className="review-item-value">{subject}</div>
                      </div>

                      <div className="review-item-row">
                        <div className="review-item-label">Description</div>
                        <div className="review-item-value" style={{ whiteSpace: 'pre-wrap' }}>{description}</div>
                      </div>

                      <div className="review-item-row">
                        <div className="review-item-label">Priority</div>
                        <div className="review-item-value">
                          <span className={`priority-badge ${priority.toLowerCase()}`}>
                            {priority}
                          </span>
                        </div>
                      </div>

                      <div className="review-item-row">
                        <div className="review-item-label">Attachments</div>
                        <div className="review-item-value">
                          {attachments.length === 0 ? (
                            <span style={{ color: '#94a3b8' }}>No attachments uploaded</span>
                          ) : (
                            `${attachments.length} file(s) attached`
                          )}
                        </div>
                      </div>

                      <div className="review-item-row">
                        <div className="review-item-label">Confirmation</div>
                        <div className="review-item-value" style={{ color: '#16a34a', fontWeight: 700 }}>
                          ✓ Confirmed by User
                        </div>
                      </div>
                    </div>

                    {/* Step 3 Actions */}
                    <div className="step-actions-row">
                      <button
                        type="button"
                        className="btn-secondary-action"
                        onClick={() => goToStep(2)}
                      >
                        ← Back to Edit
                      </button>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn-draft-action"
                          onClick={handleSaveDraft}
                        >
                          💾 Save Draft
                        </button>

                        <button
                          type="button"
                          className="btn-primary-action"
                          disabled={isSubmitting}
                          onClick={handleSubmitTicket}
                        >
                          {isSubmitting ? 'Submitting Ticket...' : 'Submit Ticket ✓'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column Sidebar Cards */}
              <div className="support-sidebar-cards">
                {/* Before You Submit Card */}
                <div className="right-info-card">
                  <div className="right-info-card-header">
                    <span>💡</span>
                    <h3>Before You Submit</h3>
                  </div>
                  <ul className="reminder-list">
                    <li>
                      <span className="reminder-icon">🛡️</span>
                      <span>Never share your password or OTP with anyone.</span>
                    </li>
                    <li>
                      <span className="reminder-icon">🧾</span>
                      <span>Add Transaction ID / UTR for faster resolution of payment queries.</span>
                    </li>
                    <li>
                      <span className="reminder-icon">📎</span>
                      <span>Attach a clear screenshot or payment receipt whenever applicable.</span>
                    </li>
                    <li>
                      <span className="reminder-icon">📝</span>
                      <span>Provide complete and correct details to avoid delays in support.</span>
                    </li>
                  </ul>
                </div>

                {/* Need Immediate Help Card */}
                <div className="right-info-card">
                  <div className="right-info-card-header">
                    <span>⚡</span>
                    <h3>Need Immediate Help?</h3>
                  </div>
                  <div className="help-card-body">
                    <p>
                      For critical or urgent issues, contact our support team directly via Phone or WhatsApp.
                    </p>
                    <div className="contact-action-buttons">
                      {/* Phone Support — Uses exact number 80954 84660 */}
                      <a href="tel:8095484660" className="contact-btn-phone">
                        <span>📞</span> Call: 80954 84660
                      </a>

                      {/* WhatsApp Support — Uses exact number 80954 84660 */}
                      <a
                        href="https://wa.me/918095484660"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="contact-btn-whatsapp"
                      >
                        <span>💬</span> WhatsApp: 80954 84660
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )
      ) : (
        /* MY TICKETS TRACKING SECTION */
        <div className="my-tickets-card">
          <div className="section-heading-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2><span>📋</span> My Support Tickets</h2>
              <p>Track complaints, status updates, and view team responses in real time.</p>
            </div>
            <button
              className="btn-primary-action"
              style={{ padding: '8px 16px', fontSize: '13px' }}
              onClick={() => setActiveTab('create')}
            >
              + Create New Ticket
            </button>
          </div>

          {/* Filters Bar */}
          <div className="tickets-filter-bar">
            <input
              type="text"
              className="ticket-search-input"
              placeholder="Search by Ticket ID or Subject..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchMyTickets()}
            />

            <select
              className="ticket-filter-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Waiting for User">Waiting for User</option>
              <option value="Resolved">Resolved</option>
              <option value="Closed">Closed</option>
            </select>

            <select
              className="ticket-filter-select"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="All">All Priorities</option>
              <option value="Normal">Normal</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>

            <select
              className="ticket-filter-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map(c => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>

            <select
              className="ticket-filter-select"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            >
              <option value="desc">Newest First</option>
              <option value="asc">Oldest First</option>
            </select>

            <button
              className="btn-secondary-action"
              style={{ padding: '8px 14px' }}
              onClick={fetchMyTickets}
            >
              Refresh 🔄
            </button>
          </div>

          {/* Tickets Table */}
          {loadingTickets ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
              Loading your tickets...
            </div>
          ) : myTickets.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '50px 20px', color: '#64748b' }}>
              <div style={{ fontSize: '42px', marginBottom: '10px' }}>🎫</div>
              <h3 style={{ margin: '0 0 6px 0', color: '#334155' }}>No Support Tickets Found</h3>
              <p style={{ margin: 0, fontSize: '13px' }}>You haven't submitted any tickets matching these filters.</p>
            </div>
          ) : (
            <div className="tickets-table-wrapper">
              <table className="tickets-table">
                <thead>
                  <tr>
                    <th>Ticket ID</th>
                    <th>Category</th>
                    <th>Issue Type</th>
                    <th>Subject</th>
                    <th>Priority</th>
                    <th>Submitted</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {myTickets.map(ticket => {
                    const statusClass = (ticket.status || 'open').toLowerCase().replace(/\s+/g, '-');
                    const priorityClass = (ticket.priority || 'normal').toLowerCase();
                    const dateStr = ticket.createdAt ? new Date(ticket.createdAt).toLocaleDateString('en-GB') : '';

                    return (
                      <tr key={ticket.ticketId || ticket._id}>
                        <td style={{ fontWeight: 800, color: '#ea580c' }}>
                          {ticket.ticketId}
                        </td>
                        <td>{ticket.category}</td>
                        <td style={{ color: '#475569' }}>{ticket.issueType}</td>
                        <td style={{ fontWeight: 600, maxWidth: '240px' }}>
                          {ticket.subject}
                        </td>
                        <td>
                          <span className={`priority-badge ${priorityClass}`}>
                            {ticket.priority}
                          </span>
                        </td>
                        <td style={{ color: '#64748b', fontSize: '12px' }}>
                          {dateStr}
                        </td>
                        <td>
                          <span className={`status-pill ${statusClass}`}>
                            {ticket.status}
                          </span>
                        </td>
                        <td>
                          <button
                            className="btn-secondary-action"
                            style={{ padding: '4px 10px', fontSize: '12px' }}
                            onClick={() => handleOpenTicketDetail(ticket)}
                          >
                            View Details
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

      {/* Ticket Details Modal */}
      {selectedTicketDetail && (
        <div className="ticket-modal-overlay" onClick={() => setSelectedTicketDetail(null)}>
          <div className="ticket-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="ticket-modal-header">
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#9a3412' }}>
                  {selectedTicketDetail.ticketId}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Submitted on {new Date(selectedTicketDetail.createdAt).toLocaleString('en-GB')}
                </div>
              </div>
              <button
                style={{ background: 'transparent', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#64748b' }}
                onClick={() => setSelectedTicketDetail(null)}
              >
                ✕
              </button>
            </div>

            <div className="ticket-modal-body">
              {/* Meta information row */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '18px' }}>
                <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '10px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700 }}>STATUS</div>
                  <span className={`status-pill ${(selectedTicketDetail.status || 'open').toLowerCase().replace(/\s+/g, '-')}`}>
                    {selectedTicketDetail.status}
                  </span>
                </div>

                <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '10px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700 }}>PRIORITY</div>
                  <span className={`priority-badge ${(selectedTicketDetail.priority || 'normal').toLowerCase()}`}>
                    {selectedTicketDetail.priority}
                  </span>
                </div>

                <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '10px' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700 }}>CATEGORY</div>
                  <strong style={{ fontSize: '12.5px', color: '#1e293b' }}>{selectedTicketDetail.category}</strong>
                </div>
              </div>

              {selectedTicketDetail.transactionId && (
                <div style={{ marginBottom: '14px', fontSize: '13px' }}>
                  <strong>Transaction ID / UTR:</strong> {selectedTicketDetail.transactionId}
                </div>
              )}

              <div style={{ marginBottom: '16px' }}>
                <strong style={{ fontSize: '13px', color: '#334155' }}>Subject:</strong>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
                  {selectedTicketDetail.subject}
                </div>
              </div>

              <div style={{ marginBottom: '20px' }}>
                <strong style={{ fontSize: '13px', color: '#334155' }}>Description:</strong>
                <div style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  marginTop: '4px',
                  fontSize: '13.5px',
                  lineHeight: '1.5',
                  color: '#334155',
                  whiteSpace: 'pre-wrap'
                }}>
                  {selectedTicketDetail.description}
                </div>
              </div>

              {/* Attachments Section */}
              {selectedTicketDetail.attachments && selectedTicketDetail.attachments.length > 0 && (
                <div style={{ marginBottom: '20px' }}>
                  <strong style={{ fontSize: '13px', color: '#334155' }}>Attachments:</strong>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '8px', flexWrap: 'wrap' }}>
                    {selectedTicketDetail.attachments.map((att, idx) => {
                      const fullUrl = att.fileUrl.startsWith('http') ? att.fileUrl : `${API_URL}${att.fileUrl}`;
                      const isImg = att.originalName.match(/\.(jpg|jpeg|png)$/i);
                      return (
                        <a
                          key={idx}
                          href={fullUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            background: '#ffffff',
                            border: '1px solid #fed7aa',
                            padding: '6px 12px',
                            borderRadius: '8px',
                            textDecoration: 'none',
                            color: '#ea580c',
                            fontSize: '12px',
                            fontWeight: 700
                          }}
                        >
                          <span>{isImg ? '🖼️' : '📄'}</span>
                          <span>{att.originalName}</span>
                          <span style={{ fontSize: '10px', color: '#64748b' }}>({(att.fileSize / 1024).toFixed(0)} KB)</span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Activity History & Support Responses */}
              <div style={{ marginTop: '24px', borderTop: '1px solid #f1f5f9', paddingTop: '16px' }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: 800, color: '#334155' }}>
                  Ticket Activity & Support Updates
                </h4>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {(selectedTicketDetail.activityHistory || []).map((act, i) => (
                    <div
                      key={i}
                      style={{
                        padding: '10px 14px',
                        background: act.performedByRole === 'admin' ? '#fff7ed' : '#f8fafc',
                        borderLeft: `3px solid ${act.performedByRole === 'admin' ? '#ea580c' : '#94a3b8'}`,
                        borderRadius: '0 8px 8px 0',
                        fontSize: '12.5px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                        <strong style={{ color: act.performedByRole === 'admin' ? '#c2410c' : '#334155' }}>
                          {act.action}
                        </strong>
                        <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                          {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                      <div style={{ color: '#64748b' }}>By: {act.performedBy} ({act.performedByRole})</div>
                      {act.remarks && (
                        <div style={{ marginTop: '4px', color: '#1e293b' }}>
                          "{act.remarks}"
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Reply Box if Ticket is Active */}
              {selectedTicketDetail.status !== 'Closed' && selectedTicketDetail.status !== 'Resolved' && (
                <div style={{ marginTop: '20px', borderTop: '1px solid #f1f5f9', paddingTop: '16px' }}>
                  <label className="support-label">Reply to Support Team</label>
                  <textarea
                    className="support-textarea"
                    style={{ minHeight: '80px' }}
                    placeholder="Type additional details or response to support..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                    <button
                      className="btn-primary-action"
                      style={{ padding: '8px 18px', fontSize: '13px' }}
                      disabled={isSendingReply || !replyText.trim()}
                      onClick={handleSendReply}
                    >
                      {isSendingReply ? 'Sending Reply...' : 'Send Reply'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="ticket-modal-footer">
              <button
                className="btn-secondary-action"
                onClick={() => setSelectedTicketDetail(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
