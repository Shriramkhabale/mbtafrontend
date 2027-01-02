import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import { apiFetch } from '../../utils/apiClient';

const MONTHS_LIST = [
  { value: 1, label: 'January' }, { value: 2, label: 'February' }, { value: 3, label: 'March' },
  { value: 4, label: 'April' }, { value: 5, label: 'May' }, { value: 6, label: 'June' },
  { value: 7, label: 'July' }, { value: 8, label: 'August' }, { value: 9, label: 'September' },
  { value: 10, label: 'October' }, { value: 11, label: 'November' }, { value: 12, label: 'December' }
];

const formatInr = (amount) => '₹' + Number(amount || 0).toLocaleString('en-IN');

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return dateStr;
  }
};

export function BillingCashBookTab({
  cashbook,
  loading,
  blurBalances,
  filterMode,
  setFilterMode,
  filterDate,
  setFilterDate,
  filterMonth,
  setFilterMonth,
  filterYear,
  setFilterYear,
  customStart,
  setCustomStart,
  customEnd,
  setCustomEnd,
  onOpenFastEntry,
  onRefresh,
  retailerId,
  onEditOpeningBalance,
  moneyTransactions = [],
  customerBills = [],
  onViewPdf,
  onDownloadPdf,
  onPrintBill
}) {
  const [showAddWallet, setShowAddWallet] = useState(false);
  const [walletForm, setWalletForm] = useState({ walletName: '', provider: 'BHIM', upiIdOrHandle: '', openingBalance: '0', color: '#0d9488' });
  const [savingWallet, setSavingWallet] = useState(false);
  const [entrySearch, setEntrySearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('ALL'); // 'ALL' | 'work' | 'transfer' | 'bill' | 'out'

  const headers = useMemo(() => ({
    'Content-Type': 'application/json',
    'x-retailer-id': retailerId,
    'x-user-id': retailerId
  }), [retailerId]);

  const years = useMemo(() => {
    const y = new Date().getFullYear();
    return [y, y - 1, y - 2];
  }, []);

  // Single Unified Ledger: merges Cash Book entries, Money Transfers & Official Bills with zero duplication
  const unifiedRows = useMemo(() => {
    const quickList = (cashbook?.entries || []).map((e) => ({
      rowKey: `quick_${e._id}`,
      raw: e,
      source: e.direction === 'out' ? 'out' : 'work',
      sourceLabel: e.direction === 'out' ? 'Cash Out' : 'Work',
      id: e.entryId,
      date: e.entryDate,
      direction: e.direction,
      title: e.workName || e.categoryName || 'Service',
      subTitle: e.workName && e.workName !== e.categoryName ? e.categoryName : (e.gstEnabled ? `GST ${e.gstRate}%` : ''),
      operatedBy: e.operatedByName || e.createdByName || 'Retailer',
      customerName: e.customerName || 'As a Customer',
      customerMeta: [e.customerMobile, e.customerUid].filter(Boolean).join(' • '),
      account: e.accountName || e.paymentMode || 'Cash Drawer',
      amount: Number(e.totalAmount || e.amountCharged || 0),
      balanceDue: e.direction === 'in' ? Number(e.balanceDue || 0) : 0,
      paymentStatus: e.direction === 'in' ? (e.paymentStatus || (Number(e.balanceDue || 0) > 0 ? 'Partial' : 'Paid')) : 'Paid',
      fee: e.direction === 'in' ? Number(e.costFee || 0) : null,
      profit: e.direction === 'in' ? Number(e.profit || 0) : null,
      canDelete: true,
      canPdf: e.direction === 'in'
    }));

    const seenIds = new Set(quickList.map((r) => r.id));

    const transferList = (moneyTransactions || [])
      .filter((t) => !seenIds.has(t.transactionId))
      .map((t) => {
        const isQuick = String(t.transactionId || '').startsWith('QENT-');
        const isCashOut = isQuick && (t.transactionType === 'Cash Out / Expense' || Number(t.amountDebited) > 0);
        const isOut = isQuick ? isCashOut : t.transactionType === 'Online to Cash';
        const amt = Number(isQuick ? (isCashOut ? t.amountDebited : (t.amountCredited || t.netAmount)) : (t.netAmount || t.cashReceived || 0));
        return {
          rowKey: `txn_${t._id}`,
          raw: isQuick ? { _id: t._id, entryId: t.transactionId, categoryName: t.transactionType, totalAmount: amt } : t,
          source: isQuick ? (isCashOut ? 'out' : 'work') : 'transfer',
          sourceLabel: isQuick ? (isCashOut ? 'Cash Out' : 'Work') : 'Transfer',
          id: t.transactionId,
          date: t.date,
          direction: isOut ? 'out' : 'in',
          title: t.transactionType || 'Money Transfer',
          subTitle: isQuick ? '' : (t.transactionStatus || ''),
          operatedBy: t.createdByName || 'Retailer',
          customerName: t.customerName || '—',
          customerMeta: [t.mobileNumber && t.mobileNumber !== '—' ? t.mobileNumber : '', t.customerUid && t.customerUid !== '—' ? t.customerUid : ''].filter(Boolean).join(' • '),
          account: t.bankName || t.paymentMode || 'Direct',
          amount: amt,
          fee: null,
          profit: isCashOut ? null : Number(t.commission || 0),
          canDelete: isQuick,
          canPdf: isQuick && !isCashOut
        };
      });

    const billList = (customerBills || [])
      .filter((b) => !seenIds.has(b.billNumber))
      .map((b) => ({
        rowKey: `bill_${b.billNumber}`,
        raw: b,
        source: 'bill',
        sourceLabel: 'Bill',
        id: b.billNumber,
        date: b.billDate,
        direction: 'in',
        title: b.workDescription || 'Official Bill',
        subTitle: 'Paid Invoice',
        operatedBy: b.createdByName || 'Retailer',
        customerName: b.customerName || '—',
        customerMeta: [b.customerMobile, b.customerUid].filter(Boolean).join(' • '),
        account: 'Invoice',
        amount: Number(b.totalAmount || b.amount || 0),
        fee: null,
        profit: null,
        canDelete: false,
        canPdf: true
      }));

    const combined = [...quickList, ...transferList, ...billList].sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );

    return combined.filter((row) => {
      if (sourceFilter === 'due') {
        if (Number(row.balanceDue || 0) <= 0) return false;
      } else if (sourceFilter !== 'ALL' && row.source !== sourceFilter) {
        return false;
      }
      if (!entrySearch.trim()) return true;
      const q = entrySearch.trim().toLowerCase();
      return (
        (row.id || '').toLowerCase().includes(q) ||
        (row.title || '').toLowerCase().includes(q) ||
        (row.customerName || '').toLowerCase().includes(q) ||
        (row.customerMeta || '').toLowerCase().includes(q) ||
        (row.account || '').toLowerCase().includes(q) ||
        (row.operatedBy || '').toLowerCase().includes(q)
      );
    });
  }, [cashbook, moneyTransactions, customerBills, sourceFilter, entrySearch]);

  const handleAddWallet = async (e) => {
    e.preventDefault();
    if (!walletForm.walletName.trim()) {
      Swal.fire({ icon: 'warning', title: 'Wallet name required', text: 'e.g., BHIM Wallet or PhonePe Business' });
      return;
    }
    try {
      setSavingWallet(true);
      const res = await apiFetch('/api/crm/billing/wallets', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...walletForm,
          openingBalance: Number(walletForm.openingBalance) || 0
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        Swal.fire({ icon: 'error', title: 'Error', text: data.message || 'Could not add wallet.' });
        return;
      }
      setShowAddWallet(false);
      setWalletForm({ walletName: '', provider: 'BHIM', upiIdOrHandle: '', openingBalance: '0', color: '#0d9488' });
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Wallet added!', showConfirmButton: false, timer: 1300 });
      onRefresh();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    } finally {
      setSavingWallet(false);
    }
  };

  const handleDeleteWallet = async (wallet) => {
    const confirm = await Swal.fire({
      title: `Remove "${wallet.name}"?`,
      text: 'This hides the wallet from Billing without deleting past entries.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Remove'
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await apiFetch(`/api/crm/billing/wallets/${wallet.accountId}`, { method: 'DELETE', headers });
      const data = await res.json();
      if (data.success) {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Wallet removed', showConfirmButton: false, timer: 1200 });
        onRefresh();
      }
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    }
  };

  const handleDeleteEntry = async (entry) => {
    const confirm = await Swal.fire({
      title: `Remove ${entry.entryId}?`,
      text: `Removes "${entry.categoryName} (${formatInr(entry.totalAmount)})" from the table. Total balance and history calculations stay preserved.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Remove Row'
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await apiFetch(`/api/crm/billing/entries/${entry._id}`, { method: 'DELETE', headers });
      const data = await res.json();
      if (data.success) {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Row removed (balances preserved)', showConfirmButton: false, timer: 1400 });
        onRefresh();
      }
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    }
  };

  const handleEditAccountOpening = async (acc) => {
    const { value } = await Swal.fire({
      title: `Opening Balance — ${acc.name}`,
      text: 'Set starting balance for this account. Current balance updates automatically.',
      input: 'number',
      inputValue: Number(acc.openingBalance || 0),
      inputAttributes: { min: '0', step: '0.01' },
      showCancelButton: true,
      confirmButtonColor: '#0284c7',
      confirmButtonText: 'Save',
      inputValidator: (v) => {
        if (v === '' || Number.isNaN(Number(v))) return 'Enter a valid number';
        if (Number(v) < 0) return 'Opening balance cannot be negative';
        return null;
      }
    });
    if (value === undefined) return;
    try {
      if (acc.accountKind === 'wallet') {
        const res = await apiFetch(`/api/crm/billing/wallets/${acc.accountId}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({ openingBalance: Number(value) })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Failed to update wallet opening balance');
      } else {
        const cfgRes = await apiFetch('/api/crm/billing/config', { headers });
        const cfgData = await cfgRes.json();
        const existingList = Array.isArray(cfgData?.config?.accountOpeningBalances) ? cfgData.config.accountOpeningBalances : [];
        const filtered = existingList.filter((item) => String(item.accountId) !== String(acc.accountId));
        filtered.push({ accountId: String(acc.accountId), accountKind: 'bank', openingBalance: Number(value) });
        const res = await apiFetch('/api/crm/billing/config', {
          method: 'PUT',
          headers,
          body: JSON.stringify({ accountOpeningBalances: filtered })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Failed to update bank opening balance');
      }
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Opening balance saved!', showConfirmButton: false, timer: 1200 });
      onRefresh();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    }
  };

  const handleExportExcel = () => {
    if (!unifiedRows || unifiedRows.length === 0) {
      Swal.fire({ icon: 'info', title: 'No records to export', text: 'Adjust your filters or add an entry first.' });
      return;
    }
    const rows = unifiedRows.map((row) => ({
      ID: row.id || '',
      Date: formatDate(row.date),
      Type: row.sourceLabel || '',
      'Work / Details': row.title || '',
      'Operated By': row.operatedBy || '',
      Customer: row.customerName || '',
      'Mobile / UID': row.customerMeta || '',
      Account: row.account || '',
      'Direction': row.direction === 'out' ? 'Out' : 'In',
      'Amount (₹)': Number(row.amount || 0),
      'Fee (₹)': row.fee !== null ? Number(row.fee || 0) : '',
      'Profit (₹)': row.profit !== null ? Number(row.profit || 0) : '',
      'Balance Due (₹)': Number(row.balanceDue || 0)
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 16 }, { wch: 14 }, { wch: 10 }, { wch: 26 }, { wch: 18 },
      { wch: 20 }, { wch: 22 }, { wch: 16 }, { wch: 10 }, { wch: 12 },
      { wch: 10 }, { wch: 12 }, { wch: 14 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Cash Book');
    const stamp = new Date().toISOString().split('T')[0];
    XLSX.writeFile(wb, `MBMitra_CashBook_${stamp}.xlsx`);
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Exported ${rows.length} row(s) to Excel`, showConfirmButton: false, timer: 1400 });
  };

  const handleExportPdf = () => {
    if (!unifiedRows || unifiedRows.length === 0) {
      Swal.fire({ icon: 'info', title: 'No records to export', text: 'Adjust your filters or add an entry first.' });
      return;
    }
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 28;

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('MB Mitra One — My Bill Book (Cash Book Ledger)', margin, 34);

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 90, 105);
    doc.text(
      `Period: ${cashbook?.periodLabel || 'Current Filter'}  |  Filter: ${sourceFilter}  |  Records: ${unifiedRows.length}  |  Generated: ${new Date().toLocaleString('en-IN')}`,
      margin,
      50
    );

    const cols = [
      { label: 'ID', w: 80 },
      { label: 'Date', w: 66 },
      { label: 'Type', w: 48 },
      { label: 'Work / Details', w: 145 },
      { label: 'Operated By', w: 78 },
      { label: 'Customer', w: 108 },
      { label: 'Account', w: 78 },
      { label: 'Amount', w: 62, align: 'right' },
      { label: 'Profit', w: 56, align: 'right' },
      { label: 'Due', w: 54, align: 'right' }
    ];

    let y = 68;
    const rowH = 18;
    const drawHeader = () => {
      doc.setFillColor(15, 23, 42);
      doc.rect(margin, y, cols.reduce((s, c) => s + c.w, 0), rowH + 2, 'F');
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      let x = margin;
      cols.forEach((c) => {
        const tx = c.align === 'right' ? x + c.w - 4 : x + 4;
        doc.text(c.label, tx, y + 13, c.align === 'right' ? { align: 'right' } : undefined);
        x += c.w;
      });
      y += rowH + 2;
    };

    const clip = (str, maxLen) => {
      const s = String(str || '—');
      return s.length > maxLen ? s.slice(0, maxLen - 1) + '…' : s;
    };

    drawHeader();
    let totalIn = 0;
    let totalOut = 0;
    let totalProfit = 0;
    let totalDue = 0;

    unifiedRows.forEach((row, idx) => {
      if (y + rowH > pageH - 42) {
        doc.addPage();
        y = 32;
        drawHeader();
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, cols.reduce((s, c) => s + c.w, 0), rowH, 'F');
      }
      const amt = Number(row.amount || 0);
      if (row.direction === 'out') totalOut += amt;
      else totalIn += amt;
      if (row.profit !== null) totalProfit += Number(row.profit || 0);
      totalDue += Number(row.balanceDue || 0);

      const vals = [
        clip(row.id, 15),
        clip(formatDate(row.date), 12),
        clip(row.sourceLabel, 8),
        clip(row.title, 28),
        clip(row.operatedBy, 14),
        clip(row.customerName, 20),
        clip(row.account, 14),
        `${row.direction === 'out' ? '-' : '+'}Rs.${amt.toLocaleString('en-IN')}`,
        row.profit !== null ? `Rs.${Number(row.profit || 0).toLocaleString('en-IN')}` : '-',
        Number(row.balanceDue || 0) > 0 ? `Rs.${Number(row.balanceDue || 0).toLocaleString('en-IN')}` : '-'
      ];

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      let x = margin;
      cols.forEach((c, ci) => {
        const tx = c.align === 'right' ? x + c.w - 4 : x + 4;
        doc.text(vals[ci], tx, y + 12, c.align === 'right' ? { align: 'right' } : undefined);
        x += c.w;
      });
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + rowH, margin + cols.reduce((s, c) => s + c.w, 0), y + rowH);
      y += rowH;
    });

    // Summary footer
    if (y + 28 > pageH - 20) {
      doc.addPage();
      y = 32;
    }
    y += 12;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Summary  |  Total In: Rs.${totalIn.toLocaleString('en-IN')}   •   Total Out: Rs.${totalOut.toLocaleString('en-IN')}   •   Total Profit: Rs.${totalProfit.toLocaleString('en-IN')}   •   Total Due: Rs.${totalDue.toLocaleString('en-IN')}`,
      margin,
      Math.min(y + 10, pageH - 18)
    );
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('MB Mitra One CRM', pageW - margin, pageH - 14, { align: 'right' });

    const stamp = new Date().toISOString().split('T')[0];
    doc.save(`MBMitra_CashBook_${stamp}.pdf`);
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Exported ${unifiedRows.length} row(s) to PDF`, showConfirmButton: false, timer: 1400 });
  };

  const sensitiveCls = blurBalances ? 'crm-blur-value' : '';
  const drawer = cashbook?.cashDrawer || {};
  const period = cashbook?.period || {};
  const accounts = cashbook?.accounts || [];
  const warnings = cashbook?.warnings || [];
  const moneySummary = cashbook?.moneySummary || {};
  const mbMitraWalletBal = Number(cashbook?.totals?.mbMitraWalletBalance ?? moneySummary.mbMitraWalletBalance ?? 0);

  return (
    <div className="crm-billbook-section">
      {/* Filter Bar: Day / Monthly / Custom Date */}
      <div className="cb-filter-bar">
        <div className="pl-mode-switch">
          <button type="button" className={`pl-switch-btn ${filterMode === 'day' ? 'active' : ''}`} onClick={() => setFilterMode('day')}>
            📅 Day
          </button>
          <button type="button" className={`pl-switch-btn ${filterMode === 'month' ? 'active' : ''}`} onClick={() => setFilterMode('month')}>
            📆 Monthly
          </button>
          <button type="button" className={`pl-switch-btn ${filterMode === 'custom' ? 'active' : ''}`} onClick={() => setFilterMode('custom')}>
            🗓️ Custom Date
          </button>
        </div>

        <div className="cb-filter-inputs">
          {filterMode === 'day' && (
            <input type="date" className="crm-date-input" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
          )}
          {filterMode === 'month' && (
            <>
              <select className="crm-filter-select" value={filterMonth} onChange={(e) => setFilterMonth(Number(e.target.value))}>
                {MONTHS_LIST.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
              <select className="crm-filter-select" value={filterYear} onChange={(e) => setFilterYear(Number(e.target.value))}>
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </>
          )}
          {filterMode === 'custom' && (
            <>
              <input type="date" className="crm-date-input" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
              <span style={{ color: '#94a3b8' }}>to</span>
              <input type="date" className="crm-date-input" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
            </>
          )}
          <button type="button" className="crm-btn-primary cb-fast-cta" onClick={onOpenFastEntry}>
            ⚡ + Fast Entry
          </button>
        </div>
      </div>

      {/* Real Balance Alerts Only (e.g., negative cash/bank balance) */}
      {warnings.length > 0 && (
        <div className="cb-warning-banner">
          <span>⚠️</span>
          <div>
            {warnings.map((w, idx) => <div key={idx}>{w.message}</div>)}
          </div>
        </div>
      )}

      {/* Single Compact Strip: Opening | Cash In | Cash Out | Transaction | Work (+Profit) */}
      <div className="cb-compact-strip">
        <div className="cb-mini-kpi">
          <div className="cb-mini-kpi-top">
            <span>Opening Cash</span>
            <button type="button" className="cb-edit-link" onClick={onEditOpeningBalance}>Edit</button>
          </div>
          <span className={`cb-mini-kpi-val ${sensitiveCls}`}>{formatInr(drawer.openingCashBalance)}</span>
        </div>

        <div className="cb-mini-kpi">
          <div className="cb-mini-kpi-top"><span>Cash In</span><span>↓</span></div>
          <span className={`cb-mini-kpi-val text-emerald ${sensitiveCls}`}>+{formatInr(drawer.periodCashIn)}</span>
        </div>

        <div className="cb-mini-kpi">
          <div className="cb-mini-kpi-top"><span>Cash Out</span><span>↑</span></div>
          <span className={`cb-mini-kpi-val text-rose ${sensitiveCls}`}>−{formatInr(drawer.periodCashOut)}</span>
        </div>

        <div className="cb-mini-kpi">
          <div className="cb-mini-kpi-top"><span>Transaction (In / Out)</span></div>
          <span className={`cb-mini-kpi-val text-blue ${sensitiveCls}`}>
            {formatInr(moneySummary.transactionMoneyIn || 0)} / {formatInr(moneySummary.transactionMoneyOut || 0)}
          </span>
        </div>

        <div className="cb-mini-kpi">
          <div className="cb-mini-kpi-top"><span>Work (Profit)</span></div>
          <span className={`cb-mini-kpi-val text-purple ${sensitiveCls}`}>
            {formatInr(moneySummary.workMoney || period.totalRevenue)} (+{formatInr(moneySummary.workProfit || period.grossServiceProfit)})
          </span>
        </div>
      </div>

      {/* Compact Connected Banks, MB Mitra Wallet & Custom Wallets Row */}
      <div className="cb-accounts-section">
        <div className="cb-section-head">
          <h4>🏦 MB Mitra Wallet, Banks &amp; Wallets ({accounts.length + 1})</h4>
          <button type="button" className="crm-btn-secondary" style={{ padding: '4px 10px', fontSize: '12px' }} onClick={() => setShowAddWallet(prev => !prev)}>
            {showAddWallet ? '✕ Cancel' : '＋ Add Wallet'}
          </button>
        </div>

        {showAddWallet && (
          <form onSubmit={handleAddWallet} className="cb-wallet-form">
            <input
              type="text"
              className="qentry-input"
              placeholder="Wallet Name (e.g. BHIM Wallet) *"
              value={walletForm.walletName}
              onChange={(e) => setWalletForm(p => ({ ...p, walletName: e.target.value }))}
              required
            />
            <select
              className="qentry-input"
              value={walletForm.provider}
              onChange={(e) => setWalletForm(p => ({ ...p, provider: e.target.value }))}
            >
              <option value="BHIM">BHIM UPI</option>
              <option value="PhonePe">PhonePe Business</option>
              <option value="Paytm">Paytm Wallet</option>
              <option value="GPay">Google Pay</option>
              <option value="AmazonPay">Amazon Pay</option>
              <option value="Other">Other Wallet</option>
            </select>
            <input
              type="text"
              className="qentry-input"
              placeholder="UPI ID / Handle (optional)"
              value={walletForm.upiIdOrHandle}
              onChange={(e) => setWalletForm(p => ({ ...p, upiIdOrHandle: e.target.value }))}
            />
            <input
              type="number"
              min="0"
              step="0.01"
              className="qentry-input"
              placeholder="Opening Balance ₹"
              value={walletForm.openingBalance}
              onChange={(e) => setWalletForm(p => ({ ...p, openingBalance: e.target.value }))}
            />
            <button type="submit" className="crm-btn-primary" disabled={savingWallet}>
              {savingWallet ? 'Saving...' : 'Save Wallet'}
            </button>
          </form>
        )}

        <div className="cb-accounts-grid">
          {/* Built-in Live MB Mitra Wallet Balance Card (Read-Only from User Wallet) */}
          <div className="cb-acc-card" style={{ borderTopColor: '#ea580c', background: '#fff7ed' }}>
            <div className="cb-acc-top">
              <span className="cb-acc-badge" style={{ background: '#ffedd5', color: '#c2410c' }}>
                🟠 MB Mitra Wallet
              </span>
            </div>
            <div className="cb-acc-name">MB Mitra Balance</div>
            <div className="cb-acc-sub">Live portal wallet (read-only)</div>
            <div className={`cb-acc-bal ${sensitiveCls}`} style={{ color: '#c2410c' }}>
              {formatInr(mbMitraWalletBal)}
            </div>
            <div className="cb-acc-flow">
              <span style={{ color: '#9a3412', fontSize: '11px' }}>Synced automatically</span>
            </div>
          </div>

          {accounts.map((acc) => (
            <div key={acc.accountId} className="cb-acc-card" style={{ borderTopColor: acc.color || '#0284c7' }}>
              <div className="cb-acc-top">
                <span className="cb-acc-badge">
                  {acc.accountKind === 'wallet' ? '📱 Wallet' : '🏦 Bank'}
                </span>
                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="cb-edit-link"
                    onClick={() => handleEditAccountOpening(acc)}
                    title="Edit opening balance"
                  >
                    Opening: <span className={sensitiveCls}>{formatInr(acc.openingBalance)}</span>
                  </button>
                  {acc.accountKind === 'wallet' && (
                    <button
                      type="button"
                      className="cb-del-mini"
                      onClick={() => handleDeleteWallet(acc)}
                      title="Remove wallet"
                    >
                      🗑️
                    </button>
                  )}
                </div>
              </div>
              <div className="cb-acc-name">{acc.name}</div>
              <div className="cb-acc-sub">{acc.subLabel}</div>
              <div className={`cb-acc-bal ${Number(acc.currentBalance) < 0 ? 'text-rose' : ''} ${sensitiveCls}`}>
                {formatInr(acc.currentBalance)}
              </div>
              <div className="cb-acc-flow">
                <span className={`text-emerald ${sensitiveCls}`}>In +{formatInr(acc.periodIn)}</span>
                <span className={`text-rose ${sensitiveCls}`}>Out −{formatInr(acc.periodOut)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Unified Ledger Toolbar with Source Filter Pills */}
      <div className="crm-billbook-toolbar" style={{ marginTop: '6px', marginBottom: '6px', padding: '6px 10px', flexWrap: 'wrap', gap: '8px' }}>
        <div className="crm-billbook-search-box" style={{ minWidth: '220px' }}>
          <span className="search-icon">🔍</span>
          <input
            type="text"
            placeholder="Search ID, work, customer, mobile, bank..."
            value={entrySearch}
            onChange={(e) => setEntrySearch(e.target.value)}
          />
          {entrySearch && (
            <button type="button" className="search-clear-btn" onClick={() => setEntrySearch('')}>✕</button>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {[
            { key: 'ALL', label: 'All' },
            { key: 'work', label: 'Work' },
            { key: 'due', label: 'Due / Unpaid' },
            { key: 'transfer', label: 'Transfers' },
            { key: 'bill', label: 'Bills' },
            { key: 'out', label: 'Cash Out' }
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              className={`filter-chip ${sourceFilter === f.key ? 'active' : ''}`}
              onClick={() => setSourceFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
          <span className="table-count-label" style={{ marginLeft: '6px' }}>
            <strong>{unifiedRows.length}</strong> record(s)
          </span>
          <button
            type="button"
            className="crm-btn-secondary"
            style={{ padding: '4px 10px', fontSize: '12px', fontWeight: 700, borderColor: '#bbf7d0', background: '#f0fdf4', color: '#15803d' }}
            onClick={handleExportExcel}
            title="Download Cash Book table as Excel (.xlsx)"
          >
            📊 Excel
          </button>
          <button
            type="button"
            className="crm-btn-secondary"
            style={{ padding: '4px 10px', fontSize: '12px', fontWeight: 700, borderColor: '#fecaca', background: '#fef2f2', color: '#b91c1c' }}
            onClick={handleExportPdf}
            title="Download Cash Book table as PDF"
          >
            📄 PDF
          </button>
        </div>
      </div>

      <div className="crm-billbook-table-container">
        <table className="crm-billbook-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Date</th>
              <th>Type</th>
              <th>Work / Details</th>
              <th>Operated By</th>
              <th>Customer</th>
              <th>Account</th>
              <th style={{ textAlign: 'right' }}>Amount</th>
              <th style={{ textAlign: 'right' }}>Fee</th>
              <th style={{ textAlign: 'right' }}>Profit</th>
              <th style={{ textAlign: 'center', width: '105px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="11" style={{ textAlign: 'center', padding: '36px' }}>Loading Cash Book...</td></tr>
            ) : unifiedRows.length === 0 ? (
              <tr>
                <td colSpan="11" style={{ textAlign: 'center', padding: '44px', color: '#64748b' }}>
                  <div style={{ fontSize: '32px', marginBottom: '6px' }}>⚡</div>
                  <strong>No records found</strong>
                  <p style={{ fontSize: '12.5px', marginTop: '4px' }}>
                    Click <strong>＋ Fast Entry</strong> to add a work, bill, or cash entry.
                  </p>
                </td>
              </tr>
            ) : (
              unifiedRows.map((row) => (
                <tr key={row.rowKey}>
                  <td><code className="crm-uid-badge">{row.id}</code></td>
                  <td><span className="crm-table-date">{formatDate(row.date)}</span></td>
                  <td>
                    <span className={`status-pill ${row.source === 'out' ? 'status-failed' : row.source === 'bill' ? 'status-pending' : 'status-successful'}`}>
                      {row.sourceLabel}
                    </span>
                  </td>
                  <td>
                    <strong>{row.title}</strong>
                    {row.subTitle && <div style={{ fontSize: '11px', color: '#64748b' }}>{row.subTitle}</div>}
                  </td>
                  <td>
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155' }}>
                      {row.operatedBy}
                    </span>
                  </td>
                  <td>
                    <div><strong>{row.customerName}</strong></div>
                    {row.customerMeta && (
                      <div style={{ fontSize: '11px', color: '#64748b' }}>{row.customerMeta}</div>
                    )}
                  </td>
                  <td>
                    <span className="crm-mode-badge">{row.account}</span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <strong className={`${row.direction === 'out' ? 'text-rose' : 'text-emerald'} ${sensitiveCls}`}>
                      {row.direction === 'out' ? '−' : '+'}{formatInr(row.amount)}
                    </strong>
                    {Number(row.balanceDue || 0) > 0 && (
                      <div style={{ marginTop: '2px' }}>
                        <span
                          className={sensitiveCls}
                          style={{
                            display: 'inline-block',
                            padding: '1px 6px',
                            borderRadius: '999px',
                            fontSize: '10px',
                            fontWeight: 700,
                            background: '#fef3c7',
                            color: '#b45309',
                            border: '1px solid #fcd34d'
                          }}
                        >
                          Due {formatInr(row.balanceDue)}
                        </span>
                      </div>
                    )}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <span className={sensitiveCls} style={{ color: '#64748b' }}>
                      {row.fee !== null ? formatInr(row.fee) : '—'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {row.profit !== null ? (
                      <strong className={`${row.profit >= 0 ? 'text-purple' : 'text-rose'} ${sensitiveCls}`}>
                        {row.profit >= 0 ? '+' : ''}{formatInr(row.profit)}
                      </strong>
                    ) : '—'}
                  </td>
                  <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                    {row.canPdf && (onPrintBill || onViewPdf) && (
                      <button
                        type="button"
                        className="cb-del-mini"
                        style={{ borderColor: '#cbd5e1', marginRight: '4px' }}
                        onClick={() => (onPrintBill ? onPrintBill(row.raw) : onViewPdf(row.id))}
                        title="Open Printable Non-GST Bill Book"
                      >
                        🖨️
                      </button>
                    )}
                    {row.canPdf && onDownloadPdf && (
                      <button
                        type="button"
                        className="cb-del-mini"
                        style={{ borderColor: '#cbd5e1', marginRight: row.canDelete ? '4px' : 0 }}
                        onClick={(ev) => onDownloadPdf(row.id, ev)}
                        title="Download PDF"
                      >
                        ⬇️
                      </button>
                    )}
                    {row.canDelete && (
                      <button
                        type="button"
                        className="cb-del-mini"
                        onClick={() => handleDeleteEntry(row.raw)}
                        title="Delete entry"
                      >
                        🗑️
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Category Profit Breakdown (Compact Footer Strip below Table) */}
      {(cashbook?.categoryBreakdown || []).length > 0 && (
        <div className="cb-cat-breakdown">
          <h4>Category Summary ({cashbook?.periodLabel})</h4>
          <div className="cb-cat-chips">
            {cashbook.categoryBreakdown.map((c) => (
              <div key={c.categoryName} className="cb-cat-chip">
                <strong>{c.categoryName}</strong>
                <span style={{ color: '#64748b' }}>({c.count})</span>
                <span className={sensitiveCls}>{formatInr(c.revenue)}</span>
                <span className={`text-emerald ${sensitiveCls}`}>+{formatInr(c.profit)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function BillingSettingsTab({
  categories = [],
  rateChart = [],
  config,
  retailerId,
  onRefresh
}) {
  const [catForm, setCatForm] = useState({ name: '', icon: '💼', color: '#ea580c', rateChartKey: '', defaultCharge: '', costFee: '', description: '' });
  const [editingCatId, setEditingCatId] = useState(null);
  const [showCatModal, setShowCatModal] = useState(false);
  const [savingCat, setSavingCat] = useState(false);

  const [newField, setNewField] = useState({ label: '', type: 'text', options: '', required: false });
  const [savingField, setSavingField] = useState(false);

  const headers = useMemo(() => ({
    'Content-Type': 'application/json',
    'x-retailer-id': retailerId,
    'x-user-id': retailerId
  }), [retailerId]);

  const handleRateChartSelect = (key) => {
    const match = rateChart.find(r => r.key === key);
    setCatForm(prev => ({
      ...prev,
      rateChartKey: key,
      costFee: match ? String(match.fee) : prev.costFee
    }));
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!catForm.name.trim()) {
      Swal.fire({ icon: 'warning', title: 'Category name required' });
      return;
    }
    try {
      setSavingCat(true);
      const url = editingCatId ? `/api/crm/billing/categories/${editingCatId}` : '/api/crm/billing/categories';
      const method = editingCatId ? 'PUT' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers,
        body: JSON.stringify({
          ...catForm,
          defaultCharge: Number(catForm.defaultCharge) || 0,
          costFee: Number(catForm.costFee) || 0
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        Swal.fire({ icon: 'error', title: 'Error', text: data.message || 'Could not save category.' });
        return;
      }
      setCatForm({ name: '', icon: '💼', color: '#ea580c', rateChartKey: '', defaultCharge: '', costFee: '', description: '' });
      setEditingCatId(null);
      setShowCatModal(false);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: editingCatId ? 'Category updated!' : 'Category added!', showConfirmButton: false, timer: 1200 });
      onRefresh();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    } finally {
      setSavingCat(false);
    }
  };

  const handleOpenAddCategory = () => {
    setEditingCatId(null);
    setCatForm({ name: '', icon: '💼', color: '#ea580c', rateChartKey: '', defaultCharge: '', costFee: '', description: '' });
    setShowCatModal(true);
  };

  const handleEditCategory = (cat) => {
    setEditingCatId(cat._id);
    setCatForm({
      name: cat.name || '',
      icon: cat.icon || '💼',
      color: cat.color || '#ea580c',
      rateChartKey: cat.rateChartKey || '',
      defaultCharge: String(cat.defaultCharge ?? ''),
      costFee: String(cat.costFee ?? ''),
      description: cat.description || ''
    });
    setShowCatModal(true);
  };

  const handleDeleteCategory = async (cat) => {
    const confirm = await Swal.fire({
      title: `Delete "${cat.name}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Delete'
    });
    if (!confirm.isConfirmed) return;
    const res = await apiFetch(`/api/crm/billing/categories/${cat._id}`, { method: 'DELETE', headers });
    const data = await res.json();
    if (data.success) {
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Category deleted', showConfirmButton: false, timer: 1100 });
      onRefresh();
    }
  };

  const existingFields = config?.customFields || [];

  const handleAddField = async (e) => {
    e.preventDefault();
    if (!newField.label.trim()) {
      Swal.fire({ icon: 'warning', title: 'Field label required' });
      return;
    }
    const updated = [
      ...existingFields,
      {
        label: newField.label.trim(),
        type: newField.type,
        options: newField.type === 'select'
          ? newField.options.split(',').map(o => o.trim()).filter(Boolean)
          : [],
        required: newField.required,
        isActive: true
      }
    ];
    try {
      setSavingField(true);
      const res = await apiFetch('/api/crm/billing/config', {
        method: 'PUT',
        headers,
        body: JSON.stringify({ customFields: updated })
      });
      const data = await res.json();
      if (data.success) {
        setNewField({ label: '', type: 'text', options: '', required: false });
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Custom field saved!', showConfirmButton: false, timer: 1200 });
        onRefresh();
      }
    } finally {
      setSavingField(false);
    }
  };

  const handleDeleteField = async (idx) => {
    const updated = existingFields.filter((_, i) => i !== idx);
    const res = await apiFetch('/api/crm/billing/config', {
      method: 'PUT',
      headers,
      body: JSON.stringify({ customFields: updated })
    });
    const data = await res.json();
    if (data.success) {
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Field removed', showConfirmButton: false, timer: 1100 });
      onRefresh();
    }
  };

  return (
    <div className="crm-billbook-section">
      {/* 1. Dynamic Work Categories */}
      <div className="cb-settings-card">
        <div className="cb-section-head">
          <div>
            <h4>🗂️ Work Categories</h4>
            <p style={{ margin: '2px 0 0' }}>Manage service categories and link rate-chart fees for automatic profit calculation.</p>
          </div>
          <button type="button" className="crm-btn-primary" onClick={handleOpenAddCategory}>
            ＋ Add Category
          </button>
        </div>

        {/* Popup Modal Card for Add / Edit Work Category */}
        {showCatModal && typeof document !== 'undefined' && createPortal(
          <div
            className="crm-modal-overlay qentry-overlay"
            style={{ position: 'fixed', inset: 0, zIndex: 99999, padding: '20px 16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={() => setShowCatModal(false)}
          >
            <div
              className="crm-modal-dialog"
              style={{ maxWidth: '500px', width: '95%', textAlign: 'left', overflow: 'hidden' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="crm-dialog-header" style={{ padding: '14px 18px' }}>
                <div className="crm-dialog-title-wrap">
                  <span className="crm-dialog-icon">{catForm.icon || '💼'}</span>
                  <div>
                    <h3>{editingCatId ? 'Edit Work Category' : 'Add Work Category'}</h3>
                    <p>Configure default charge and cost fee</p>
                  </div>
                </div>
                <button type="button" className="crm-dialog-close" onClick={() => setShowCatModal(false)}>✕</button>
              </div>
              <form onSubmit={handleSaveCategory}>
                <div className="crm-dialog-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px 18px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '78px 1fr', gap: '10px' }}>
                    <div>
                      <label className="qentry-sub-label">Icon</label>
                      <input
                        type="text"
                        className="qentry-input"
                        style={{ textAlign: 'center', fontSize: '18px' }}
                        value={catForm.icon}
                        onChange={(e) => setCatForm(p => ({ ...p, icon: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="qentry-sub-label">Category Name *</label>
                      <input
                        type="text"
                        className="qentry-input"
                        placeholder="Category Name"
                        value={catForm.name}
                        onChange={(e) => setCatForm(p => ({ ...p, name: e.target.value }))}
                        required
                        autoFocus
                      />
                    </div>
                  </div>

                  <div>
                    <label className="qentry-sub-label">Linked Rate Chart (optional)</label>
                    <select className="qentry-input" value={catForm.rateChartKey} onChange={(e) => handleRateChartSelect(e.target.value)}>
                      <option value="">Manual Cost Fee</option>
                      {rateChart.map(r => (
                        <option key={r.key} value={r.key}>{r.label} (₹{r.fee})</option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div>
                      <label className="qentry-sub-label">Default Charge (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="qentry-input"
                        placeholder="0"
                        value={catForm.defaultCharge}
                        onChange={(e) => setCatForm(p => ({ ...p, defaultCharge: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="qentry-sub-label">Cost Fee (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="qentry-input"
                        placeholder="0"
                        value={catForm.costFee}
                        onChange={(e) => setCatForm(p => ({ ...p, costFee: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="qentry-profit-bar" style={{ marginTop: 0 }}>
                    <span>Estimated Profit:</span>
                    <strong className="qentry-profit-val">
                      +₹{((Number(catForm.defaultCharge) || 0) - (Number(catForm.costFee) || 0)).toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>
                <div className="crm-dialog-footer" style={{ padding: '12px 18px' }}>
                  <button type="button" className="crm-btn-secondary" onClick={() => setShowCatModal(false)}>Cancel</button>
                  <button type="submit" className="crm-btn-primary" disabled={savingCat}>
                    {savingCat ? 'Saving...' : editingCatId ? 'Update Category' : 'Save Category'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

        <div className="crm-billbook-table-container" style={{ marginTop: '14px' }}>
          <table className="crm-billbook-table">
            <thead>
              <tr>
                <th>Category</th>
                <th style={{ textAlign: 'right' }}>Default Charge</th>
                <th>Linked Rate Chart</th>
                <th style={{ textAlign: 'right' }}>Effective Cost Fee</th>
                <th style={{ textAlign: 'right' }}>Est. Profit</th>
                <th style={{ textAlign: 'center', width: '130px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map(cat => (
                <tr key={cat._id}>
                  <td><strong>{cat.icon} {cat.name}</strong></td>
                  <td style={{ textAlign: 'right' }}>{formatInr(cat.defaultCharge)}</td>
                  <td>
                    {cat.rateChartKey ? (
                      <span className={`status-pill ${cat.rateChartFound ? 'status-successful' : 'status-pending'}`}>
                        {cat.rateChartFound ? `✓ ${cat.rateChartLabel}` : `⚠ Missing: ${cat.rateChartKey}`}
                      </span>
                    ) : <span style={{ color: '#94a3b8' }}>Manual</span>}
                  </td>
                  <td style={{ textAlign: 'right' }}>{formatInr(cat.effectiveCostFee)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <strong className="text-emerald">+{formatInr((Number(cat.defaultCharge) || 0) - (Number(cat.effectiveCostFee) || 0))}</strong>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button type="button" className="crm-btn-view-bill" onClick={() => handleEditCategory(cat)}>✏️</button>
                    <button type="button" className="cb-del-mini" style={{ marginLeft: '6px' }} onClick={() => handleDeleteCategory(cat)}>🗑️</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Dynamic Custom Fields */}
      <div className="cb-settings-card" style={{ marginTop: '20px' }}>
        <h4>🧩 Custom Fast-Entry Fields</h4>
        <p>Add extra fields (e.g., Application No, Village, Vehicle No, Ticket PNR) that appear in the Fast Entry form.</p>

        <form onSubmit={handleAddField} className="cb-cat-form">
          <input type="text" className="qentry-input" placeholder="Field Label (e.g. Token No) *" value={newField.label} onChange={(e) => setNewField(p => ({ ...p, label: e.target.value }))} required />
          <select className="qentry-input" value={newField.type} onChange={(e) => setNewField(p => ({ ...p, type: e.target.value }))}>
            <option value="text">Text</option>
            <option value="number">Number</option>
            <option value="date">Date</option>
            <option value="select">Dropdown</option>
            <option value="textarea">Long Note</option>
          </select>
          {newField.type === 'select' && (
            <input type="text" className="qentry-input" placeholder="Options (comma separated)" value={newField.options} onChange={(e) => setNewField(p => ({ ...p, options: e.target.value }))} />
          )}
          <label className="qentry-checkbox-label">
            <input type="checkbox" checked={newField.required} onChange={(e) => setNewField(p => ({ ...p, required: e.target.checked }))} />
            <span>Required</span>
          </label>
          <button type="submit" className="crm-btn-primary" disabled={savingField}>
            {savingField ? 'Adding...' : '＋ Add Field'}
          </button>
        </form>

        <div className="cb-field-chips">
          {existingFields.length === 0 ? (
            <span style={{ color: '#64748b', fontSize: '13px' }}>No custom fields added yet.</span>
          ) : (
            existingFields.map((f, idx) => (
              <div key={f.fieldKey || idx} className="cb-field-chip">
                <strong>{f.label}</strong>
                <span className="cb-field-type">{f.type}{f.required ? ' • req' : ''}</span>
                <button type="button" className="cb-del-mini" onClick={() => handleDeleteField(idx)}>✕</button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 3. Service Rate Chart */}
      <div className="cb-settings-card" style={{ marginTop: '20px' }}>
        <h4>📋 Service Rate Chart</h4>
        <p>Portal service fees used for automatic profit calculation.</p>
        <div className="cb-cat-chips">
          {rateChart.map(r => (
            <div key={r.key} className="cb-cat-chip">
              <strong>{r.label}</strong>
              <span style={{ color: '#64748b', fontSize: '11px' }}>{r.group}</span>
              <span className="text-blue"><strong>₹{r.fee}</strong></span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
