import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import Swal from 'sweetalert2';

const API_URL = process.env.REACT_APP_API_URL || '';

const ReferEarnView = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview'); // overview | referrals | ledger | payout | details
  const [overview, setOverview] = useState({ totalReferrals: 0, b2bReferrals: 0, b2cReferrals: 0, pendingCommission: 0, approvedCommission: 0, paidCommission: 0 });
  const [refCode, setRefCode] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [referrals, setReferrals] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [payoutInfo, setPayoutInfo] = useState({ totalEarnings: 0, pendingEarnings: 0, approvedEarnings: 0, availableBalance: 0, paidEarnings: 0, minThreshold: 100, payouts: [] });
  const [rules, setRules] = useState([]);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [refTypeFilter, setRefTypeFilter] = useState('All');
  const [refStatusFilter, setRefStatusFilter] = useState('All');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('Wallet Credit');
  const [destRef, setDestRef] = useState('');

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
    try {
      const qs = dateFrom || dateTo ? `?from=${dateFrom}&to=${dateTo}` : '';
      const [ovRes, cdRes, rfRes, lgRes, pyRes, prRes] = await Promise.all([
        fetch(`${API_URL}/api/referrals/overview${qs}`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/referrals/my-code`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/referrals/my-referrals`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/referrals/ledger`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/referrals/payouts`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/referrals/program-details`)
      ]);
      const [ov, cd, rf, lg, py, pr] = await Promise.all([ovRes.json(), cdRes.json(), rfRes.json(), lgRes.json(), pyRes.json(), prRes.json()]);
      if (ov && !ov.message) setOverview(ov);
      if (cd?.code) {
        setRefCode(cd.code);
        QRCode.toDataURL(`${window.location.origin}/join?ref=${cd.code}`).then(setQrUrl).catch(() => {});
      }
      if (Array.isArray(rf)) setReferrals(rf);
      if (Array.isArray(lg)) setLedger(lg);
      if (py && !py.message) setPayoutInfo(py);
      if (pr?.rules) setRules(pr.rules);
    } catch (err) {
      console.error('Failed to load Refer & Earn:', err);
    }
  }, [getHeaders, dateFrom, dateTo]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const b2bLink = `${window.location.origin}/join?ref=${refCode}&type=B2B`;
  const b2cLink = `${window.location.origin}/join?ref=${refCode}&type=B2C`;

  const copyText = (txt, label) => {
    navigator.clipboard.writeText(txt);
    Swal.fire('Copied!', `${label} copied to clipboard.`, 'success');
  };

  const handleRequestPayout = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/api/referrals/payouts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ amount: Number(payoutAmount), payoutMethod, destinationRef: destRef || 'MB Mitra Wallet' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Payout request failed.');
      setPayoutAmount('');
      setDestRef('');
      loadAll();
      Swal.fire('Requested!', `Payout ID: ${data.payout.payoutId}`, 'success');
    } catch (err) {
      Swal.fire('Error', err.message, 'error');
    }
  };

  const filteredRefs = referrals.filter((r) => {
    const matchType = refTypeFilter === 'All' || r.referralType === refTypeFilter;
    const matchStatus = refStatusFilter === 'All' || r.status === refStatusFilter;
    return matchType && matchStatus;
  });

  const brandOrange = '#ea580c';

  return (
    <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto', padding: '20px 28px', boxSizing: 'border-box', textAlign: 'left', maxHeight: 'calc(100vh - 135px)', overflowY: 'auto' }}>
      {/* Header */}
      <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '20px 24px', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', boxShadow: '0 4px 18px rgba(15,23,42,0.05)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#fff7ed', border: '1px solid #fed7aa', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px' }}>
            🎁
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>Refer & Earn</h2>
            <p style={{ margin: '3px 0 0', fontSize: '13.5px', color: '#64748b' }}>
              Invite B2B agents or B2C customers to MB Mitra One and track your verified commissions.
            </p>
          </div>
        </div>
        <button type="button" onClick={() => navigate('/dashboard')} style={{ padding: '9px 16px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}>
          ← Back to Dashboard
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'inline-flex', background: '#ffffff', padding: '5px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '18px', gap: '4px', flexWrap: 'wrap' }}>
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'referrals', label: `My Referrals (${referrals.length})` },
          { id: 'ledger', label: 'Commission & Earnings' },
          { id: 'payout', label: 'Payout' },
          { id: 'details', label: 'Program Details' }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            style={{
              padding: '9px 16px',
              borderRadius: '8px',
              border: 'none',
              background: activeTab === t.id ? brandOrange : 'transparent',
              color: activeTab === t.id ? '#fff' : '#475569',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div style={{ display: 'grid', gap: '18px' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
            {(dateFrom || dateTo) && (
              <button type="button" onClick={() => { setDateFrom(''); setDateTo(''); }} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontSize: '12.5px' }}>
                Clear
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '14px' }}>
            {[
              ['Total Referrals', overview.totalReferrals, '#0f172a'],
              ['B2B Agent Referrals', overview.b2bReferrals, '#1d4ed8'],
              ['B2C Customer Referrals', overview.b2cReferrals, '#0369a1'],
              ['Pending Commission', `₹${overview.pendingCommission}`, '#b45309'],
              ['Approved Commission', `₹${overview.approvedCommission}`, '#15803d'],
              ['Paid / Credited', `₹${overview.paidCommission}`, brandOrange]
            ].map(([label, val, col]) => (
              <div key={label} style={{ background: '#ffffff', padding: '16px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 2px 10px rgba(15,23,42,0.04)' }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', marginBottom: '6px' }}>{label}</div>
                <div style={{ fontSize: '22px', fontWeight: 800, color: col }}>{val}</div>
              </div>
            ))}
          </div>

          {/* Referral Links */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
            <div style={{ background: '#ffffff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontWeight: 800, fontSize: '16px', color: '#0f172a', marginBottom: '4px' }}>Refer B2B Agent</div>
              <p style={{ margin: '0 0 12px', fontSize: '12.5px', color: '#64748b' }}>
                Invite another retailer, cyber café, or business partner. Commission applies after KYC & qualifying milestone.
              </p>
              <div style={{ padding: '8px 10px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '12px', wordBreak: 'break-all', marginBottom: '10px' }}>
                {b2bLink}
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => copyText(b2bLink, 'B2B Referral Link')} style={{ padding: '7px 12px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Copy Link</button>
                <button type="button" onClick={() => copyText(refCode, 'Referral Code')} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Code: {refCode}</button>
                <a href={`https://wa.me/?text=${encodeURIComponent(`Join MB Mitra One as a B2B Agent: ${b2bLink}`)}`} target="_blank" rel="noreferrer" style={{ padding: '7px 12px', borderRadius: '8px', background: '#16a34a', color: '#fff', fontWeight: 700, fontSize: '12px', textDecoration: 'none' }}>WhatsApp</a>
              </div>
            </div>

            <div style={{ background: '#ffffff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: '16px', color: '#0f172a', marginBottom: '4px' }}>Refer B2C Customer</div>
                <p style={{ margin: '0 0 12px', fontSize: '12.5px', color: '#64748b' }}>
                  Share with end customers. Commission applies after their first eligible transaction per active plan.
                </p>
                <div style={{ padding: '8px 10px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: '12px', wordBreak: 'break-all', marginBottom: '10px' }}>
                  {b2cLink}
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => copyText(b2cLink, 'B2C Referral Link')} style={{ padding: '7px 12px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Copy Link</button>
                  <a href={`https://wa.me/?text=${encodeURIComponent(`Use MB Mitra One services via my referral link: ${b2cLink}`)}`} target="_blank" rel="noreferrer" style={{ padding: '7px 12px', borderRadius: '8px', background: '#16a34a', color: '#fff', fontWeight: 700, fontSize: '12px', textDecoration: 'none' }}>WhatsApp</a>
                </div>
              </div>
              {qrUrl && <img src={qrUrl} alt="Referral QR" style={{ width: '92px', height: '92px', borderRadius: '8px', border: '1px solid #e2e8f0' }} />}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MY REFERRALS */}
      {activeTab === 'referrals' && (
        <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '20px', overflowX: 'auto' }}>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '14px', flexWrap: 'wrap' }}>
            <select value={refTypeFilter} onChange={(e) => setRefTypeFilter(e.target.value)} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}>
              <option value="All">All Types</option>
              <option value="B2B">B2B</option>
              <option value="B2C">B2C</option>
            </select>
            <select value={refStatusFilter} onChange={(e) => setRefStatusFilter(e.target.value)} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}>
              {['All', 'Pending', 'Active', 'Eligible', 'Approved', 'Paid', 'Reversed'].map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>
          {filteredRefs.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#64748b', padding: '24px 0' }}>No referrals recorded yet.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0f172a' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '10px' }}>Referral ID</th>
                  <th style={{ padding: '10px' }}>Type</th>
                  <th style={{ padding: '10px' }}>Name</th>
                  <th style={{ padding: '10px' }}>Mobile</th>
                  <th style={{ padding: '10px' }}>Milestone</th>
                  <th style={{ padding: '10px' }}>Status</th>
                  <th style={{ padding: '10px' }}>Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredRefs.map((r) => (
                  <tr key={r._id} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'left' }}>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{r.referralId}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{r.referralType}</td>
                    <td style={{ padding: '10px' }}>{r.inviteeName || '—'}</td>
                    <td style={{ padding: '10px' }}>{r.inviteeMobile}</td>
                    <td style={{ padding: '10px' }}>{r.qualifyingMilestone}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{r.status}</td>
                    <td style={{ padding: '10px', color: '#64748b' }}>{new Date(r.createdAt).toLocaleDateString('en-GB')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB 3: COMMISSION & EARNINGS */}
      {activeTab === 'ledger' && (
        <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '20px', overflowX: 'auto' }}>
          {ledger.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#64748b', padding: '24px 0' }}>No commission entries yet.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0f172a' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '10px' }}>Ledger ID</th>
                  <th style={{ padding: '10px' }}>Type</th>
                  <th style={{ padding: '10px' }}>Rule</th>
                  <th style={{ padding: '10px' }}>Amount</th>
                  <th style={{ padding: '10px' }}>Status</th>
                  <th style={{ padding: '10px' }}>Reason / Remarks</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((l) => (
                  <tr key={l._id} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'left' }}>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{l.ledgerId}</td>
                    <td style={{ padding: '10px' }}>{l.referralType}</td>
                    <td style={{ padding: '10px' }}>{l.ruleName || l.qualifyingEvent}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>₹{l.amount}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{l.status}</td>
                    <td style={{ padding: '10px', color: '#64748b' }}>{l.reversalReason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB 4: PAYOUT */}
      {activeTab === 'payout' && (
        <div style={{ display: 'grid', gap: '18px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
            {[
              ['Total Earnings', `₹${payoutInfo.totalEarnings}`],
              ['Pending', `₹${payoutInfo.pendingEarnings}`],
              ['Approved', `₹${payoutInfo.approvedEarnings}`],
              ['Available Balance', `₹${payoutInfo.availableBalance}`],
              ['Paid Earnings', `₹${payoutInfo.paidEarnings}`],
              ['Min Threshold', `₹${payoutInfo.minThreshold}`]
            ].map(([k, v]) => (
              <div key={k} style={{ background: '#ffffff', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '12px', color: '#64748b' }}>{k}</div>
                <div style={{ fontSize: '19px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>{v}</div>
              </div>
            ))}
          </div>

          <form onSubmit={handleRequestPayout} style={{ background: '#ffffff', padding: '18px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Amount (₹)</label>
              <input type="number" min={payoutInfo.minThreshold} required value={payoutAmount} onChange={(e) => setPayoutAmount(e.target.value)} placeholder="e.g. 500" style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Method</label>
              <select value={payoutMethod} onChange={(e) => setPayoutMethod(e.target.value)} style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                <option value="Wallet Credit">MB Mitra Wallet Credit</option>
                <option value="Bank Transfer">Bank Transfer (IMPS / NEFT)</option>
                <option value="UPI Payout">UPI Payout</option>
              </select>
            </div>
            {payoutMethod !== 'Wallet Credit' && (
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Destination (UPI / Account)</label>
                <input type="text" required value={destRef} onChange={(e) => setDestRef(e.target.value)} placeholder="UPI ID or Account No." style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </div>
            )}
            <button type="submit" style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              Request Payout
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: PROGRAM DETAILS */}
      {activeTab === 'details' && (
        <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '22px', display: 'grid', gap: '14px' }}>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>How Refer & Earn Works</h3>
          <p style={{ margin: 0, fontSize: '13.5px', color: '#334155', lineHeight: 1.6 }}>
            Share your B2B Agent or B2C Customer referral link. Commissions are calculated strictly according to active Admin-approved rules after required KYC, activation, or qualifying transaction milestones are verified.
          </p>
          {rules.length === 0 ? (
            <div style={{ padding: '14px', borderRadius: '10px', background: '#fff7ed', color: brandOrange, fontWeight: 700, fontSize: '13.5px' }}>
              Commission as per active referral plan.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {rules.map((r) => (
                <div key={r._id} style={{ padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                  <strong>{r.ruleName} ({r.referralType})</strong> — {r.commissionType === 'Percentage' ? `${r.commissionValue}%` : `₹${r.commissionValue}`}
                  <div style={{ fontSize: '12.5px', color: '#475569', marginTop: '4px' }}>
                    Milestone: {r.eligibilityEvent} • Settlement: {r.settlementDays} days
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ReferEarnView;
