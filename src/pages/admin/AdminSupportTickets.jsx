import React, { useState, useEffect } from 'react';
import Swal from 'sweetalert2';

const API_URL = process.env.REACT_APP_API_URL || '';

export default function AdminSupportTickets({ onStatsUpdate }) {
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState({ total: 0, open: 0, inProgress: 0, waitingForUser: 0, resolved: 0, closed: 0 });
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Selected Ticket for management modal
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [newStatus, setNewStatus] = useState('');
  const [supportResponse, setSupportResponse] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (search.trim()) q.append('search', search.trim());
      if (statusFilter !== 'All') q.append('status', statusFilter);
      if (priorityFilter !== 'All') q.append('priority', priorityFilter);
      if (categoryFilter !== 'All') q.append('category', categoryFilter);

      const targetBase = API_URL || (typeof window !== 'undefined' && window.location.hostname.includes('mbmitra.in') ? 'https://api.mbmitra.in' : '');
      const res = await fetch(`${targetBase}/api/support-tickets/admin/all?${q.toString()}`);
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (data && data.success) {
          setTickets(data.tickets || []);
          if (data.stats) {
            setStats(data.stats);
            if (typeof onStatsUpdate === 'function') {
              onStatsUpdate(data.stats);
            }
          }
        }
      }
    } catch (err) {
      console.error('Error fetching admin tickets:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, [statusFilter, priorityFilter, categoryFilter]);

  const handleOpenTicket = (ticket) => {
    setSelectedTicket(ticket);
    setNewStatus(ticket.status || 'Open');
    setSupportResponse('');
    setResolutionNotes(ticket.resolutionDetails?.notes || '');
  };

  const handleUpdateTicket = async () => {
    if (!selectedTicket) return;
    setIsUpdating(true);
    try {
      const adminName = localStorage.getItem('currentUser') || 'Admin';
      const targetBase = API_URL || (typeof window !== 'undefined' && window.location.hostname.includes('mbmitra.in') ? 'https://api.mbmitra.in' : '');
      const res = await fetch(`${targetBase}/api/support-tickets/admin/${selectedTicket.ticketId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          supportResponse: supportResponse.trim(),
          resolutionNotes: resolutionNotes.trim(),
          adminName
        })
      });

      const contentType = res.headers.get('content-type') || '';
      let data = null;
      if (contentType.includes('application/json')) {
        data = await res.json();
      }

      if (!res.ok || !data || !data.success) {
        throw new Error((data && data.message) || 'Failed to update ticket status.');
      }

      Swal.fire({
        icon: 'success',
        title: 'Ticket Updated',
        text: `Ticket ${selectedTicket.ticketId} updated to ${newStatus}.`,
        timer: 2000,
        showConfirmButton: false
      });

      setSelectedTicket(data.ticket);
      fetchTickets();
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Update Failed',
        text: err.message || 'Could not update ticket.'
      });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div style={{ padding: '4px' }}>
      {/* Header Banner */}
      <div style={{
        background: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)',
        color: '#ffffff',
        borderRadius: '16px',
        padding: '22px 26px',
        marginBottom: '20px',
        boxShadow: '0 6px 20px rgba(234, 88, 12, 0.18)'
      }}>
        <h2 style={{ margin: '0 0 6px 0', fontSize: '22px', fontWeight: 800 }}>
          🎧 Support Ticket Management
        </h2>
        <p style={{ margin: 0, fontSize: '13.5px', opacity: 0.95 }}>
          Review retailer complaints, respond to user inquiries, inspect evidence attachments, and manage ticket lifecycles.
        </p>
      </div>

      {/* KPI Stats Bar */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '14px',
        marginBottom: '22px'
      }}>
        <div style={{ background: '#ffffff', border: '1.5px solid #fed7aa', borderRadius: '14px', padding: '14px 18px', boxShadow: '0 2px 10px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748b' }}>TOTAL TICKETS</div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#ea580c', marginTop: '2px' }}>{stats.total || 0}</div>
        </div>

        <div style={{ background: '#ffffff', border: '1.5px solid #bfdbfe', borderRadius: '14px', padding: '14px 18px', boxShadow: '0 2px 10px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#1d4ed8' }}>OPEN</div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#2563eb', marginTop: '2px' }}>{stats.open || 0}</div>
        </div>

        <div style={{ background: '#ffffff', border: '1.5px solid #fde68a', borderRadius: '14px', padding: '14px 18px', boxShadow: '0 2px 10px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#b45309' }}>IN PROGRESS</div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#d97706', marginTop: '2px' }}>{stats.inProgress || 0}</div>
        </div>

        <div style={{ background: '#ffffff', border: '1.5px solid #f5d0fe', borderRadius: '14px', padding: '14px 18px', boxShadow: '0 2px 10px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#a21caf' }}>WAITING FOR USER</div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#c026d3', marginTop: '2px' }}>{stats.waitingForUser || 0}</div>
        </div>

        <div style={{ background: '#ffffff', border: '1.5px solid #bbf7d0', borderRadius: '14px', padding: '14px 18px', boxShadow: '0 2px 10px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#15803d' }}>RESOLVED</div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#16a34a', marginTop: '2px' }}>{stats.resolved || 0}</div>
        </div>

        <div style={{ background: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '14px', padding: '14px 18px', boxShadow: '0 2px 10px rgba(0,0,0,0.03)' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>CLOSED</div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#64748b', marginTop: '2px' }}>{stats.closed || 0}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{
        background: '#ffffff',
        border: '1.5px solid #fed7aa',
        borderRadius: '16px',
        padding: '16px 20px',
        marginBottom: '20px',
        display: 'flex',
        gap: '12px',
        flexWrap: 'wrap',
        alignItems: 'center',
        boxShadow: '0 2px 10px rgba(0,0,0,0.03)'
      }}>
        <input
          type="text"
          placeholder="Search Ticket ID, Retailer, User, Subject, UTR..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && fetchTickets()}
          style={{
            flex: 1,
            minWidth: '240px',
            padding: '9px 14px',
            border: '1.5px solid #cbd5e1',
            borderRadius: '10px',
            fontSize: '13px',
            background: '#f8fafc'
          }}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: '9px 12px', borderRadius: '10px', border: '1.5px solid #cbd5e1', fontSize: '13px', fontWeight: 600, background: '#f8fafc' }}
        >
          <option value="All">All Statuses</option>
          <option value="Open">Open</option>
          <option value="In Progress">In Progress</option>
          <option value="Waiting for User">Waiting for User</option>
          <option value="Resolved">Resolved</option>
          <option value="Closed">Closed</option>
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          style={{ padding: '9px 12px', borderRadius: '10px', border: '1.5px solid #cbd5e1', fontSize: '13px', fontWeight: 600, background: '#f8fafc' }}
        >
          <option value="All">All Priorities</option>
          <option value="Normal">Normal</option>
          <option value="High">High</option>
          <option value="Urgent">Urgent</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          style={{ padding: '9px 12px', borderRadius: '10px', border: '1.5px solid #cbd5e1', fontSize: '13px', fontWeight: 600, background: '#f8fafc' }}
        >
          <option value="All">All Categories</option>
          <option value="Wallet / Payment">Wallet / Payment</option>
          <option value="Recharge / BBPS">Recharge / BBPS</option>
          <option value="AEPS / DMT">AEPS / DMT</option>
          <option value="Travel Booking">Travel Booking</option>
          <option value="PAN / Government Services">PAN / Government Services</option>
          <option value="KYC / Profile">KYC / Profile</option>
          <option value="Login / Account">Login / Account</option>
          <option value="Technical / Website">Technical / Website</option>
          <option value="Other (General Issue)">Other (General Issue)</option>
        </select>

        <button
          onClick={fetchTickets}
          style={{
            background: '#ea580c',
            color: '#ffffff',
            border: 'none',
            padding: '9px 18px',
            borderRadius: '10px',
            fontWeight: 800,
            fontSize: '13px',
            cursor: 'pointer'
          }}
        >
          Filter 🔍
        </button>
      </div>

      {/* Tickets Table */}
      <div style={{
        background: '#ffffff',
        border: '1.5px solid #fed7aa',
        borderRadius: '16px',
        overflow: 'hidden',
        boxShadow: '0 4px 16px rgba(0,0,0,0.04)'
      }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
            Loading tickets...
          </div>
        ) : tickets.length === 0 ? (
          <div style={{ padding: '50px 20px', textAlign: 'center', color: '#64748b' }}>
            <div style={{ fontSize: '38px', marginBottom: '8px' }}>🎫</div>
            <h3 style={{ margin: 0, color: '#334155' }}>No Support Tickets Found</h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px' }}>Try adjusting your search or filters.</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#fff7ed', borderBottom: '1.5px solid #fed7aa' }}>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: '#9a3412' }}>Ticket ID</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: '#9a3412' }}>Retailer / User</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: '#9a3412' }}>Category</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: '#9a3412' }}>Subject</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: '#9a3412' }}>Priority</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: '#9a3412' }}>Submitted</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: '#9a3412' }}>Status</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: '#9a3412' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map(ticket => {
                  const pClass = (ticket.priority || 'normal').toLowerCase();
                  const sClass = (ticket.status || 'open').toLowerCase().replace(/\s+/g, '-');
                  return (
                    <tr key={ticket.ticketId || ticket._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px 16px', fontWeight: 800, color: '#ea580c' }}>
                        {ticket.ticketId}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 700, color: '#1e293b' }}>{ticket.retailerId}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748b' }}>{ticket.userName}</div>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 600 }}>{ticket.category}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748b' }}>{ticket.issueType}</div>
                      </td>
                      <td style={{ padding: '12px 16px', maxWidth: '240px', fontWeight: 600, color: '#334155' }}>
                        {ticket.subject}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{
                          display: 'inline-block',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          background: pClass === 'urgent' ? '#fee2e2' : (pClass === 'high' ? '#fef3c7' : '#e0f2fe'),
                          color: pClass === 'urgent' ? '#b91c1c' : (pClass === 'high' ? '#b45309' : '#0369a1')
                        }}>
                          {ticket.priority}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', fontSize: '12px', color: '#64748b' }}>
                        {new Date(ticket.createdAt).toLocaleDateString('en-GB')}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{
                          display: 'inline-block',
                          padding: '4px 10px',
                          borderRadius: '12px',
                          fontSize: '11px',
                          fontWeight: 800,
                          background: sClass === 'open' ? '#eff6ff' : (sClass === 'resolved' ? '#f0fdf4' : (sClass === 'in-progress' ? '#fffbeb' : '#f1f5f9')),
                          color: sClass === 'open' ? '#1d4ed8' : (sClass === 'resolved' ? '#15803d' : (sClass === 'in-progress' ? '#b45309' : '#475569')),
                          border: '1px solid rgba(0,0,0,0.08)'
                        }}>
                          {ticket.status}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <button
                          onClick={() => handleOpenTicket(ticket)}
                          style={{
                            background: '#ea580c',
                            color: '#ffffff',
                            border: 'none',
                            padding: '6px 14px',
                            borderRadius: '8px',
                            fontWeight: 700,
                            fontSize: '12px',
                            cursor: 'pointer'
                          }}
                        >
                          Manage ⚙️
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

      {/* Manage Ticket Modal */}
      {selectedTicket && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 99999,
          padding: '16px'
        }} onClick={() => setSelectedTicket(null)}>
          <div style={{
            background: '#ffffff',
            borderRadius: '18px',
            maxWidth: '720px',
            width: '100%',
            maxHeight: '92vh',
            overflowY: 'auto',
            border: '1.5px solid #fed7aa',
            boxShadow: '0 20px 40px rgba(0,0,0,0.2)'
          }} onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div style={{
              padding: '18px 24px',
              background: 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)',
              borderBottom: '1.5px solid #fed7aa',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#9a3412' }}>
                  Manage Support Ticket: {selectedTicket.ticketId}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Retailer: <strong>{selectedTicket.retailerId}</strong> • User: {selectedTicket.userName} ({selectedTicket.userRole})
                </div>
              </div>
              <button
                onClick={() => setSelectedTicket(null)}
                style={{ background: 'transparent', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '22px 24px' }}>
              {/* Ticket Details Summary */}
              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '14px 18px',
                marginBottom: '18px',
                fontSize: '13px'
              }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', marginBottom: '10px' }}>
                  <div><strong>Category:</strong> {selectedTicket.category}</div>
                  <div><strong>Issue Type:</strong> {selectedTicket.issueType}</div>
                  <div><strong>Priority:</strong> {selectedTicket.priority}</div>
                  <div><strong>Transaction ID / UTR:</strong> {selectedTicket.transactionId || 'None'}</div>
                </div>
                <div style={{ borderTop: '1px dashed #e2e8f0', paddingTop: '10px', marginTop: '6px' }}>
                  <strong>Subject:</strong> {selectedTicket.subject}
                </div>
                <div style={{ marginTop: '8px' }}>
                  <strong>Description:</strong>
                  <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px', marginTop: '4px', whiteSpace: 'pre-wrap' }}>
                    {selectedTicket.description}
                  </div>
                </div>
              </div>

              {/* Attachments */}
              {selectedTicket.attachments && selectedTicket.attachments.length > 0 && (
                <div style={{ marginBottom: '18px' }}>
                  <strong style={{ fontSize: '13px', color: '#334155' }}>Evidence Attachments:</strong>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '8px', flexWrap: 'wrap' }}>
                    {selectedTicket.attachments.map((att, idx) => {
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
                            gap: '6px',
                            background: '#fff7ed',
                            border: '1px solid #fed7aa',
                            borderRadius: '8px',
                            padding: '6px 12px',
                            textDecoration: 'none',
                            color: '#c2410c',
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

              {/* Status Update Form */}
              <div style={{
                background: '#ffffff',
                border: '1.5px solid #fdba74',
                borderRadius: '12px',
                padding: '16px',
                marginBottom: '18px'
              }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: 800, color: '#c2410c' }}>
                  Update Status & Send Response
                </h4>

                <div style={{ marginBottom: '12px' }}>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    Change Status
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '13px', fontWeight: 700 }}
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Waiting for User">Waiting for User</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>

                <div style={{ marginBottom: '12px' }}>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    Official Support Response (Visible to User)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Provide response or request additional details from the retailer..."
                    value={supportResponse}
                    onChange={(e) => setSupportResponse(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>

                {newStatus === 'Resolved' && (
                  <div style={{ marginBottom: '12px' }}>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#15803d', marginBottom: '4px' }}>
                      Resolution Notes / Solution Summary
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Explain how the issue was resolved (e.g. UTR confirmed and wallet credited)..."
                      value={resolutionNotes}
                      onChange={(e) => setResolutionNotes(e.target.value)}
                      style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1.5px solid #86efac', fontSize: '13px', boxSizing: 'border-box' }}
                    />
                  </div>
                )}

                <button
                  onClick={handleUpdateTicket}
                  disabled={isUpdating}
                  style={{
                    background: '#ea580c',
                    color: '#ffffff',
                    border: 'none',
                    padding: '9px 20px',
                    borderRadius: '8px',
                    fontWeight: 800,
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  {isUpdating ? 'Saving Update...' : 'Save & Send Update ✓'}
                </button>
              </div>

              {/* Activity Audit Trail */}
              <div>
                <strong style={{ fontSize: '13px', color: '#334155' }}>Activity History:</strong>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                  {(selectedTicket.activityHistory || []).map((act, i) => (
                    <div key={i} style={{ padding: '8px 12px', background: '#f8fafc', borderLeft: '3px solid #ea580c', borderRadius: '0 6px 6px 0', fontSize: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{act.action}</strong>
                        <span style={{ color: '#94a3b8' }}>{new Date(act.timestamp).toLocaleString('en-GB')}</span>
                      </div>
                      <div style={{ color: '#64748b' }}>By: {act.performedBy} ({act.performedByRole})</div>
                      {act.remarks && <div style={{ color: '#1e293b', marginTop: '2px' }}>"{act.remarks}"</div>}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ padding: '14px 24px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setSelectedTicket(null)}
                style={{ padding: '8px 18px', borderRadius: '8px', border: '1.5px solid #cbd5e1', background: '#ffffff', fontWeight: 700, cursor: 'pointer' }}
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
