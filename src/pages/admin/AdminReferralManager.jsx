import React, { useState, useEffect, useCallback } from 'react';
import Swal from 'sweetalert2';

const API_URL = process.env.REACT_APP_API_URL || '';

const AdminReferralManager = () => {
  const [tab, setTab] = useState('overview'); // overview | referrals | rules | ledger | payouts | reports
  const [overview, setOverview] = useState({});
  const [referrals, setReferrals] = useState([]);
  const [rules, setRules] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [payouts, setPayouts] = useState([]);

  const [ruleForm, setRuleForm] = useState({
    ruleName: '',
    referralType: 'B2B',
    commissionType: 'Fixed',
    commissionValue: '',
    eligibilityEvent: 'KYC + Activation + First Qualifying Transaction',
    minTransactionValue: 0,
    settlementDays: 7,
    isActive: true
  });

  const loadAll = useCallback(async () => {
    try {
      const [ov, rf, rl, lg, py] = await Promise.all([
        fetch(`${API_URL}/api/referrals/admin/overview`).then((r) => r.json()),
        fetch(`${API_URL}/api/referrals/admin/referrals`).then((r) => r.json()),
        fetch(`${API_URL}/api/referrals/admin/rules`).then((r) => r.json()),
        fetch(`${API_URL}/api/referrals/admin/ledger`).then((r) => r.json()),
        fetch(`${API_URL}/api/referrals/admin/payouts`).then((r) => r.json())
      ]);
      if (ov && !ov.message) setOverview(ov);
      if (Array.isArray(rf)) setReferrals(rf);
      if (Array.isArray(rl)) setRules(rl);
      if (Array.isArray(lg)) setLedger(lg);
      if (Array.isArray(py)) setPayouts(py);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveRule = async (e) => {
    e.preventDefault();
    const res = await fetch(`${API_URL}/api/referrals/admin/rules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...ruleForm, commissionValue: Number(ruleForm.commissionValue) || 0 })
    });
    if (res.ok) {
      setRuleForm({ ...ruleForm, ruleName: '', commissionValue: '' });
      loadAll();
      Swal.fire('Saved!', 'Commission rule created.', 'success');
    }
  };

  const handleToggleRule = async (r) => {
    await fetch(`${API_URL}/api/referrals/admin/rules/${r._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !r.isActive })
    });
    loadAll();
  };

  const handleLedgerDecision = async (id, status) => {
    let reason = '';
    if (['Reversed', 'Rejected', 'Hold'].includes(status)) {
      const res = await Swal.fire({ title: `Reason for ${status}`, input: 'text', showCancelButton: true });
      if (!res.isConfirmed || !res.value) return;
      reason = res.value;
    }
    const resp = await fetch(`${API_URL}/api/referrals/admin/ledger/${id}/decision`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, reason })
    });
    if (resp.ok) {
      loadAll();
      Swal.fire('Updated!', `Commission marked ${status}.`, 'success');
    }
  };

  const handlePayoutStatus = async (p, status) => {
    const resp = await fetch(`${API_URL}/api/referrals/admin/payouts/${p._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    if (resp.ok) {
      loadAll();
      Swal.fire('Updated!', `Payout marked ${status}.`, 'success');
    }
  };

  const exportCsv = () => {
    const rows = [
      ['Referral ID', 'Referrer', 'Type', 'Invitee', 'Mobile', 'Status', 'Date'],
      ...referrals.map((r) => [r.referralId, r.referrerUserId, r.referralType, r.inviteeName, r.inviteeMobile, r.status, r.createdAt])
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'referrals-report.csv';
    a.click();
  };

  const brandOrange = '#ea580c';
  const inputStyle = { width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' };

  return (
    <div style={{ padding: '16px', color: '#0f172a', textAlign: 'left' }}>
      <h2 style={{ margin: '0 0 14px', fontSize: '20px', fontWeight: 800 }}>Refer & Earn Management</h2>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '18px', flexWrap: 'wrap' }}>
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'referrals', label: `Referrals (${referrals.length})` },
          { id: 'rules', label: `Commission Rules (${rules.length})` },
          { id: 'ledger', label: `Commission Ledger (${ledger.length})` },
          { id: 'payouts', label: `Payouts (${payouts.length})` },
          { id: 'reports', label: 'Reports & Export' }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: tab === t.id ? 'none' : '1px solid #cbd5e1',
              background: tab === t.id ? brandOrange : '#ffffff',
              color: tab === t.id ? '#fff' : '#0f172a',
              fontWeight: 700,
              fontSize: '12.5px',
              cursor: 'pointer'
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px' }}>
          {[
            ['Total Referrals', overview.totalReferrals || 0],
            ['B2B Referrals', overview.b2bReferrals || 0],
            ['B2C Referrals', overview.b2cReferrals || 0],
            ['Pending Liability', `₹${overview.pendingLiability || 0}`],
            ['Approved Commission', `₹${overview.approvedCommission || 0}`],
            ['Paid Commission', `₹${overview.paidCommission || 0}`],
            ['Reversed Commission', `₹${overview.reversedCommission || 0}`],
            ['Pending Payouts', overview.pendingPayouts || 0]
          ].map(([k, v]) => (
            <div key={k} style={{ background: '#ffffff', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '12px', color: '#64748b' }}>{k}</div>
              <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>{v}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'referrals' && (
        <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0f172a' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                <th style={{ padding: '10px' }}>ID</th>
                <th style={{ padding: '10px' }}>Referrer</th>
                <th style={{ padding: '10px' }}>Type</th>
                <th style={{ padding: '10px' }}>Invitee</th>
                <th style={{ padding: '10px' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {referrals.map((r) => (
                <tr key={r._id} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'left' }}>
                  <td style={{ padding: '10px', fontWeight: 700 }}>{r.referralId}</td>
                  <td style={{ padding: '10px' }}>{r.referrerUserId}</td>
                  <td style={{ padding: '10px' }}>{r.referralType}</td>
                  <td style={{ padding: '10px' }}>{r.inviteeName || r.inviteeMobile}</td>
                  <td style={{ padding: '10px', fontWeight: 700 }}>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'rules' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px', alignItems: 'start' }}>
          <form onSubmit={handleSaveRule} style={{ background: '#ffffff', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'grid', gap: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '15px' }}>Create Commission Rule</h3>
            <input required style={inputStyle} placeholder="Rule Name *" value={ruleForm.ruleName} onChange={(e) => setRuleForm({ ...ruleForm, ruleName: e.target.value })} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <select style={inputStyle} value={ruleForm.referralType} onChange={(e) => setRuleForm({ ...ruleForm, referralType: e.target.value })}>
                <option value="B2B">B2B Agent</option>
                <option value="B2C">B2C Customer</option>
              </select>
              <select style={inputStyle} value={ruleForm.commissionType} onChange={(e) => setRuleForm({ ...ruleForm, commissionType: e.target.value })}>
                <option value="Fixed">Fixed (₹)</option>
                <option value="Percentage">Percentage (%)</option>
              </select>
            </div>
            <input required type="number" min="0" style={inputStyle} placeholder="Commission Value *" value={ruleForm.commissionValue} onChange={(e) => setRuleForm({ ...ruleForm, commissionValue: e.target.value })} />
            <input style={inputStyle} placeholder="Eligibility Event" value={ruleForm.eligibilityEvent} onChange={(e) => setRuleForm({ ...ruleForm, eligibilityEvent: e.target.value })} />
            <button type="submit" style={{ padding: '10px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Save Rule</button>
          </form>

          <div style={{ background: '#ffffff', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'grid', gap: '10px' }}>
            {rules.map((r) => (
              <div key={r._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                <div>
                  <strong>{r.ruleName}</strong> ({r.referralType}) — {r.commissionType === 'Percentage' ? `${r.commissionValue}%` : `₹${r.commissionValue}`}
                  <div style={{ fontSize: '12px', color: '#64748b' }}>{r.eligibilityEvent}</div>
                </div>
                <button type="button" onClick={() => handleToggleRule(r)} style={{ padding: '5px 10px', borderRadius: '6px', border: 'none', background: r.isActive ? '#dcfce7' : '#fee2e2', color: r.isActive ? '#166534' : '#b91c1c', fontWeight: 700, cursor: 'pointer' }}>
                  {r.isActive ? 'Active' : 'Inactive'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'ledger' && (
        <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0f172a' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                <th style={{ padding: '10px' }}>Ledger ID</th>
                <th style={{ padding: '10px' }}>Referrer</th>
                <th style={{ padding: '10px' }}>Amount</th>
                <th style={{ padding: '10px' }}>Status</th>
                <th style={{ padding: '10px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((l) => (
                <tr key={l._id} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'left' }}>
                  <td style={{ padding: '10px', fontWeight: 700 }}>{l.ledgerId}</td>
                  <td style={{ padding: '10px' }}>{l.referrerUserId}</td>
                  <td style={{ padding: '10px', fontWeight: 700 }}>₹{l.amount}</td>
                  <td style={{ padding: '10px', fontWeight: 700 }}>{l.status}</td>
                  <td style={{ padding: '10px', display: 'flex', gap: '6px' }}>
                    <button type="button" onClick={() => handleLedgerDecision(l._id, 'Approved')} style={{ padding: '4px 8px', borderRadius: '6px', border: 'none', background: '#dcfce7', color: '#166534', fontWeight: 700, cursor: 'pointer' }}>Approve</button>
                    <button type="button" onClick={() => handleLedgerDecision(l._id, 'Hold')} style={{ padding: '4px 8px', borderRadius: '6px', border: 'none', background: '#fef3c7', color: '#b45309', fontWeight: 700, cursor: 'pointer' }}>Hold</button>
                    <button type="button" onClick={() => handleLedgerDecision(l._id, 'Reversed')} style={{ padding: '4px 8px', borderRadius: '6px', border: 'none', background: '#fee2e2', color: '#b91c1c', fontWeight: 700, cursor: 'pointer' }}>Reverse</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payouts' && (
        <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0f172a' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                <th style={{ padding: '10px' }}>Payout ID</th>
                <th style={{ padding: '10px' }}>Retailer</th>
                <th style={{ padding: '10px' }}>Method</th>
                <th style={{ padding: '10px' }}>Amount</th>
                <th style={{ padding: '10px' }}>Status</th>
                <th style={{ padding: '10px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {payouts.map((p) => (
                <tr key={p._id} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'left' }}>
                  <td style={{ padding: '10px', fontWeight: 700 }}>{p.payoutId}</td>
                  <td style={{ padding: '10px' }}>{p.retailerName}</td>
                  <td style={{ padding: '10px' }}>{p.payoutMethod}</td>
                  <td style={{ padding: '10px', fontWeight: 700 }}>₹{p.amount}</td>
                  <td style={{ padding: '10px', fontWeight: 700 }}>{p.status}</td>
                  <td style={{ padding: '10px', display: 'flex', gap: '6px' }}>
                    <button type="button" onClick={() => handlePayoutStatus(p, 'Paid')} style={{ padding: '4px 8px', borderRadius: '6px', border: 'none', background: '#dcfce7', color: '#166534', fontWeight: 700, cursor: 'pointer' }}>Mark Paid</button>
                    <button type="button" onClick={() => handlePayoutStatus(p, 'Rejected')} style={{ padding: '4px 8px', borderRadius: '6px', border: 'none', background: '#fee2e2', color: '#b91c1c', fontWeight: 700, cursor: 'pointer' }}>Reject</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reports' && (
        <div style={{ background: '#ffffff', padding: '18px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 10px', fontSize: '16px' }}>Referral & Payout Reports</h3>
          <p style={{ fontSize: '13px', color: '#64748b' }}>Export all referral attribution records to CSV.</p>
          <button type="button" onClick={exportCsv} style={{ padding: '9px 16px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
            Export Referrals CSV
          </button>
        </div>
      )}
    </div>
  );
};

export default AdminReferralManager;
