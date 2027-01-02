import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';
import { apiFetch } from '../../utils/apiClient';

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const SHOP_EXPENSE_CATEGORIES = [
  'Rent',
  'Electricity',
  'Staff Salary',
  'Paper / Toner',
  'Internet',
  'Tea / Snacks',
  'Maintenance',
  'Courier / Misc'
];

export default function BillingQuickEntryModal({
  isOpen,
  initialDirection = 'in',
  onClose,
  onSaved,
  retailerId,
  categories = [],
  rateChart = [],
  accounts = [],
  customFields = [],
  operators = [],
  defaultCustomerLabel = 'As a Customer'
}) {
  const [direction, setDirection] = useState(initialDirection === 'out' ? 'out' : 'in'); // 'in' | 'out'
  const [hasChosenType, setHasChosenType] = useState(false);
  const [entryDate, setEntryDate] = useState(getTodayIso);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [workName, setWorkName] = useState('');
  const [operatedByUid, setOperatedByUid] = useState('');
  const [operatedByName, setOperatedByName] = useState('Retailer (Owner)');
  const [amountCharged, setAmountCharged] = useState('');
  const [manualCostFee, setManualCostFee] = useState('');
  const [paymentChoice, setPaymentChoice] = useState('cash_drawer'); // 'cash_drawer' | accountId
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstRate, setGstRate] = useState('18');
  const [discount, setDiscount] = useState('');
  const [amountReceived, setAmountReceived] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [remarks, setRemarks] = useState('');
  const [customFieldValues, setCustomFieldValues] = useState({});

  // Customer selection state
  const [customerMode, setCustomerMode] = useState('default'); // 'default' | 'existing' | 'new'
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState([]);
  const [searchingCust, setSearchingCust] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [newCustName, setNewCustName] = useState('');
  const [newCustMobile, setNewCustMobile] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [walkInMobile, setWalkInMobile] = useState('');
  const [addingCust, setAddingCust] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [isCreatingCat, setIsCreatingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [savingNewCat, setSavingNewCat] = useState(false);
  const [localCategories, setLocalCategories] = useState([]);
  const [localAccounts, setLocalAccounts] = useState([]);
  const [localOperators, setLocalOperators] = useState([]);
  const amountInputRef = useRef(null);

  const headers = useMemo(() => ({
    'Content-Type': 'application/json',
    'x-retailer-id': retailerId,
    'x-user-id': retailerId
  }), [retailerId]);

  const allOperators = useMemo(() => {
    const merged = [...operators];
    const seen = new Set(merged.map((o) => String(o.uid)));
    localOperators.forEach((o) => {
      if (o && o.uid && !seen.has(String(o.uid))) merged.push(o);
    });
    return merged;
  }, [operators, localOperators]);

  const allAccounts = useMemo(() => {
    const merged = [...accounts];
    const seen = new Set(merged.map((a) => String(a.accountId)));
    localAccounts.forEach((a) => {
      if (a && a.accountId && !seen.has(String(a.accountId))) merged.push(a);
    });
    return merged;
  }, [accounts, localAccounts]);

  const activeCategories = useMemo(() => {
    const merged = [...categories.filter(c => c.isActive !== false)];
    const seen = new Set(merged.map(c => String(c._id)));
    localCategories.forEach((c) => {
      if (c && c._id && !seen.has(String(c._id))) merged.push(c);
    });
    return merged;
  }, [categories, localCategories]);
  const activeCustomFields = useMemo(() => customFields.filter(f => f.isActive !== false), [customFields]);

  // Reset form to Today's date & ask Cash In vs Cash Out first on open
  useEffect(() => {
    if (isOpen) {
      const preselected = initialDirection === 'in' || initialDirection === 'out';
      const startDir = initialDirection === 'out' ? 'out' : 'in';
      setHasChosenType(preselected);
      setEntryDate(getTodayIso());
      setDirection(startDir);
      setAmountCharged('');
      setManualCostFee('');
      setPaymentChoice('cash_drawer');
      setGstEnabled(false);
      setGstRate('18');
      setDiscount('');
      setAmountReceived('');
      setReferenceNumber('');
      setRemarks('');
      setCustomerMode('default');
      setSelectedCustomer(null);
      setCustomerSearch('');
      setCustomerResults([]);
      setNewCustName('');
      setNewCustMobile('');
      setWalkInName('');
      setWalkInMobile('');
      setCustomFieldValues({});
      setCustomCategoryName('');
      setIsCreatingCat(false);
      setNewCatName('');
      setWorkName('');
      setOperatedByUid(retailerId || '');
      setOperatedByName('Retailer (Owner)');
      if (startDir === 'in' && activeCategories.length > 0) {
        const first = activeCategories[0];
        setSelectedCategoryId(first._id);
        setWorkName(first.name || '');
        if (Number(first.defaultCharge) > 0) {
          setAmountCharged(String(first.defaultCharge));
        }
      } else if (startDir === 'out') {
        setSelectedCategoryId('');
        setCustomCategoryName(SHOP_EXPENSE_CATEGORIES[0]);
        setWorkName('');
      } else {
        setSelectedCategoryId('');
      }
      setTimeout(() => {
        if (amountInputRef.current) amountInputRef.current.focus();
      }, 80);
    }
  }, [isOpen, initialDirection, activeCategories, retailerId]);

  // Selected category object
  const selectedCategory = useMemo(() => {
    return activeCategories.find(c => String(c._id) === String(selectedCategoryId)) || null;
  }, [activeCategories, selectedCategoryId]);

  // Rate chart lookup for live profit preview
  const rateChartMap = useMemo(() => {
    const map = new Map();
    rateChart.forEach(item => map.set(String(item.key).toLowerCase(), item));
    return map;
  }, [rateChart]);

  const profitPreview = useMemo(() => {
    if (direction === 'out') {
      return { charged: Number(amountCharged) || 0, costFee: 0, source: 'not_applicable', profit: 0, missing: false };
    }
    const charged = Number(amountCharged) || 0;
    const lookupKey = selectedCategory?.rateChartKey ? String(selectedCategory.rateChartKey).toLowerCase() : '';
    let costFee = 0;
    let source = 'none';
    let missing = false;

    if (manualCostFee !== '') {
      costFee = Math.max(0, Number(manualCostFee) || 0);
      source = 'manual';
    } else if (lookupKey) {
      const match = rateChartMap.get(lookupKey);
      if (match) {
        costFee = Number(match.fee) || 0;
        source = 'rate_chart';
      } else if (selectedCategory && Number(selectedCategory.costFee) > 0) {
        costFee = Number(selectedCategory.costFee);
        source = 'category';
      } else {
        missing = true;
        source = 'missing';
      }
    } else if (selectedCategory && Number(selectedCategory.costFee) > 0) {
      costFee = Number(selectedCategory.costFee);
      source = 'category';
    }

    const profit = Math.round((charged - costFee) * 100) / 100;
    return { charged, costFee, source, profit, missing, label: lookupKey && rateChartMap.get(lookupKey)?.label };
  }, [direction, amountCharged, manualCostFee, selectedCategory, rateChartMap]);

  const gstCalc = useMemo(() => {
    const base = Number(amountCharged) || 0;
    if (direction !== 'in') return { gstAmount: 0, discount: 0, total: base, received: base, balanceDue: 0, status: 'Paid' };
    const disc = Math.max(0, Number(discount) || 0);
    const rate = gstEnabled ? Math.min(100, Math.max(0, Number(gstRate) || 0)) : 0;
    const gstAmount = gstEnabled ? Math.round(((base * rate) / 100) * 100) / 100 : 0;
    const total = Math.max(0, Math.round((base - disc + gstAmount) * 100) / 100);
    const hasExplicitRec = amountReceived !== '';
    const received = hasExplicitRec ? Math.max(0, Math.min(total, Number(amountReceived) || 0)) : total;
    const balanceDue = Math.max(0, Math.round((total - received) * 100) / 100);
    const status = balanceDue <= 0 ? 'Paid' : (received > 0 ? 'Partial' : 'Due');
    return { gstAmount, discount: disc, total, received, balanceDue, status };
  }, [amountCharged, discount, amountReceived, gstEnabled, gstRate, direction]);

  // Customer search debounce
  useEffect(() => {
    if (!isOpen || customerMode !== 'existing') return;
    const timer = setTimeout(async () => {
      try {
        setSearchingCust(true);
        const res = await apiFetch(`/api/crm/billing/customers/search?q=${encodeURIComponent(customerSearch.trim())}`, {
          headers: { 'x-retailer-id': retailerId, 'x-user-id': retailerId }
        });
        const data = await res.json();
        if (data.success) setCustomerResults(data.customers || []);
      } catch (err) {
        console.error('Customer search error:', err);
      } finally {
        setSearchingCust(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [customerSearch, customerMode, isOpen, retailerId]);

  const handleQuickCreateCategory = async () => {
    const cleanName = newCatName.trim();
    if (!cleanName) {
      Swal.fire({ icon: 'warning', title: 'Category name required', text: 'Enter a name for the new category.' });
      return;
    }
    try {
      setSavingNewCat(true);
      const res = await apiFetch('/api/crm/billing/categories', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: cleanName,
          icon: '💼',
          defaultCharge: direction === 'in' ? (Number(amountCharged) || 0) : 0,
          costFee: 0
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.category) {
        Swal.fire({ icon: 'error', title: 'Could not create category', text: data.message || 'Try again.' });
        return;
      }
      setLocalCategories((prev) => [...prev, data.category]);
      setSelectedCategoryId(data.category._id);
      setWorkName(data.category.name);
      setCustomCategoryName('');
      setNewCatName('');
      setIsCreatingCat(false);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Added "${data.category.name}"`, showConfirmButton: false, timer: 1200 });
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    } finally {
      setSavingNewCat(false);
    }
  };

  const handleCategorySelect = (cat) => {
    setSelectedCategoryId(cat._id);
    setCustomCategoryName('');
    setWorkName(cat.name || '');
    setManualCostFee('');
    if (direction === 'in' && Number(cat.defaultCharge) > 0) {
      setAmountCharged(String(cat.defaultCharge));
    }
    if (cat.isGstApplicable) {
      setGstEnabled(true);
      setGstRate(String(cat.defaultGstRate || 18));
    }
  };

  const handleQuickAddCustomer = async () => {
    if (!newCustName.trim()) {
      Swal.fire({ icon: 'warning', title: 'Name required', text: 'Enter customer name to add quickly.' });
      return;
    }
    try {
      setAddingCust(true);
      const res = await apiFetch('/api/crm/billing/customers/quick', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          customerName: newCustName.trim(),
          mobileNumber: newCustMobile.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        Swal.fire({ icon: 'error', title: 'Could not add customer', text: data.message || 'Check details.' });
        return;
      }
      setSelectedCustomer(data.customer);
      setCustomerMode('existing');
      setNewCustName('');
      setNewCustMobile('');
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: data.alreadyExisted ? `Selected existing: ${data.customer.customerName}` : `Added ${data.customer.customerName}`,
        showConfirmButton: false,
        timer: 1400
      });
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    } finally {
      setAddingCust(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const amt = Number(amountCharged);
    if (!Number.isFinite(amt) || amt <= 0) {
      Swal.fire({ icon: 'warning', title: 'Enter valid amount', text: 'Amount must be greater than ₹0.' });
      return;
    }

    // Validate required custom fields
    for (const f of activeCustomFields) {
      if (f.required && !String(customFieldValues[f.fieldKey] || '').trim()) {
        Swal.fire({ icon: 'warning', title: 'Required field missing', text: `Please fill "${f.label}".` });
        return;
      }
    }

    // Resolve customer (if user typed in "Quick Add Customer" and clicked Save directly, auto-create them!)
    let customerPayload = {
      customerType: 'default',
      customerUid: '',
      customerName: walkInName.trim() || defaultCustomerLabel || 'As a Customer',
      customerMobile: walkInMobile.replace(/\D/g, '').slice(-10)
    };
    if (customerMode === 'existing' && selectedCustomer) {
      customerPayload = {
        customerType: 'existing',
        customerUid: selectedCustomer.customerUid || '',
        customerName: selectedCustomer.customerName || 'As a Customer',
        customerMobile: selectedCustomer.mobileNumber || ''
      };
    } else if (customerMode === 'new') {
      if (!newCustName.trim()) {
        Swal.fire({ icon: 'warning', title: 'Customer Name Required', text: 'Enter the new customer name, or switch to "As a Customer".' });
        return;
      }
      try {
        const custRes = await apiFetch('/api/crm/billing/customers/quick', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            customerName: newCustName.trim(),
            mobileNumber: newCustMobile.trim()
          })
        });
        const custData = await custRes.json();
        if (!custRes.ok || !custData.success) {
          Swal.fire({ icon: 'error', title: 'Could not add customer', text: custData.message || 'Check customer details.' });
          return;
        }
        customerPayload = {
          customerType: 'new',
          customerUid: custData.customer.customerUid || '',
          customerName: custData.customer.customerName || newCustName.trim(),
          customerMobile: custData.customer.mobileNumber || newCustMobile.trim()
        };
      } catch (err) {
        Swal.fire({ icon: 'error', title: 'Customer Error', text: err.message });
        return;
      }
    }

    // Resolve account (cash drawer vs bank vs wallet)
    let accountPayload = { paymentMode: 'Cash', accountKind: 'cash', accountId: 'cash_drawer', accountName: 'Cash Drawer' };
    if (paymentChoice !== 'cash_drawer') {
      const acc = allAccounts.find(a => String(a.accountId) === String(paymentChoice));
      if (acc) {
        accountPayload = {
          paymentMode: acc.accountKind === 'wallet' ? 'Wallet' : 'Bank',
          accountKind: acc.accountKind,
          accountId: acc.accountId,
          accountName: acc.name
        };
      }
    }

    const payload = {
      retailerId,
      entryDate,
      direction,
      entryKind: direction === 'out' ? 'cash_out' : 'service',
      categoryId: selectedCategory ? selectedCategory._id : '',
      categoryName: customCategoryName.trim() || (selectedCategory ? selectedCategory.name : (direction === 'out' ? 'Cash Out' : 'General')),
      workName: workName.trim() || customCategoryName.trim() || (selectedCategory ? selectedCategory.name : (direction === 'out' ? 'Cash Out' : 'General')),
      operatedByUid: operatedByUid || retailerId,
      operatedByName: operatedByName || 'Retailer (Owner)',
      rateChartKey: selectedCategory ? (selectedCategory.rateChartKey || '') : '',
      ...customerPayload,
      ...accountPayload,
      amountCharged: amt,
      manualCostFee: manualCostFee !== '' ? Number(manualCostFee) : undefined,
      gstEnabled: direction === 'in' && gstEnabled,
      gstRate: direction === 'in' && gstEnabled ? Number(gstRate) || 0 : 0,
      discount: direction === 'in' ? (Math.max(0, Number(discount) || 0)) : 0,
      amountReceived: direction === 'in' && amountReceived !== '' ? Math.max(0, Number(amountReceived) || 0) : undefined,
      customFields: customFieldValues,
      referenceNumber: referenceNumber.trim(),
      remarks: remarks.trim()
    };

    // Confirm Cash In vs Cash Out before saving (prevents accidental wrong entry type)
    const isCashIn = direction === 'in';
    const confirm = await Swal.fire({
      title: isCashIn ? 'Confirm Cash In Entry?' : 'Confirm Cash Out Entry?',
      html: `
        <div style="text-align:left; font-size:13.5px; line-height:1.65; color:#0f172a; padding:6px 4px;">
          <div><strong>Type:</strong> <span style="color:${isCashIn ? '#059669' : '#dc2626'}; font-weight:800;">${isCashIn ? '＋ CASH IN (Income)' : '− CASH OUT (Expense)'}</span></div>
          <div><strong>Work / Category:</strong> ${payload.workName}</div>
          <div><strong>Amount:</strong> <strong>₹${gstCalc.total.toLocaleString('en-IN')}</strong>${payload.gstEnabled ? ` (incl. GST ${payload.gstRate}%)` : ''}</div>
          <div><strong>Account:</strong> ${payload.accountName}</div>
          <div><strong>Customer:</strong> ${payload.customerName}</div>
        </div>
      `,
      icon: isCashIn ? 'question' : 'warning',
      showCancelButton: true,
      confirmButtonColor: isCashIn ? '#059669' : '#dc2626',
      confirmButtonText: isCashIn ? 'Yes, Save Cash In' : 'Yes, Save Cash Out',
      cancelButtonText: 'Go Back & Edit'
    });
    if (!confirm.isConfirmed) return;

    try {
      setSubmitting(true);
      const res = await apiFetch('/api/crm/billing/entries', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        Swal.fire({ icon: 'error', title: 'Could not save entry', text: data.message || 'Server error.' });
        return;
      }

      if (Array.isArray(data.warnings) && data.warnings.length > 0) {
        Swal.fire({
          icon: 'info',
          title: 'Saved with warnings',
          html: data.warnings.map(w => `<div style="margin-bottom:4px;">• ${w}</div>`).join(''),
          confirmButtonColor: '#ea580c'
        });
      } else {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: direction === 'in'
            ? `Saved! Profit: ₹${Number(data.entry.profit || 0).toLocaleString('en-IN')}`
            : `Cash-out ₹${amt.toLocaleString('en-IN')} saved!`,
          showConfirmButton: false,
          timer: 1600
        });
      }

      if (onSaved) await onSaved(data.entry);
      onClose();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const modalMarkup = (
    <div
      className="crm-modal-overlay qentry-overlay"
      style={{ position: 'fixed', inset: 0, zIndex: 99999, padding: '20px 16px', alignItems: 'center', justifyContent: 'center', display: 'flex' }}
      onClick={onClose}
    >
      <div className="crm-modal-dialog qentry-modal" onClick={(e) => e.stopPropagation()}>
        <div
          className="crm-dialog-header"
          style={
            !hasChosenType
              ? { borderBottom: '1px solid #e2e8f0', background: '#ffffff' }
              : {
                  borderBottom: `3px solid ${direction === 'in' ? '#059669' : '#dc2626'}`,
                  background: direction === 'in' ? '#ecfdf5' : '#fef2f2'
                }
          }
        >
          <div className="crm-dialog-title-wrap">
            <span
              className="crm-dialog-icon"
              style={
                !hasChosenType
                  ? {}
                  : {
                      background: direction === 'in' ? '#059669' : '#dc2626',
                      color: '#ffffff'
                    }
              }
            >
              {!hasChosenType ? '⚡' : direction === 'in' ? '＋' : '−'}
            </span>
            <div>
              <h3 style={{ color: !hasChosenType ? '#0f172a' : (direction === 'in' ? '#065f46' : '#991b1b') }}>
                {!hasChosenType
                  ? 'Fast Entry — Choose Entry Type'
                  : direction === 'in'
                    ? 'Cash In — Money Received'
                    : 'Cash Out — Money Paid / Expense'}
              </h3>
              <p style={{ color: !hasChosenType ? '#64748b' : (direction === 'in' ? '#047857' : '#b91c1c') }}>
                {!hasChosenType
                  ? 'Select Cash In or Cash Out first before filling details'
                  : direction === 'in'
                    ? 'Money is BEING ADDED to your balance'
                    : 'Money is BEING DEDUCTED from your balance'}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {hasChosenType && (
              <button
                type="button"
                className="crm-btn-secondary"
                style={{ padding: '4px 10px', fontSize: '12px' }}
                onClick={() => setHasChosenType(false)}
              >
                ← Change
              </button>
            )}
            <button type="button" className="crm-dialog-close" onClick={onClose}>✕</button>
          </div>
        </div>

        {!hasChosenType ? (
          <div className="crm-dialog-body" style={{ padding: '26px 22px', textAlign: 'center' }}>
            <h4 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
              What are you recording?
            </h4>
            <p style={{ margin: '0 0 20px', fontSize: '13px', color: '#64748b' }}>
              Pick one option to continue to the form
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <button
                type="button"
                onClick={() => {
                  setDirection('in');
                  setHasChosenType(true);
                  if (activeCategories.length > 0 && !selectedCategoryId) {
                    const first = activeCategories[0];
                    setSelectedCategoryId(first._id);
                    setWorkName(first.name || '');
                    if (Number(first.defaultCharge) > 0) setAmountCharged(String(first.defaultCharge));
                  }
                }}
                style={{
                  padding: '24px 16px',
                  borderRadius: '14px',
                  border: '2px solid #10b981',
                  background: '#ecfdf5',
                  color: '#065f46',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <span style={{ fontSize: '30px', fontWeight: 900 }}>＋</span>
                <strong style={{ fontSize: '16px' }}>Cash In</strong>
                <span style={{ fontSize: '12px', color: '#047857' }}>Money received / service bill</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDirection('out');
                  setHasChosenType(true);
                  setSelectedCategoryId('');
                  setCustomCategoryName(SHOP_EXPENSE_CATEGORIES[0]);
                  setAmountCharged('');
                  setWorkName('');
                }}
                style={{
                  padding: '24px 16px',
                  borderRadius: '14px',
                  border: '2px solid #ef4444',
                  background: '#fef2f2',
                  color: '#991b1b',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <span style={{ fontSize: '30px', fontWeight: 900 }}>−</span>
                <strong style={{ fontSize: '16px' }}>Cash Out</strong>
                <span style={{ fontSize: '12px', color: '#b91c1c' }}>Money paid / shop expense</span>
              </button>
            </div>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className={`qentry-form ${direction === 'in' ? 'qentry-is-in' : 'qentry-is-out'}`}>
          <div className="crm-dialog-body qentry-body">
            {/* Compact Date Strip (mode already chosen on Step 0; use ← Change in header to switch) */}
            <div className="qentry-meta-strip">
              <span className={`qentry-mode-tag ${direction === 'in' ? 'tag-in' : 'tag-out'}`}>
                {direction === 'in' ? '● Income / Service Entry' : '● Expense / Paid Out Entry'}
              </span>
              <div className="qentry-date-wrap">
                <label>Date</label>
                <input
                  type="date"
                  className="crm-date-input"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Step 1: Customer (First — Walk-in / Search / Quick Add) */}
            <div className="qentry-card qentry-step-card">
              <div className="qentry-step-head">
                <span className="qentry-step-num">1</span>
                <span>Customer</span>
              </div>
              <div className="qentry-cust-segmented">
                <button
                  type="button"
                  className={`qentry-seg-btn ${customerMode === 'default' ? 'active' : ''}`}
                  onClick={() => { setCustomerMode('default'); setSelectedCustomer(null); }}
                >
                  👤 Walk-in ({defaultCustomerLabel || 'As a Customer'})
                </button>
                <button
                  type="button"
                  className={`qentry-seg-btn ${customerMode === 'existing' ? 'active' : ''}`}
                  onClick={() => setCustomerMode('existing')}
                >
                  🔍 Search Existing
                </button>
                <button
                  type="button"
                  className={`qentry-seg-btn ${customerMode === 'new' ? 'active' : ''}`}
                  onClick={() => setCustomerMode('new')}
                >
                  ➕ New Customer
                </button>
              </div>

              {customerMode === 'default' && (
                <div className="qentry-two-col" style={{ marginTop: '10px' }}>
                  <div>
                    <label className="qentry-sub-label">Customer Name (optional)</label>
                    <input
                      type="text"
                      className="qentry-input"
                      placeholder="Leave blank for Walk-in"
                      value={walkInName}
                      onChange={(e) => setWalkInName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="qentry-sub-label">Mobile Number (optional)</label>
                    <input
                      type="tel"
                      className="qentry-input"
                      placeholder="10-digit mobile"
                      maxLength={10}
                      value={walkInMobile}
                      onChange={(e) => setWalkInMobile(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {customerMode === 'existing' && (
                <div className="qentry-cust-search" style={{ marginTop: '10px' }}>
                  {selectedCustomer ? (
                    <div className="qentry-selected-cust">
                      <div>
                        <strong>{selectedCustomer.customerName}</strong>
                        <span style={{ marginLeft: '8px', color: '#64748b', fontSize: '12px' }}>
                          {selectedCustomer.mobileNumber} • {selectedCustomer.customerUid}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="search-clear-btn"
                        onClick={() => setSelectedCustomer(null)}
                      >
                        Change
                      </button>
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        className="qentry-input"
                        placeholder="Search by Name, Mobile Number, or User ID..."
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                      />
                      <div className="qentry-cust-dropdown">
                        {searchingCust ? (
                          <div className="qentry-cust-empty">Searching...</div>
                        ) : customerResults.length === 0 ? (
                          <div className="qentry-cust-empty">No matching customers. Switch to &quot;New Customer&quot;.</div>
                        ) : (
                          customerResults.map((c) => (
                            <button
                              key={c.customerUid || c._id}
                              type="button"
                              className="qentry-cust-option"
                              onClick={() => setSelectedCustomer(c)}
                            >
                              <strong>{c.customerName}</strong>
                              <span>{c.mobileNumber} • <code>{c.customerUid}</code></span>
                            </button>
                          ))
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {customerMode === 'new' && (
                <div className="qentry-quick-add-row" style={{ marginTop: '10px' }}>
                  <input
                    type="text"
                    className="qentry-input"
                    placeholder="Customer Full Name *"
                    value={newCustName}
                    onChange={(e) => setNewCustName(e.target.value)}
                  />
                  <input
                    type="tel"
                    className="qentry-input"
                    placeholder="10-digit Mobile (optional)"
                    value={newCustMobile}
                    onChange={(e) => setNewCustMobile(e.target.value)}
                    maxLength={10}
                  />
                  <button
                    type="button"
                    className="crm-btn-primary"
                    onClick={handleQuickAddCustomer}
                    disabled={addingCust}
                  >
                    {addingCust ? 'Adding...' : 'Add & Select'}
                  </button>
                </div>
              )}
            </div>

            {/* Step 2: Work / Category Dropdown (Dedicated Expense Categories for Cash Out) */}
            <div className="qentry-card qentry-step-card">
              <div className="qentry-step-head">
                <span className="qentry-step-num">2</span>
                <span>{direction === 'out' ? 'Expense Category' : 'Work / Category'}</span>
              </div>
              {direction === 'out' ? (
                <>
                  <select
                    className="qentry-input"
                    value={isCreatingCat ? '__CREATE_NEW__' : (SHOP_EXPENSE_CATEGORIES.includes(customCategoryName) ? customCategoryName : '__CUSTOM__')}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__CREATE_NEW__') {
                        setIsCreatingCat(true);
                        return;
                      }
                      setIsCreatingCat(false);
                      setCustomCategoryName(val);
                      setSelectedCategoryId('');
                    }}
                  >
                    {SHOP_EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        🧾 {cat}
                      </option>
                    ))}
                    {!SHOP_EXPENSE_CATEGORIES.includes(customCategoryName) && customCategoryName && !isCreatingCat && (
                      <option value="__CUSTOM__">🧾 {customCategoryName}</option>
                    )}
                    <option value="__CREATE_NEW__">＋ Create Custom Expense Category...</option>
                  </select>
                  {isCreatingCat && (
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      <input
                        type="text"
                        className="qentry-input"
                        placeholder="e.g. Water Bill, Travel, Advertising..."
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="crm-btn-primary"
                        style={{ whiteSpace: 'nowrap', padding: '0 14px' }}
                        onClick={() => {
                          if (!newCatName.trim()) return;
                          setCustomCategoryName(newCatName.trim());
                          setNewCatName('');
                          setIsCreatingCat(false);
                        }}
                      >
                        Use
                      </button>
                      <button
                        type="button"
                        className="crm-btn-secondary"
                        style={{ whiteSpace: 'nowrap' }}
                        onClick={() => {
                          setIsCreatingCat(false);
                          setNewCatName('');
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <select
                    className="qentry-input"
                    value={isCreatingCat ? '__CREATE_NEW__' : (selectedCategoryId || '')}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__CREATE_NEW__') {
                        setIsCreatingCat(true);
                        setSelectedCategoryId('');
                        return;
                      }
                      setIsCreatingCat(false);
                      const cat = activeCategories.find((c) => String(c._id) === String(val));
                      if (cat) handleCategorySelect(cat);
                    }}
                  >
                    {activeCategories.map((cat) => (
                      <option key={cat._id} value={cat._id}>
                        {cat.icon || '💼'} {cat.name}
                        {Number(cat.defaultCharge) > 0 ? ` (₹${cat.defaultCharge})` : ''}
                      </option>
                    ))}
                    <option value="__CREATE_NEW__">＋ Create New Category...</option>
                  </select>

                  {isCreatingCat && (
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      <input
                        type="text"
                        className="qentry-input"
                        placeholder="Enter new category name..."
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="crm-btn-primary"
                        style={{ whiteSpace: 'nowrap', padding: '0 14px' }}
                        disabled={savingNewCat}
                        onClick={handleQuickCreateCategory}
                      >
                        {savingNewCat ? 'Adding...' : 'Add'}
                      </button>
                      <button
                        type="button"
                        className="crm-btn-secondary"
                        style={{ whiteSpace: 'nowrap' }}
                        onClick={() => {
                          setIsCreatingCat(false);
                          setNewCatName('');
                          if (activeCategories.length > 0) setSelectedCategoryId(activeCategories[0]._id);
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </>
              )}

              <div className="qentry-two-col qentry-mt-sm">
                <div>
                  <label className="qentry-sub-label">Work Name</label>
                  <input
                    type="text"
                    className="qentry-input"
                    placeholder="e.g. New PAN Card, Passport Renewal, Xerox..."
                    value={workName}
                    onChange={(e) => setWorkName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="qentry-sub-label">Operated By</label>
                  <select
                    className="qentry-input"
                    value={operatedByUid || retailerId}
                    onChange={async (e) => {
                      const val = e.target.value;
                      if (val === '__CREATE_OPERATOR__') {
                        const { value: formVals } = await Swal.fire({
                          title: 'Add New Staff / Operator',
                          html: `
                            <div style="text-align:left; font-size:13px;">
                              <label style="display:block; margin-bottom:4px; font-weight:700;">Full Name *</label>
                              <input id="q-b-emp-name" type="text" class="swal2-input" style="margin:0 0 10px 0; width:100%;" placeholder="Staff full name" />
                              <label style="display:block; margin-bottom:4px; font-weight:700;">Mobile Number (optional)</label>
                              <input id="q-b-emp-mob" type="tel" maxlength="10" class="swal2-input" style="margin:0 0 10px 0; width:100%;" placeholder="10-digit mobile" />
                              <label style="display:block; margin-bottom:4px; font-weight:700;">Designation (optional)</label>
                              <input id="q-b-emp-role" type="text" class="swal2-input" style="margin:0; width:100%;" placeholder="e.g. Operator" />
                            </div>
                          `,
                          showCancelButton: true,
                          confirmButtonColor: '#059669',
                          confirmButtonText: 'Add Staff',
                          preConfirm: () => {
                            const name = document.getElementById('q-b-emp-name').value.trim();
                            if (!name) {
                              Swal.showValidationMessage('Enter staff name');
                              return false;
                            }
                            return {
                              fullName: name,
                              mobileNumber: document.getElementById('q-b-emp-mob').value.trim(),
                              designation: document.getElementById('q-b-emp-role').value.trim() || 'Operator'
                            };
                          }
                        });
                        if (formVals) {
                          try {
                            const empRes = await apiFetch('/api/crm/employees', {
                              method: 'POST',
                              headers,
                              body: JSON.stringify({
                                retailerId,
                                fullName: formVals.fullName,
                                mobileNumber: formVals.mobileNumber || '9999999999',
                                designation: formVals.designation,
                                status: 'Active'
                              })
                            });
                            const empData = await empRes.json();
                            if (empRes.ok && empData.success && empData.employee) {
                              const newOp = {
                                uid: empData.employee.employeeUid,
                                name: empData.employee.fullName,
                                role: 'employee'
                              };
                              setLocalOperators((prev) => [...prev, newOp]);
                              setOperatedByUid(newOp.uid);
                              setOperatedByName(newOp.name);
                              Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Added "${newOp.name}"`, showConfirmButton: false, timer: 1200 });
                            } else {
                              Swal.fire({ icon: 'error', title: 'Could not add staff', text: empData.message || 'Check details.' });
                            }
                          } catch (err) {
                            Swal.fire({ icon: 'error', title: 'Error', text: err.message });
                          }
                        }
                        return;
                      }
                      const match = allOperators.find(o => o.uid === val);
                      setOperatedByUid(val);
                      setOperatedByName(match ? match.name : (val === retailerId ? 'Retailer (Owner)' : val));
                    }}
                  >
                    {allOperators.length > 0 ? (
                      allOperators.map(op => (
                        <option key={op.uid} value={op.uid}>
                          {op.role === 'retailer' ? `👑 ${op.name}` : `👤 ${op.name}`}
                        </option>
                      ))
                    ) : (
                      <option value={retailerId}>👑 Retailer (Owner)</option>
                    )}
                    <option value="__CREATE_OPERATOR__">＋ Add New Staff / Operator...</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Step 3: Amount & Payment Account */}
            <div className="qentry-card qentry-step-card">
              <div className="qentry-step-head">
                <span className="qentry-step-num">3</span>
                <span>{direction === 'in' ? 'Amount & Payment Account' : 'Amount Paid & Account'}</span>
              </div>
              <div className="qentry-two-col">
                <div>
                  <label className="qentry-sub-label">
                    {direction === 'in' ? 'Amount Charged (₹)' : 'Cash-Out Amount (₹)'} *
                  </label>
                  <input
                    ref={amountInputRef}
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="qentry-input qentry-amount-input"
                    placeholder="e.g. 200"
                    value={amountCharged}
                    onChange={(e) => setAmountCharged(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="qentry-sub-label">
                    {direction === 'in' ? 'Received Into (Cash / Bank / Wallet)' : 'Paid From'} *
                  </label>
                  <select
                    className="qentry-input"
                    value={paymentChoice}
                    onChange={async (e) => {
                      const val = e.target.value;
                      if (val === '__CREATE_WALLET__') {
                        const { value: formVals } = await Swal.fire({
                          title: 'Add New Wallet',
                          html: `
                            <div style="text-align:left; font-size:13px;">
                              <label style="display:block; margin-bottom:4px; font-weight:700;">Wallet Name *</label>
                              <input id="q-wlt-name" type="text" class="swal2-input" style="margin:0 0 10px 0; width:100%;" placeholder="BHIM / PhonePe / Paytm" />
                              <label style="display:block; margin-bottom:4px; font-weight:700;">UPI ID / Handle (optional)</label>
                              <input id="q-wlt-upi" type="text" class="swal2-input" style="margin:0 0 10px 0; width:100%;" placeholder="name@upi" />
                              <label style="display:block; margin-bottom:4px; font-weight:700;">Opening Balance (₹)</label>
                              <input id="q-wlt-open" type="number" min="0" step="0.01" class="swal2-input" style="margin:0; width:100%;" value="0" />
                            </div>
                          `,
                          showCancelButton: true,
                          confirmButtonColor: '#059669',
                          confirmButtonText: 'Add Wallet',
                          preConfirm: () => {
                            const wName = document.getElementById('q-wlt-name').value.trim();
                            if (!wName) {
                              Swal.showValidationMessage('Enter a wallet name');
                              return false;
                            }
                            return {
                              walletName: wName,
                              provider: wName.split(' ')[0] || 'UPI',
                              upiIdOrHandle: document.getElementById('q-wlt-upi').value.trim(),
                              openingBalance: Number(document.getElementById('q-wlt-open').value) || 0
                            };
                          }
                        });
                        if (formVals) {
                          try {
                            const wRes = await apiFetch('/api/crm/billing/wallets', {
                              method: 'POST',
                              headers,
                              body: JSON.stringify(formVals)
                            });
                            const wData = await wRes.json();
                            if (wData.success && wData.wallet) {
                              const newAcc = {
                                accountId: String(wData.wallet._id),
                                accountKind: 'wallet',
                                name: wData.wallet.walletName,
                                subLabel: wData.wallet.upiIdOrHandle || 'UPI Wallet'
                              };
                              setLocalAccounts((prev) => [...prev, newAcc]);
                              setPaymentChoice(newAcc.accountId);
                              Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Added "${newAcc.name}"`, showConfirmButton: false, timer: 1200 });
                            }
                          } catch (err) {
                            Swal.fire({ icon: 'error', title: 'Error', text: err.message });
                          }
                        }
                        return;
                      }
                      setPaymentChoice(val);
                    }}
                  >
                    <option value="cash_drawer">💵 Cash Drawer (Shop Cash)</option>
                    {allAccounts.filter(a => a.accountKind === 'bank').map((b) => (
                      <option key={b.accountId} value={b.accountId}>
                        🏦 {b.name} ({b.subLabel})
                      </option>
                    ))}
                    {allAccounts.filter(a => a.accountKind === 'wallet').map((w) => (
                      <option key={w.accountId} value={w.accountId}>
                        📱 {w.name} ({w.subLabel})
                      </option>
                    ))}
                    <option value="__CREATE_WALLET__">＋ Create New Wallet...</option>
                  </select>
                </div>
              </div>

              {/* Live Profit Preview */}
              {direction === 'in' && (
                <div className={`qentry-profit-bar ${profitPreview.profit < 0 ? 'is-loss' : ''}`}>
                  <div className="qentry-profit-info">
                    <span>
                      Charged: <strong>₹{profitPreview.charged.toLocaleString('en-IN')}</strong>
                    </span>
                    <span>−</span>
                    <span>
                      Fee: <strong>₹{profitPreview.costFee.toLocaleString('en-IN')}</strong>
                    </span>
                    <span>=</span>
                    <span className="qentry-profit-val">
                      Profit: <strong>₹{profitPreview.profit.toLocaleString('en-IN')}</strong>
                    </span>
                  </div>
                  <div className="qentry-override-fee">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="qentry-mini-input"
                      placeholder="Override fee ₹"
                      value={manualCostFee}
                      onChange={(e) => setManualCostFee(e.target.value)}
                      title="Optional manual cost fee override"
                    />
                  </div>
                </div>
              )}

              {/* Optional Discount & Partial Payment (Cash In) */}
              {direction === 'in' && (
                <div className="qentry-two-col" style={{ marginTop: '10px' }}>
                  <div>
                    <label className="qentry-sub-label">Discount (₹, optional)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="qentry-input"
                      placeholder="0"
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="qentry-sub-label">
                      Amount Received (₹, blank = Full ₹{gstCalc.total.toLocaleString('en-IN')})
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="qentry-input"
                      placeholder={`Full ₹${gstCalc.total}`}
                      value={amountReceived}
                      onChange={(e) => setAmountReceived(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {direction === 'in' && (discount !== '' || amountReceived !== '') && (
                <div
                  style={{
                    marginTop: '8px',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: gstCalc.balanceDue > 0 ? '#fef3c7' : '#ecfdf5',
                    color: gstCalc.balanceDue > 0 ? '#92400e' : '#065f46',
                    border: `1px solid ${gstCalc.balanceDue > 0 ? '#fcd34d' : '#a7f3d0'}`
                  }}
                >
                  <span>
                    Net Bill: <strong>₹{gstCalc.total.toLocaleString('en-IN')}</strong> • Received: <strong>₹{gstCalc.received.toLocaleString('en-IN')}</strong>
                  </span>
                  <span>
                    {gstCalc.balanceDue > 0 ? (
                      <strong>Balance Due: ₹{gstCalc.balanceDue.toLocaleString('en-IN')} ({gstCalc.status})</strong>
                    ) : (
                      <strong>✓ Fully Paid</strong>
                    )}
                  </span>
                </div>
              )}

              {/* Optional GST Toggle */}
              {direction === 'in' && (
                <div className="qentry-gst-row">
                  <label className="qentry-checkbox-label">
                    <input
                      type="checkbox"
                      checked={gstEnabled}
                      onChange={(e) => setGstEnabled(e.target.checked)}
                    />
                    <span>GST-Ready Invoice Entry</span>
                  </label>
                  {gstEnabled && (
                    <div className="qentry-gst-inline">
                      <select
                        className="qentry-mini-input"
                        value={gstRate}
                        onChange={(e) => setGstRate(e.target.value)}
                      >
                        <option value="5">5% GST</option>
                        <option value="12">12% GST</option>
                        <option value="18">18% GST</option>
                        <option value="28">28% GST</option>
                      </select>
                      <span className="qentry-gst-total">
                        GST: ₹{gstCalc.gstAmount.toLocaleString('en-IN')} • Total: <strong>₹{gstCalc.total.toLocaleString('en-IN')}</strong>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Dynamic Custom Fields */}
            {activeCustomFields.length > 0 && (
              <div className="qentry-card">
                <div className="qentry-card-label">Custom Fields</div>
                <div className="qentry-two-col">
                  {activeCustomFields.map((f) => (
                    <div key={f.fieldKey}>
                      <label className="qentry-sub-label">
                        {f.label} {f.required ? '*' : ''}
                      </label>
                      {f.type === 'select' ? (
                        <select
                          className="qentry-input"
                          value={customFieldValues[f.fieldKey] || ''}
                          onChange={(e) => setCustomFieldValues(prev => ({ ...prev, [f.fieldKey]: e.target.value }))}
                          required={f.required}
                        >
                          <option value="">Select {f.label}</option>
                          {(f.options || []).map((opt, idx) => (
                            <option key={idx} value={opt}>{opt}</option>
                          ))}
                        </select>
                      ) : f.type === 'textarea' ? (
                        <textarea
                          className="qentry-input"
                          rows={2}
                          placeholder={f.placeholder || ''}
                          value={customFieldValues[f.fieldKey] || ''}
                          onChange={(e) => setCustomFieldValues(prev => ({ ...prev, [f.fieldKey]: e.target.value }))}
                          required={f.required}
                        />
                      ) : (
                        <input
                          type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
                          className="qentry-input"
                          placeholder={f.placeholder || ''}
                          value={customFieldValues[f.fieldKey] || ''}
                          onChange={(e) => setCustomFieldValues(prev => ({ ...prev, [f.fieldKey]: e.target.value }))}
                          required={f.required}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Optional Reference / Remarks */}
            <div className="qentry-two-col">
              <div>
                <label className="qentry-sub-label">UTR / Reference No (optional)</label>
                <input
                  type="text"
                  className="qentry-input"
                  placeholder="UPI / Receipt / Token No"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                />
              </div>
              <div>
                <label className="qentry-sub-label">Notes / Remarks (optional)</label>
                <input
                  type="text"
                  className="qentry-input"
                  placeholder="Short note"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="crm-dialog-footer">
            <button type="button" className="crm-btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="crm-btn-primary qentry-submit-btn"
              style={{ background: direction === 'in' ? '#059669' : '#dc2626' }}
              disabled={submitting}
            >
              {submitting
                ? 'Saving...'
                : direction === 'in'
                  ? `＋ Save Cash In ₹${gstCalc.total.toLocaleString('en-IN')}`
                  : `− Save Cash Out ₹${(Number(amountCharged) || 0).toLocaleString('en-IN')}`}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalMarkup, document.body) : modalMarkup;
}
