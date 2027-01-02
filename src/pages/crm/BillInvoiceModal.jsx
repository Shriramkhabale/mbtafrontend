import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';
import { apiFetch } from '../../utils/apiClient';

function numberToIndianWords(num) {
  const n = Math.floor(Math.max(0, Number(num) || 0));
  if (n === 0) return 'Zero Rupees Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (x) => {
    if (x < 20) return ones[x];
    const t = Math.floor(x / 10);
    const o = x % 10;
    return `${tens[t]}${o ? ' ' + ones[o] : ''}`;
  };

  const threeDigits = (x) => {
    const h = Math.floor(x / 100);
    const rem = x % 100;
    return `${h ? ones[h] + ' Hundred' : ''}${h && rem ? ' ' : ''}${rem ? twoDigits(rem) : ''}`;
  };

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  const parts = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  const paise = Math.round(((Number(num) || 0) - n) * 100);
  const paisePart = paise > 0 ? ` and ${twoDigits(paise)} Paise` : '';
  return `${parts.join(' ')} Rupees${paisePart} Only`;
}

function formatDateDMY(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export default function BillInvoiceModal({
  isOpen,
  entry,
  retailerId,
  onClose,
  onUpdated,
  onOpenLegacyPdf
}) {
  const [billTo, setBillTo] = useState({ customerName: '', shopName: '', address: '', mobile: '' });
  const [serviceInfo, setServiceInfo] = useState({ service: '', refNo: '', handledBy: '', remarks: '' });
  const [items, setItems] = useState([]);
  const [otherCharges, setOtherCharges] = useState('0');
  const [amountReceived, setAmountReceived] = useState('0');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [txnRef, setTxnRef] = useState('');
  const [receivedBy, setReceivedBy] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [saving, setSaving] = useState(false);

  const isQuickEntry = Boolean(entry && entry._id && String(entry.entryId || entry.id || '').startsWith('QENT-'));
  const billNo = entry ? (entry.entryId || entry.billNumber || entry.id || 'MMO-0001') : 'MMO-0001';

  useEffect(() => {
    if (!isOpen || !entry) return;
    const rawDate = entry.entryDate || entry.billDate || entry.date || new Date().toISOString();
    const baseAmount = Number(entry.amountCharged || entry.totalAmount || entry.amount || 0);
    const savedDiscount = Number(entry.discount || 0);
    const savedOther = Number(entry.otherCharges || 0);
    const savedReceived = entry.amountReceived !== null && entry.amountReceived !== undefined
      ? Number(entry.amountReceived)
      : Math.max(0, baseAmount - savedDiscount + savedOther + Number(entry.gstAmount || 0));

    setBillTo({
      customerName: entry.customerName || 'Walk-in Customer',
      shopName: entry.customerShop || '',
      address: entry.customerAddress || '',
      mobile: entry.customerMobile || entry.mobileNumber || ''
    });

    setServiceInfo({
      service: entry.workName || entry.categoryName || entry.workDescription || 'Service',
      refNo: entry.referenceNumber || '',
      handledBy: entry.operatedByName || entry.createdByName || 'Retailer (Owner)',
      remarks: entry.remarks || ''
    });

    if (Array.isArray(entry.invoiceItems) && entry.invoiceItems.length > 0) {
      setItems(entry.invoiceItems.map((it) => ({
        description: String(it.description || ''),
        qty: Number(it.qty) || 1,
        rate: Number(it.rate) || 0,
        discount: Number(it.discount) || 0
      })));
    } else {
      setItems([{
        description: entry.workName || entry.categoryName || entry.workDescription || 'Service Charge',
        qty: 1,
        rate: baseAmount,
        discount: savedDiscount
      }]);
    }

    setOtherCharges(String(savedOther));
    setAmountReceived(String(savedReceived));
    setPaymentMode(entry.accountName || entry.paymentMode || 'Cash');
    setTxnRef(entry.referenceNumber || '');
    setReceivedBy(entry.operatedByName || entry.createdByName || 'Retailer (Owner)');
    setPaymentDate(formatDateDMY(rawDate));
  }, [isOpen, entry]);

  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, it) => sum + ((Number(it.qty) || 0) * (Number(it.rate) || 0)), 0);
    const totalDiscount = items.reduce((sum, it) => sum + (Number(it.discount) || 0), 0);
    const other = Math.max(0, Number(otherCharges) || 0);
    const grandTotal = Math.max(0, Math.round((subtotal - totalDiscount + other) * 100) / 100);
    const received = Math.max(0, Math.min(grandTotal, Number(amountReceived) || 0));
    const balanceDue = Math.max(0, Math.round((grandTotal - received) * 100) / 100);
    const status = balanceDue <= 0 ? 'Paid' : (received > 0 ? 'Partial' : 'Due');
    return {
      subtotal: Math.round(subtotal * 100) / 100,
      totalDiscount: Math.round(totalDiscount * 100) / 100,
      other,
      grandTotal,
      received,
      balanceDue,
      status
    };
  }, [items, otherCharges, amountReceived]);

  const updateItem = (idx, field, val) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: val } : it)));
  };

  const addItem = () => {
    setItems((prev) => [...prev, { description: '', qty: 1, rate: 0, discount: 0 }]);
  };

  const removeItem = (idx) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSaveToEntry = async () => {
    if (!isQuickEntry) return;
    try {
      setSaving(true);
      const res = await apiFetch(`/api/crm/billing/entries/${entry._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-retailer-id': retailerId,
          'x-user-id': retailerId
        },
        body: JSON.stringify({
          amountCharged: totals.subtotal,
          discount: totals.totalDiscount,
          otherCharges: totals.other,
          amountReceived: totals.received,
          customerName: billTo.customerName,
          customerMobile: billTo.mobile,
          referenceNumber: serviceInfo.refNo || txnRef,
          remarks: serviceInfo.remarks,
          invoiceItems: items
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        Swal.fire({ icon: 'error', title: 'Could not update bill', text: data.message || 'Server error.' });
        return;
      }
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Bill & payment saved!', showConfirmButton: false, timer: 1300 });
      if (onUpdated) onUpdated(data.entry);
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !entry) return null;

  const fmt = (v) => Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const modal = (
    <div
      className="crm-modal-overlay mmo-print-overlay"
      style={{ position: 'fixed', inset: 0, zIndex: 99999, padding: '18px 14px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      onClick={onClose}
    >
      <style>{`
        .mmo-sheet {
          background: #ffffff;
          color: #0f172a;
          width: 100%;
          max-width: 820px;
          max-height: 92vh;
          border-radius: 14px;
          box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
        }
        .mmo-sheet * { box-sizing: border-box; color: #0f172a; }
        .mmo-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 18px;
          background: #0f172a;
          color: #ffffff;
          gap: 10px;
          flex-wrap: wrap;
        }
        .mmo-toolbar * { color: #ffffff; }
        .mmo-body {
          padding: 22px 24px;
          overflow-y: auto;
          background: #ffffff;
        }
        .mmo-doc {
          border: 1.5px solid #cbd5e1;
          border-radius: 8px;
          padding: 18px 20px;
          background: #ffffff;
        }
        .mmo-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          border-bottom: 2.5px solid #0f172a;
          padding-bottom: 12px;
          margin-bottom: 14px;
          gap: 12px;
        }
        .mmo-brand {
          font-size: 22px;
          font-weight: 900;
          letter-spacing: 0.4px;
          color: #ea580c !important;
          margin: 0;
        }
        .mmo-subtitle { font-size: 11px; color: #475569 !important; margin: 2px 0 0; }
        .mmo-bill-meta { text-align: right; font-size: 12px; line-height: 1.65; }
        .mmo-grid-2 {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          margin-bottom: 14px;
        }
        .mmo-box {
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          padding: 10px 12px;
          background: #f8fafc;
        }
        .mmo-box-title {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.8px;
          text-transform: uppercase;
          color: #ea580c !important;
          margin-bottom: 6px;
        }
        .mmo-field-row {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-bottom: 4px;
          font-size: 12px;
        }
        .mmo-field-row label {
          width: 92px;
          flex-shrink: 0;
          font-weight: 600;
          color: #475569 !important;
          font-size: 11px;
        }
        .mmo-inline-input {
          width: 100%;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          padding: 3px 6px;
          font-size: 12px;
          background: #ffffff;
          color: #0f172a;
        }
        .mmo-items-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 10px;
          font-size: 12px;
        }
        .mmo-items-table th {
          background: #0f172a;
          color: #ffffff !important;
          padding: 7px 8px;
          text-align: left;
          font-size: 10.5px;
          letter-spacing: 0.4px;
        }
        .mmo-items-table td {
          border: 1px solid #cbd5e1;
          padding: 5px 6px;
          vertical-align: middle;
        }
        .mmo-totals-wrap {
          display: grid;
          grid-template-columns: 1.25fr 1fr;
          gap: 14px;
          margin-top: 10px;
        }
        .mmo-tot-table { width: 100%; border-collapse: collapse; font-size: 12px; }
        .mmo-tot-table td { padding: 4px 8px; border-bottom: 1px solid #e2e8f0; }
        .mmo-grand-row td {
          background: #0f172a;
          color: #ffffff !important;
          font-weight: 800;
          font-size: 13.5px;
          border: none;
        }
        .mmo-due-row td {
          background: #fef2f2;
          color: #b91c1c !important;
          font-weight: 800;
          border-bottom: none;
        }
        .mmo-paid-row td {
          background: #ecfdf5;
          color: #047857 !important;
          font-weight: 800;
          border-bottom: none;
        }
        .mmo-words {
          margin-top: 10px;
          padding: 7px 10px;
          background: #f8fafc;
          border: 1px dashed #cbd5e1;
          border-radius: 6px;
          font-size: 11.5px;
        }
        .mmo-terms {
          margin-top: 12px;
          padding-top: 8px;
          border-top: 1px solid #cbd5e1;
          font-size: 10.5px;
          line-height: 1.5;
          color: #334155 !important;
        }
        .mmo-signs {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          margin-top: 22px;
          padding-top: 6px;
          font-size: 11.5px;
        }
        .mmo-sign-box {
          width: 42%;
          text-align: center;
          border-top: 1px solid #64748b;
          padding-top: 5px;
          font-weight: 700;
        }
        @media print {
          body * { visibility: hidden !important; }
          .mmo-print-overlay, .mmo-print-overlay * { visibility: visible !important; }
          .mmo-print-overlay {
            position: static !important;
            background: #ffffff !important;
            padding: 0 !important;
          }
          .mmo-sheet {
            max-width: 100% !important;
            max-height: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
          .mmo-no-print { display: none !important; }
          .mmo-body { padding: 0 !important; overflow: visible !important; }
          .mmo-doc { border: 1px solid #000000 !important; }
          .mmo-inline-input { border: none !important; padding: 1px 0 !important; background: transparent !important; }
        }
      `}</style>

      <div className="mmo-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="mmo-toolbar mmo-no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '18px' }}>🧾</span>
            <div>
              <strong style={{ fontSize: '14px' }}>MB Mitra One — Non-GST Bill Book ({billNo})</strong>
              <div style={{ fontSize: '11px', opacity: 0.8 }}>Edit items or received amount, then Save or Print / Save PDF</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            {isQuickEntry && (
              <button
                type="button"
                className="crm-btn-primary"
                style={{ background: '#059669', color: '#ffffff', padding: '6px 12px', fontSize: '12px' }}
                disabled={saving}
                onClick={handleSaveToEntry}
              >
                {saving ? 'Saving...' : '💾 Save Payment'}
              </button>
            )}
            <button
              type="button"
              className="crm-btn-primary"
              style={{ background: '#ea580c', color: '#ffffff', padding: '6px 12px', fontSize: '12px' }}
              onClick={() => window.print()}
            >
              🖨️ Print / Save PDF
            </button>
            {onOpenLegacyPdf && (
              <button
                type="button"
                className="crm-btn-secondary"
                style={{ background: '#334155', color: '#ffffff', border: 'none', padding: '6px 10px', fontSize: '12px' }}
                onClick={() => onOpenLegacyPdf(billNo)}
              >
                Server PDF
              </button>
            )}
            <button
              type="button"
              style={{ background: 'transparent', border: '1px solid #64748b', borderRadius: '6px', padding: '4px 10px', cursor: 'pointer', color: '#ffffff' }}
              onClick={onClose}
            >
              ✕
            </button>
          </div>
        </div>

        <div className="mmo-body">
          <div className="mmo-doc">
            {/* Header */}
            <div className="mmo-head">
              <div>
                <h2 className="mmo-brand">MB MITRA ONE</h2>
                <p className="mmo-subtitle">Professional Digital Service &amp; Non-GST Bill Book</p>
                <p className="mmo-subtitle">Retailer ID: {retailerId}</p>
              </div>
              <div className="mmo-bill-meta">
                <div><strong>Bill No.:</strong> {billNo}</div>
                <div><strong>Date:</strong> {formatDateDMY(entry.entryDate || entry.billDate || entry.date)}</div>
                <div>
                  <span
                    style={{
                      display: 'inline-block',
                      marginTop: '3px',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      fontSize: '10.5px',
                      fontWeight: 800,
                      background: totals.status === 'Paid' ? '#dcfce7' : (totals.status === 'Partial' ? '#fef3c7' : '#fee2e2'),
                      color: totals.status === 'Paid' ? '#166534' : (totals.status === 'Partial' ? '#92400e' : '#991b1b')
                    }}
                  >
                    {totals.status.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            {/* Bill To & Service Details */}
            <div className="mmo-grid-2">
              <div className="mmo-box">
                <div className="mmo-box-title">Bill To</div>
                <div className="mmo-field-row">
                  <label>Customer</label>
                  <input className="mmo-inline-input" value={billTo.customerName} onChange={(e) => setBillTo((p) => ({ ...p, customerName: e.target.value }))} />
                </div>
                <div className="mmo-field-row">
                  <label>Shop Name</label>
                  <input className="mmo-inline-input" placeholder="Optional" value={billTo.shopName} onChange={(e) => setBillTo((p) => ({ ...p, shopName: e.target.value }))} />
                </div>
                <div className="mmo-field-row">
                  <label>Address</label>
                  <input className="mmo-inline-input" placeholder="Optional" value={billTo.address} onChange={(e) => setBillTo((p) => ({ ...p, address: e.target.value }))} />
                </div>
                <div className="mmo-field-row">
                  <label>Mobile</label>
                  <input className="mmo-inline-input" value={billTo.mobile} onChange={(e) => setBillTo((p) => ({ ...p, mobile: e.target.value }))} />
                </div>
              </div>

              <div className="mmo-box">
                <div className="mmo-box-title">Service Details</div>
                <div className="mmo-field-row">
                  <label>Service</label>
                  <input className="mmo-inline-input" value={serviceInfo.service} onChange={(e) => setServiceInfo((p) => ({ ...p, service: e.target.value }))} />
                </div>
                <div className="mmo-field-row">
                  <label>Ref / App No.</label>
                  <input className="mmo-inline-input" placeholder="Optional" value={serviceInfo.refNo} onChange={(e) => setServiceInfo((p) => ({ ...p, refNo: e.target.value }))} />
                </div>
                <div className="mmo-field-row">
                  <label>Handled By</label>
                  <input className="mmo-inline-input" value={serviceInfo.handledBy} onChange={(e) => setServiceInfo((p) => ({ ...p, handledBy: e.target.value }))} />
                </div>
                <div className="mmo-field-row">
                  <label>Remarks</label>
                  <input className="mmo-inline-input" placeholder="Optional" value={serviceInfo.remarks} onChange={(e) => setServiceInfo((p) => ({ ...p, remarks: e.target.value }))} />
                </div>
              </div>
            </div>

            {/* Itemized Table */}
            <table className="mmo-items-table">
              <thead>
                <tr>
                  <th style={{ width: '42px', textAlign: 'center' }}>NO.</th>
                  <th>PARTICULARS / SERVICE DESCRIPTION</th>
                  <th style={{ width: '68px', textAlign: 'center' }}>QTY</th>
                  <th style={{ width: '100px', textAlign: 'right' }}>RATE (₹)</th>
                  <th style={{ width: '100px', textAlign: 'right' }}>DISCOUNT (₹)</th>
                  <th style={{ width: '110px', textAlign: 'right' }}>AMOUNT (₹)</th>
                  <th className="mmo-no-print" style={{ width: '36px' }} />
                </tr>
              </thead>
              <tbody>
                {items.map((it, idx) => {
                  const lineAmt = Math.max(0, (Number(it.qty) || 0) * (Number(it.rate) || 0) - (Number(it.discount) || 0));
                  return (
                    <tr key={idx}>
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>{idx + 1}</td>
                      <td>
                        <input
                          className="mmo-inline-input"
                          value={it.description}
                          placeholder="Service description"
                          onChange={(e) => updateItem(idx, 'description', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          className="mmo-inline-input"
                          style={{ textAlign: 'center' }}
                          value={it.qty}
                          onChange={(e) => updateItem(idx, 'qty', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="mmo-inline-input"
                          style={{ textAlign: 'right' }}
                          value={it.rate}
                          onChange={(e) => updateItem(idx, 'rate', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="mmo-inline-input"
                          style={{ textAlign: 'right' }}
                          value={it.discount}
                          onChange={(e) => updateItem(idx, 'discount', e.target.value)}
                        />
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>₹{fmt(lineAmt)}</td>
                      <td className="mmo-no-print" style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#dc2626' }}
                          title="Remove row"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <button
              type="button"
              className="mmo-no-print"
              onClick={addItem}
              style={{
                padding: '4px 10px',
                fontSize: '11.5px',
                fontWeight: 700,
                borderRadius: '6px',
                border: '1px dashed #64748b',
                background: '#f8fafc',
                cursor: 'pointer',
                marginBottom: '6px'
              }}
            >
              ＋ Add Row
            </button>

            {/* Payment Details + Totals */}
            <div className="mmo-totals-wrap">
              <div className="mmo-box">
                <div className="mmo-box-title">Payment Details</div>
                <div className="mmo-field-row">
                  <label>Mode</label>
                  <input className="mmo-inline-input" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} />
                </div>
                <div className="mmo-field-row">
                  <label>Txn Ref.</label>
                  <input className="mmo-inline-input" placeholder="UPI / Receipt No." value={txnRef} onChange={(e) => setTxnRef(e.target.value)} />
                </div>
                <div className="mmo-field-row">
                  <label>Received By</label>
                  <input className="mmo-inline-input" value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} />
                </div>
                <div className="mmo-field-row">
                  <label>Pay Date</label>
                  <input className="mmo-inline-input" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
                </div>
              </div>

              <table className="mmo-tot-table">
                <tbody>
                  <tr>
                    <td>Subtotal</td>
                    <td style={{ textAlign: 'right' }}>₹{fmt(totals.subtotal)}</td>
                  </tr>
                  <tr>
                    <td>Discount</td>
                    <td style={{ textAlign: 'right', color: '#dc2626' }}>− ₹{fmt(totals.totalDiscount)}</td>
                  </tr>
                  <tr>
                    <td>Other Charges</td>
                    <td style={{ textAlign: 'right' }}>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="mmo-inline-input"
                        style={{ width: '90px', textAlign: 'right' }}
                        value={otherCharges}
                        onChange={(e) => setOtherCharges(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr className="mmo-grand-row">
                    <td>GRAND TOTAL</td>
                    <td style={{ textAlign: 'right' }}>₹{fmt(totals.grandTotal)}</td>
                  </tr>
                  <tr>
                    <td><strong>Amount Received</strong></td>
                    <td style={{ textAlign: 'right' }}>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="mmo-inline-input"
                        style={{ width: '90px', textAlign: 'right', fontWeight: 700 }}
                        value={amountReceived}
                        onChange={(e) => setAmountReceived(e.target.value)}
                      />
                    </td>
                  </tr>
                  <tr className={totals.balanceDue > 0 ? 'mmo-due-row' : 'mmo-paid-row'}>
                    <td>BALANCE DUE</td>
                    <td style={{ textAlign: 'right' }}>₹{fmt(totals.balanceDue)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Amount in Words */}
            <div className="mmo-words">
              <strong>Amount in Words:</strong> {numberToIndianWords(totals.grandTotal)}
            </div>

            {/* 5 Common Terms & Conditions */}
            <div className="mmo-terms">
              <strong>Terms &amp; Conditions:</strong>
              <ol style={{ margin: '4px 0 0 16px', padding: 0 }}>
                <li>Please check all service details, names, and documents before leaving the counter.</li>
                <li>Government / portal processing time is subject to respective department approvals.</li>
                <li>Fees paid towards government portals or submitted applications are non-refundable.</li>
                <li>Any remaining balance due must be cleared at the time of document delivery.</li>
                <li>This is a computer-generated <strong>Non-GST Bill / Payment Receipt</strong> issued for service acknowledgement.</li>
              </ol>
            </div>

            {/* Signatures */}
            <div className="mmo-signs">
              <div className="mmo-sign-box">Customer Signature</div>
              <div className="mmo-sign-box">For MB Mitra One — Authorised Signatory</div>
            </div>
            <p style={{ textAlign: 'center', fontSize: '11px', color: '#475569', marginTop: '12px', marginBottom: 0 }}>
              Thank you for choosing <strong>MB Mitra One</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
