import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';
import { apiFetch } from '../../utils/apiClient';
import './EnquiryView.css';

const ENQUIRY_CATEGORIES = [
  'Aadhaar',
  'PAN',
  'Passport',
  'Voter ID',
  'Xerox / Print',
  'Bus / Flight Booking',
  'Govt Applications',
  'General'
];

const ENQUIRY_STATUSES = [
  'New',
  'Follow-Up',
  'Interested',
  'Awaiting Documents',
  'Quote Shared',
  'Call Back Later',
  'Converted to Task',
  'Converted to Billing',
  'Not Interested',
  'Closed / Lost'
];

const MANUAL_ENQUIRY_STATUSES = [
  'New',
  'Follow-Up',
  'Interested',
  'Awaiting Documents',
  'Quote Shared',
  'Call Back Later',
  'Not Interested',
  'Closed / Lost'
];

const formatInr = (val) => '₹' + Number(val || 0).toLocaleString('en-IN');

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return dateStr;
  }
};

export default function EnquiryView({ user, onBack, onNavigateToTask, onNavigateToBilling, quickOpenTrigger = 0, isActiveTab = true }) {
  const retailerId = useMemo(() => {
    if (typeof user === 'string' && user.trim() && user.trim().toLowerCase() !== 'user' && user.trim().toLowerCase() !== 'admin') {
      return user.includes('-EMP') ? user.split('-EMP')[0].trim() : user.trim();
    }
    if (user && typeof user === 'object') {
      const id = user.retailerId || user.userId || user.userUid || user.customId;
      if (id && String(id).trim()) return String(id).trim();
    }
    const cur = localStorage.getItem('currentUser');
    if (cur && cur.trim() && cur.trim().toLowerCase() !== 'user') {
      return cur.includes('-EMP') ? cur.split('-EMP')[0].trim() : cur.trim();
    }
    return 'MBTAR000010101';
  }, [user]);

  const headers = useMemo(() => ({
    'Content-Type': 'application/json',
    'x-retailer-id': retailerId,
    'x-user-id': retailerId
  }), [retailerId]);

  const [categories, setCategories] = useState(ENQUIRY_CATEGORIES);
  const [enquiries, setEnquiries] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    todayCount: 0,
    newCount: 0,
    followUpCount: 0,
    dueFollowUps: 0,
    convertedTaskCount: 0,
    convertedBillingCount: 0,
    convertedTotal: 0,
    closedCount: 0,
    conversionRate: 0,
    totalQuotedValue: 0,
    convertedQuotedValue: 0
  });
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Modal state (Add / Edit)
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    customerName: '',
    mobileNumber: '',
    serviceName: '',
    category: 'PAN',
    location: '',
    expectedReturnDate: '',
    quotedFee: '',
    notes: ''
  });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ retailerId });
      if (search.trim()) q.append('search', search.trim());
      if (filterStatus !== 'ALL') q.append('status', filterStatus);
      if (filterCategory !== 'ALL') q.append('category', filterCategory);
      if (startDate) q.append('startDate', startDate);
      if (endDate) q.append('endDate', endDate);

      const sq = new URLSearchParams({ retailerId });
      if (startDate) sq.append('startDate', startDate);
      if (endDate) sq.append('endDate', endDate);

      const [listRes, sumRes] = await Promise.all([
        apiFetch(`/api/crm/enquiries?${q.toString()}`, { headers }),
        apiFetch(`/api/crm/enquiries/summary?${sq.toString()}`, { headers })
      ]);
      const [listData, sumData] = await Promise.all([listRes.json(), sumRes.json()]);
      if (listData.success) setEnquiries(listData.enquiries || []);
      if (sumData.success && sumData.summary) setSummary(sumData.summary);
    } catch (err) {
      console.error('Error loading enquiries:', err);
    } finally {
      setLoading(false);
    }
  }, [retailerId, headers, search, filterStatus, filterCategory, startDate, endDate]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Directly open the Log Enquiry modal when launched from CRM Quick Shortcut tab (preserves open draft)
  useEffect(() => {
    if (quickOpenTrigger > 0 && !showModal) {
      setEditing(null);
      setForm({
        customerName: '',
        mobileNumber: '',
        serviceName: '',
        category: 'PAN',
        location: '',
        expectedReturnDate: '',
        quotedFee: '',
        notes: ''
      });
      setShowModal(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickOpenTrigger]);

  const openAddModal = () => {
    setEditing(null);
    setForm({
      customerName: '',
      mobileNumber: '',
      serviceName: '',
      category: 'PAN',
      location: '',
      expectedReturnDate: '',
      quotedFee: '',
      notes: ''
    });
    setShowModal(true);
  };

  const openEditModal = (enq) => {
    setEditing(enq);
    setForm({
      customerName: enq.customerName || '',
      mobileNumber: enq.mobileNumber || '',
      serviceName: enq.serviceName || '',
      category: enq.category || 'General',
      location: enq.location || '',
      expectedReturnDate: enq.expectedReturnDate || '',
      quotedFee: enq.quotedFee ? String(enq.quotedFee) : '',
      notes: enq.notes || ''
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.customerName.trim() || !form.serviceName.trim()) {
      Swal.fire({ icon: 'warning', title: 'Required fields missing', text: 'Customer name and service requested are required.' });
      return;
    }
    try {
      setSaving(true);
      const url = editing ? `/api/crm/enquiries/${editing._id}` : '/api/crm/enquiries';
      const method = editing ? 'PUT' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers,
        body: JSON.stringify({
          ...form,
          retailerId,
          quotedFee: form.quotedFee !== '' ? Number(form.quotedFee) : 0
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        Swal.fire({ icon: 'error', title: 'Error', text: data.message || 'Could not save enquiry.' });
        return;
      }
      setShowModal(false);
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: editing ? 'Enquiry updated!' : 'Walk-in enquiry logged!',
        showConfirmButton: false,
        timer: 1400
      });
      fetchAll();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (enq, newStatus) => {
    try {
      const res = await apiFetch(`/api/crm/enquiries/${enq._id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (data.success) {
        fetchAll();
      }
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    }
  };

  const handleConvertToTask = async (enq) => {
    const confirm = await Swal.fire({
      title: `Convert to Task?`,
      text: `Create a Pending Work task for "${enq.serviceName} — ${enq.customerName}" without duplicating data.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#2563eb',
      confirmButtonText: 'Convert to Task'
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await apiFetch(`/api/crm/enquiries/${enq._id}/convert-to-task`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ retailerId })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        Swal.fire({ icon: 'error', title: 'Conversion failed', text: data.message || 'Error converting to task.' });
        return;
      }
      Swal.fire({
        icon: 'success',
        title: 'Converted to Task!',
        text: data.message,
        showCancelButton: Boolean(onNavigateToTask),
        confirmButtonText: onNavigateToTask ? 'Open Task Module' : 'OK',
        cancelButtonText: 'Stay Here'
      }).then((result) => {
        if (result.isConfirmed && onNavigateToTask) onNavigateToTask();
      });
      fetchAll();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    }
  };

  const handleConvertToBilling = async (enq) => {
    const { value: formVals } = await Swal.fire({
      title: 'Convert to Billing Entry',
      html: `
        <div style="text-align:left; font-size:13px;">
          <label style="display:block; margin-bottom:4px; font-weight:700;">Amount (₹)</label>
          <input id="enq-bill-amt" type="number" min="1" step="0.01" class="swal2-input" style="margin:0 0 12px 0; width:100%;" value="${enq.quotedFee || ''}" placeholder="e.g. 200" />
          <label style="display:block; margin-bottom:4px; font-weight:700;">Payment Mode</label>
          <select id="enq-bill-mode" class="swal2-input" style="margin:0; width:100%;">
            <option value="Cash">Cash Drawer</option>
            <option value="Bank">Bank Account</option>
            <option value="Wallet">Wallet (BHIM / UPI)</option>
            <option value="UPI">UPI</option>
          </select>
        </div>
      `,
      showCancelButton: true,
      confirmButtonColor: '#10b981',
      confirmButtonText: 'Create Billing Entry',
      preConfirm: () => {
        const amt = Number(document.getElementById('enq-bill-amt').value);
        const mode = document.getElementById('enq-bill-mode').value;
        if (!Number.isFinite(amt) || amt <= 0) {
          Swal.showValidationMessage('Enter a valid amount greater than ₹0');
          return false;
        }
        return { amount: amt, paymentMode: mode };
      }
    });
    if (!formVals) return;

    try {
      const res = await apiFetch(`/api/crm/enquiries/${enq._id}/convert-to-billing`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ retailerId, ...formVals })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        Swal.fire({ icon: 'error', title: 'Conversion failed', text: data.message || 'Error converting to billing.' });
        return;
      }
      Swal.fire({
        icon: 'success',
        title: 'Converted to Billing!',
        text: data.message,
        showCancelButton: Boolean(onNavigateToBilling),
        confirmButtonText: onNavigateToBilling ? 'Open My Bill Book' : 'OK',
        cancelButtonText: 'Stay Here'
      }).then((result) => {
        if (result.isConfirmed && onNavigateToBilling) onNavigateToBilling();
      });
      fetchAll();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    }
  };

  const handleDelete = async (enq) => {
    const confirm = await Swal.fire({
      title: `Delete ${enq.enquiryId}?`,
      text: `${enq.customerName} — ${enq.serviceName}`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Delete'
    });
    if (!confirm.isConfirmed) return;
    const res = await apiFetch(`/api/crm/enquiries/${enq._id}`, { method: 'DELETE', headers });
    const data = await res.json();
    if (data.success) {
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Enquiry deleted', showConfirmButton: false, timer: 1100 });
      fetchAll();
    }
  };

  const statusBadgeClass = (st) => {
    if (st === 'Converted to Task') return 'enq-st-task';
    if (st === 'Converted to Billing') return 'enq-st-bill';
    if (st === 'Follow-Up' || st === 'Call Back Later') return 'enq-st-followup';
    if (st === 'Interested') return 'enq-st-interested';
    if (st === 'Awaiting Documents') return 'enq-st-docs';
    if (st === 'Quote Shared') return 'enq-st-quote';
    if (st === 'Not Interested' || st === 'Closed / Lost') return 'enq-st-closed';
    return 'enq-st-new';
  };

  return (
    <div className="enq-container">
      {/* Header Banner */}
      <div className="enq-header-card">
        <div className="enq-header-top">
          <div className="enq-badge-row">
            {onBack && (
              <button type="button" className="enq-back-btn" onClick={onBack}>
                ← Back to CRM Suite
              </button>
            )}
            <span className="enq-tag">CRM Walk-In Leads</span>
          </div>
          <div className="enq-header-actions">
            <button type="button" className="enq-btn-refresh" onClick={fetchAll}>
              🔄 Refresh
            </button>
            <button type="button" className="enq-btn-add" onClick={openAddModal}>
              ＋ Log Enquiry
            </button>
          </div>
        </div>
        <h2>Enquiry &amp; Walk-In Lead Capture</h2>
        <p>Log customers asking about services, track follow-ups, and convert directly to Tasks or Billing entries.</p>

        {/* Summary KPI Strip */}
        <div className="enq-kpi-grid">
          <div className="enq-kpi-card kpi-blue">
            <span className="kpi-label">Total Enquiries</span>
            <h3 className="kpi-val">{summary.total}</h3>
            <span className="kpi-sub">Today: {summary.todayCount}</span>
          </div>
          <div className="enq-kpi-card kpi-amber">
            <span className="kpi-label">Open / Follow-Up</span>
            <h3 className="kpi-val">{summary.newCount + summary.followUpCount}</h3>
            <span className="kpi-sub">Due Follow-Ups: {summary.dueFollowUps}</span>
          </div>
          <div className="enq-kpi-card kpi-emerald">
            <span className="kpi-label">Converted Leads</span>
            <h3 className="kpi-val">{summary.convertedTotal}</h3>
            <span className="kpi-sub">{summary.conversionRate}% conversion ({summary.convertedTaskCount} Task / {summary.convertedBillingCount} Bill)</span>
          </div>
          <div className="enq-kpi-card kpi-purple">
            <span className="kpi-label">Total Quoted Value</span>
            <h3 className="kpi-val">{formatInr(summary.totalQuotedValue)}</h3>
            <span className="kpi-sub">Converted: {formatInr(summary.convertedQuotedValue)}</span>
          </div>
        </div>
      </div>

      {/* Toolbar: Search & Filters */}
      <div className="enq-toolbar">
        <div className="enq-search-box">
          <span>🔍</span>
          <input
            type="text"
            placeholder="Search by customer, mobile, service, location, or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && <button type="button" className="enq-clear" onClick={() => setSearch('')}>✕</button>}
        </div>

        <select className="enq-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="ALL">All Statuses</option>
          {ENQUIRY_STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
        </select>

        <select className="enq-select" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
          <option value="ALL">All Categories</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>

        <input type="date" className="enq-date" value={startDate} onChange={(e) => setStartDate(e.target.value)} title="From date" />
        <span style={{ color: '#94a3b8' }}>to</span>
        <input type="date" className="enq-date" value={endDate} onChange={(e) => setEndDate(e.target.value)} title="To date" />

        {(search || filterStatus !== 'ALL' || filterCategory !== 'ALL' || startDate || endDate) && (
          <button
            type="button"
            className="enq-reset-btn"
            onClick={() => { setSearch(''); setFilterStatus('ALL'); setFilterCategory('ALL'); setStartDate(''); setEndDate(''); }}
          >
            Reset
          </button>
        )}
      </div>

      {/* Enquiries Table */}
      <div className="enq-table-card">
        <table className="enq-table">
          <thead>
            <tr>
              <th>Enquiry ID</th>
              <th>Customer</th>
              <th>Service &amp; Category</th>
              <th>Location / Notes</th>
              <th>Expected Return</th>
              <th style={{ textAlign: 'right' }}>Quoted Fee</th>
              <th>Status / Link</th>
              <th style={{ textAlign: 'center' }}>Convert / Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>Loading enquiries...</td></tr>
            ) : enquiries.length === 0 ? (
              <tr>
                <td colSpan="8" style={{ textAlign: 'center', padding: '48px', color: '#64748b' }}>
                  <div style={{ fontSize: '32px', marginBottom: '6px' }}>💬</div>
                  <strong>No enquiries found</strong>
                  <p style={{ margin: '4px 0 0', fontSize: '13px' }}>Click <strong>＋ Log Enquiry</strong> to capture a walk-in lead.</p>
                </td>
              </tr>
            ) : (
              enquiries.map((enq) => (
                <tr key={enq._id}>
                  <td>
                    <code className="enq-id-badge">{enq.enquiryId}</code>
                    <div className="enq-sub-meta">{formatDate(enq.enquiryDate)}</div>
                  </td>
                  <td>
                    <strong>{enq.customerName}</strong>
                    {enq.mobileNumber && <div className="enq-sub-meta">📱 {enq.mobileNumber}</div>}
                  </td>
                  <td>
                    <strong>{enq.serviceName}</strong>
                    <div className="enq-cat-tag">{enq.category || 'General'}</div>
                  </td>
                  <td>
                    <div style={{ maxWidth: '210px', fontSize: '12.5px' }}>
                      {enq.location && <div>📍 {enq.location}</div>}
                      {enq.notes && <div className="enq-sub-meta">{enq.notes}</div>}
                      {!enq.location && !enq.notes && <span style={{ color: '#94a3b8' }}>—</span>}
                    </div>
                  </td>
                  <td>{enq.expectedReturnDate || '—'}</td>
                  <td style={{ textAlign: 'right' }}>
                    <strong style={{ color: '#0f172a' }}>{enq.quotedFee > 0 ? formatInr(enq.quotedFee) : '—'}</strong>
                  </td>
                  <td>
                    <span className={`enq-status-pill ${statusBadgeClass(enq.status)}`}>
                      {enq.status}
                    </span>
                    {enq.convertedTaskId && (
                      <div className="enq-link-chip">📋 Task: <code>{enq.convertedTaskId}</code></div>
                    )}
                    {enq.convertedBillingEntryId && (
                      <div className="enq-link-chip">💰 Bill: <code>{enq.convertedBillingEntryId}</code></div>
                    )}
                    {MANUAL_ENQUIRY_STATUSES.includes(enq.status) && (
                      <div style={{ marginTop: '4px' }}>
                        <select
                          className="enq-mini-select"
                          value={enq.status}
                          onChange={(e) => handleStatusChange(enq, e.target.value)}
                        >
                          {MANUAL_ENQUIRY_STATUSES.map(st => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <div className="enq-action-row">
                      {!enq.convertedTaskId && (
                        <button
                          type="button"
                          className="enq-btn-conv-task"
                          onClick={() => handleConvertToTask(enq)}
                          title="Convert to Pending Work Task"
                        >
                          → Task
                        </button>
                      )}
                      {!enq.convertedBillingEntryId && (
                        <button
                          type="button"
                          className="enq-btn-conv-bill"
                          onClick={() => handleConvertToBilling(enq)}
                          title="Convert to Fast Billing Entry"
                        >
                          → Bill
                        </button>
                      )}
                      <button type="button" className="enq-icon-btn" onClick={() => openEditModal(enq)} title="Edit">✏️</button>
                      <button type="button" className="enq-icon-btn del" onClick={() => handleDelete(enq)} title="Delete">🗑️</button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Walk-In Lead Modal (Portal above Dashboard navbar) */}
      {showModal && isActiveTab && typeof document !== 'undefined' && createPortal(
        <div
          className="enq-modal-overlay"
          style={{ position: 'fixed', inset: 0, zIndex: 99999, padding: '20px 16px' }}
          onClick={() => setShowModal(false)}
        >
          <div className="enq-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="enq-modal-header">
              <div>
                <h3>{editing ? `Edit Enquiry (${editing.enquiryId})` : 'Log Walk-In Enquiry'}</h3>
                <p>Quick capture — optional fields can be left blank.</p>
              </div>
              <button type="button" className="enq-modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSave} className="enq-modal-body">
              <div className="enq-form-grid">
                <div>
                  <label>Customer Name *</label>
                  <input
                    type="text"
                    className="enq-input"
                    placeholder="e.g. Rajesh Patil"
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label>Mobile Number (optional)</label>
                  <input
                    type="tel"
                    className="enq-input"
                    placeholder="10-digit mobile"
                    maxLength={10}
                    value={form.mobileNumber}
                    onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                  />
                </div>
                <div>
                  <label>Service Requested *</label>
                  <input
                    type="text"
                    className="enq-input"
                    placeholder="e.g. New PAN Card / Passport"
                    value={form.serviceName}
                    onChange={(e) => setForm({ ...form, serviceName: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label>Category</label>
                  <select
                    className="enq-input"
                    value={form.category}
                    onChange={async (e) => {
                      const val = e.target.value;
                      if (val === '__CREATE_NEW_CAT__') {
                        const { value: newCat } = await Swal.fire({
                          title: 'Create New Category',
                          input: 'text',
                          inputPlaceholder: 'Enter category name',
                          showCancelButton: true,
                          confirmButtonColor: '#0d9488',
                          confirmButtonText: 'Add Category',
                          inputValidator: (v) => (!v || !v.trim() ? 'Enter a category name' : null)
                        });
                        if (newCat && newCat.trim()) {
                          const clean = newCat.trim();
                          setCategories((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
                          setForm((prev) => ({ ...prev, category: clean }));
                        }
                        return;
                      }
                      setForm({ ...form, category: val });
                    }}
                  >
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                    <option value="__CREATE_NEW_CAT__">＋ Create New Category...</option>
                  </select>
                </div>
                <div>
                  <label>Quoted Fee (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="enq-input"
                    placeholder="e.g. 200"
                    value={form.quotedFee}
                    onChange={(e) => setForm({ ...form, quotedFee: e.target.value })}
                  />
                </div>
                <div>
                  <label>Expected Return Date (optional)</label>
                  <input
                    type="date"
                    className="enq-input"
                    value={form.expectedReturnDate}
                    onChange={(e) => setForm({ ...form, expectedReturnDate: e.target.value })}
                  />
                </div>
                <div className="full-col">
                  <label>Location / Village (optional)</label>
                  <input
                    type="text"
                    className="enq-input"
                    placeholder="e.g. Athani / Near Bus Stand"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                  />
                </div>
                <div className="full-col">
                  <label>Notes / Documents Needed (optional)</label>
                  <textarea
                    rows={2}
                    className="enq-input"
                    placeholder="e.g. Will bring Aadhaar copy tomorrow morning"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  />
                </div>
              </div>
              <div className="enq-modal-footer">
                <button type="button" className="enq-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="enq-btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update Enquiry' : 'Save Enquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
