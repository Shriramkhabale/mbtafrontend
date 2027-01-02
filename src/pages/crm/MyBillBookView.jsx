import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Swal from 'sweetalert2';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import { API_URL, apiFetch } from '../../utils/apiClient';
import { hasUserAccess, getStoredUserPermissions } from '../../utils/userPermissions';
import BillingQuickEntryModal from './BillingQuickEntryModal';
import BillInvoiceModal from './BillInvoiceModal';
import { BillingCashBookTab, BillingSettingsTab } from './BillingCashBookTab';
import './MyBillBookView.css';

const MONTHS_LIST = [
  { value: 'ALL', label: 'All Months' },
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' }
];

export default function MyBillBookView({ user, onBack, userPermissions, quickOpenTrigger = 0, isActiveTab = true }) {
  const effectivePermissions = useMemo(() => {
    return userPermissions || getStoredUserPermissions();
  }, [userPermissions]);

  const canViewLedger = useMemo(() => {
    return hasUserAccess(effectivePermissions, 'crm.billbook.view') || hasUserAccess(effectivePermissions, 'crm.billbook.access');
  }, [effectivePermissions]);

  // Navigation sub-tab
  const [activeTab, setActiveTab] = useState('cashbook'); // 'cashbook' | 'transactions' | 'profit_loss' | 'customers' | 'bills' | 'monthly' | 'settings'

  // Balance Privacy / Blur Toggle (protects sensitive balances from walk-in customers)
  const [blurBalances, setBlurBalances] = useState(() => {
    try {
      return localStorage.getItem('crm_billing_blur_balances') === 'true';
    } catch {
      return false;
    }
  });

  const toggleBlurBalances = () => {
    setBlurBalances((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('crm_billing_blur_balances', String(next));
      } catch (_) {}
      return next;
    });
  };

  const blurCls = blurBalances ? 'crm-blur-value' : '';

  // Enhanced Billing / Cash Book State
  const [showFastEntry, setShowFastEntry] = useState(false);
  const [fastEntryMode, setFastEntryMode] = useState('in'); // 'in' | 'out'

  // Directly open the Fast Entry modal when launched from CRM Quick Shortcut tab (preserves open draft)
  useEffect(() => {
    if (quickOpenTrigger > 0 && !showFastEntry) {
      setFastEntryMode('');
      setShowFastEntry(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickOpenTrigger]);
  const [cbFilterMode, setCbFilterMode] = useState('day'); // 'day' | 'month' | 'custom'
  const [cbDate, setCbDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [cbMonth, setCbMonth] = useState(() => new Date().getMonth() + 1);
  const [cbYear, setCbYear] = useState(() => new Date().getFullYear());
  const [cbCustomStart, setCbCustomStart] = useState(() => new Date().toISOString().split('T')[0]);
  const [cbCustomEnd, setCbCustomEnd] = useState(() => new Date().toISOString().split('T')[0]);
  const [cashbookData, setCashbookData] = useState(null);
  const [loadingCashbook, setLoadingCashbook] = useState(true);
  const [billingConfig, setBillingConfig] = useState(null);
  const [billingCategories, setBillingCategories] = useState([]);
  const [rateChart, setRateChart] = useState([]);
  const [billingOperators, setBillingOperators] = useState([]);

  // Resolve canonical Retailer ID
  const activeRetailerId = useMemo(() => {
    if (typeof user === 'string' && user.trim() && user.trim().toLowerCase() !== 'user' && user.trim().toLowerCase() !== 'admin') {
      return user.trim();
    }
    if (user && typeof user === 'object') {
      const id = user.userId || user.retailerId || user.userUid || user.customId;
      if (id && String(id).trim() && String(id).trim().toLowerCase() !== 'user') return String(id).trim();
      if (user.username && user.username !== 'user') return user.username;
    }
    const current = localStorage.getItem('currentUser');
    if (current && current.trim() && current.trim().toLowerCase() !== 'user' && current.trim().toLowerCase() !== 'admin') {
      return current.trim();
    }
    try {
      const stored = JSON.parse(localStorage.getItem('user') || '{}');
      const id = stored.userId || stored.retailerId || stored.userUid || stored.customId;
      if (id && String(id).trim() && String(id).trim().toLowerCase() !== 'user') return String(id).trim();
    } catch (_) {}
    return 'MBTAR000010101';
  }, [user]);

  // Financial Transactions State (16 Required Columns)
  const [financialTransactions, setFinancialTransactions] = useState([]);
  const [financialLedger, setFinancialLedger] = useState({
    totalCashReceived: 0,
    totalAmountDebited: 0,
    totalAmountCredited: 0,
    totalCommission: 0,
    netAmountTotal: 0,
    cashBalanceChange: 0,
    bankBalanceChange: 0
  });
  const [financialSearch, setFinancialSearch] = useState('');
  const [financialStatus, setFinancialStatus] = useState('ALL');
  const [financialStartDate, setFinancialStartDate] = useState('');
  const [financialEndDate, setFinancialEndDate] = useState('');
  const [loadingFinancial, setLoadingFinancial] = useState(true);
  const [selectedTxnModal, setSelectedTxnModal] = useState(null);

  // Profit & Loss State (synced to shared Cash Book period filter: Day / Monthly / Custom)
  const [profitLossData, setProfitLossData] = useState(null);
  const [loadingPL, setLoadingPL] = useState(false);

  // Expenses Tab Search & Category Filter
  const [expenseSearch, setExpenseSearch] = useState('');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState('ALL');

  // Summary State (monthlyAnalysis used by Monthly tab)
  const [monthlyAnalysis, setMonthlyAnalysis] = useState([]);

  // Customer-wise State
  const [customers, setCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [loadingCustomers, setLoadingCustomers] = useState(true);

  // All Bills State
  const [bills, setBills] = useState([]);
  const [billSearch, setBillSearch] = useState('');
  const [filterYear, setFilterYear] = useState('ALL');
  const [filterMonth, setFilterMonth] = useState('ALL');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [loadingBills, setLoadingBills] = useState(true);

  // Customer Revenue Details Modal
  const [selectedCustomerUid, setSelectedCustomerUid] = useState(null);
  const [customerDetail, setCustomerDetail] = useState(null);
  const [customerDetailBills, setCustomerDetailBills] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // PDF Preview Modal
  const [previewPdfUrl, setPreviewPdfUrl] = useState(null);
  const [previewBillNumber, setPreviewBillNumber] = useState('');
  // Non-GST Printable Bill Book Modal
  const [invoiceModalEntry, setInvoiceModalEntry] = useState(null);

  // 1. Fetch Summary & Monthly Trend
  const fetchSummary = useCallback(async () => {
    try {
      const res = await apiFetch('/api/crm/billbook/summary');
      const data = await res.json();
      if (data.success) {
        setMonthlyAnalysis(data.monthlyAnalysis || []);
      }
    } catch (err) {
      console.error('Error fetching billbook summary:', err);
    }
  }, []);

  // 2. Fetch Customer-wise Revenue
  const fetchCustomers = useCallback(async () => {
    try {
      setLoadingCustomers(true);
      const query = new URLSearchParams({ retailerId: activeRetailerId });
      if (customerSearch.trim()) query.append('search', customerSearch.trim());

      const res = await apiFetch(`/api/crm/billbook/customers?${query.toString()}`, {
        headers: {
          'x-retailer-id': activeRetailerId,
          'x-user-id': activeRetailerId
        }
      });
      const data = await res.json();
      if (data.success) {
        setCustomers(data.customers || []);
      }
    } catch (err) {
      console.error('Error fetching customer revenue:', err);
    } finally {
      setLoadingCustomers(false);
    }
  }, [activeRetailerId, customerSearch]);

  // 3. Fetch All Bills
  const fetchBills = useCallback(async () => {
    try {
      setLoadingBills(true);
      const query = new URLSearchParams({ retailerId: activeRetailerId });
      if (billSearch.trim()) query.append('search', billSearch.trim());
      if (filterYear !== 'ALL') query.append('year', filterYear);
      if (filterMonth !== 'ALL') query.append('month', filterMonth);
      if (filterStartDate) query.append('startDate', filterStartDate);
      if (filterEndDate) query.append('endDate', filterEndDate);

      const res = await apiFetch(`/api/crm/billbook/bills?${query.toString()}`, {
        headers: {
          'x-retailer-id': activeRetailerId,
          'x-user-id': activeRetailerId
        }
      });
      const data = await res.json();
      if (data.success) {
        setBills(data.bills || []);
      }
    } catch (err) {
      console.error('Error fetching bills:', err);
    } finally {
      setLoadingBills(false);
    }
  }, [activeRetailerId, billSearch, filterYear, filterMonth, filterStartDate, filterEndDate]);

  // 4. Fetch Financial Transactions (16 Required Columns)
  const fetchFinancialTransactions = useCallback(async () => {
    try {
      setLoadingFinancial(true);
      const params = new URLSearchParams({ retailerId: activeRetailerId });
      if (financialStatus !== 'ALL') params.append('status', financialStatus);
      if (financialSearch.trim()) params.append('search', financialSearch.trim());
      if (financialStartDate) params.append('startDate', financialStartDate);
      if (financialEndDate) params.append('endDate', financialEndDate);

      const res = await apiFetch(`/api/crm/billbook/transactions?${params.toString()}`, {
        headers: {
          'x-retailer-id': activeRetailerId,
          'x-user-id': activeRetailerId
        }
      });
      const data = await res.json();
      if (data.success) {
        setFinancialTransactions(data.records || []);
        if (data.ledger) setFinancialLedger(data.ledger);
      }
    } catch (err) {
      console.error('Error fetching financial transactions:', err);
    } finally {
      setLoadingFinancial(false);
    }
  }, [activeRetailerId, financialStatus, financialSearch, financialStartDate, financialEndDate]);

  // 5. Fetch Profit & Loss Data (Synced to shared period filter)
  const fetchProfitLoss = useCallback(async () => {
    try {
      setLoadingPL(true);
      const effectiveMode = cbFilterMode === 'month' ? 'month' : 'day';
      const params = new URLSearchParams({
        retailerId: activeRetailerId,
        mode: effectiveMode,
        date: cbFilterMode === 'custom' ? (cbCustomStart || cbDate) : cbDate,
        year: String(cbYear),
        month: String(cbMonth)
      });
      if (cbFilterMode === 'custom') {
        if (cbCustomStart) params.append('startDate', cbCustomStart);
        if (cbCustomEnd) params.append('endDate', cbCustomEnd);
      }

      const res = await apiFetch(`/api/crm/billbook/profit-loss?${params.toString()}`, {
        headers: {
          'x-retailer-id': activeRetailerId,
          'x-user-id': activeRetailerId
        }
      });
      const data = await res.json();
      if (data.success) {
        setProfitLossData(data);
      }
    } catch (err) {
      console.error('Error fetching profit & loss:', err);
    } finally {
      setLoadingPL(false);
    }
  }, [activeRetailerId, cbFilterMode, cbDate, cbYear, cbMonth, cbCustomStart, cbCustomEnd]);

  // 6. Fetch Cash Book, Multi-Bank/Wallet Balances & Today's KPIs
  const fetchCashbook = useCallback(async () => {
    try {
      setLoadingCashbook(true);
      const params = new URLSearchParams({
        retailerId: activeRetailerId,
        mode: cbFilterMode,
        date: cbDate,
        month: String(cbMonth),
        year: String(cbYear)
      });
      if (cbFilterMode === 'custom') {
        if (cbCustomStart) params.append('startDate', cbCustomStart);
        if (cbCustomEnd) params.append('endDate', cbCustomEnd);
      }
      const res = await apiFetch(`/api/crm/billing/cashbook?${params.toString()}`, {
        headers: {
          'x-retailer-id': activeRetailerId,
          'x-user-id': activeRetailerId
        }
      });
      const data = await res.json();
      if (data.success) {
        setCashbookData(data);
      }
    } catch (err) {
      console.error('Error fetching cashbook:', err);
    } finally {
      setLoadingCashbook(false);
    }
  }, [activeRetailerId, cbFilterMode, cbDate, cbMonth, cbYear, cbCustomStart, cbCustomEnd]);

  // 7. Fetch Billing Config, Dynamic Categories & Read-only Rate Chart
  const fetchBillingMeta = useCallback(async () => {
    try {
      const hdrs = { 'x-retailer-id': activeRetailerId, 'x-user-id': activeRetailerId };
      const [cfgRes, catRes, rateRes, opRes] = await Promise.all([
        apiFetch('/api/crm/billing/config', { headers: hdrs }),
        apiFetch('/api/crm/billing/categories', { headers: hdrs }),
        apiFetch('/api/crm/billing/rate-chart', { headers: hdrs }),
        apiFetch('/api/crm/billing/operators', { headers: hdrs })
      ]);
      const [cfgData, catData, rateData, opData] = await Promise.all([cfgRes.json(), catRes.json(), rateRes.json(), opRes.json()]);
      if (cfgData.success) setBillingConfig(cfgData.config);
      if (catData.success) setBillingCategories(catData.categories || []);
      if (rateData.success) setRateChart(rateData.rateChart || []);
      if (opData.success) setBillingOperators(opData.operators || []);
    } catch (err) {
      console.error('Error fetching billing meta:', err);
    }
  }, [activeRetailerId]);

  // Initial Load
  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  useEffect(() => {
    fetchBills();
  }, [fetchBills]);

  useEffect(() => {
    fetchFinancialTransactions();
  }, [fetchFinancialTransactions]);

  useEffect(() => {
    fetchProfitLoss();
  }, [fetchProfitLoss]);

  useEffect(() => {
    fetchCashbook();
  }, [fetchCashbook]);

  useEffect(() => {
    fetchBillingMeta();
  }, [fetchBillingMeta]);

  // Edit Opening Cash Balance modal
  const handleEditOpeningBalance = async () => {
    const currentVal = Number(cashbookData?.cashDrawer?.openingCashBalance ?? billingConfig?.openingCashBalance ?? 0);
    const { value } = await Swal.fire({
      title: 'Set Opening Cash Balance',
      text: 'Set the starting cash balance for your shop drawer.',
      input: 'number',
      inputValue: currentVal,
      inputAttributes: { min: '0', step: '0.01' },
      showCancelButton: true,
      confirmButtonColor: '#ea580c',
      confirmButtonText: 'Save Opening Balance',
      inputValidator: (v) => {
        if (v === '' || Number.isNaN(Number(v))) return 'Enter a valid amount';
        if (Number(v) < 0) return 'Opening balance cannot be negative';
        return null;
      }
    });
    if (value === undefined) return;
    try {
      const res = await apiFetch('/api/crm/billing/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-retailer-id': activeRetailerId,
          'x-user-id': activeRetailerId
        },
        body: JSON.stringify({ openingCashBalance: Number(value) })
      });
      const data = await res.json();
      if (data.success) {
        setBillingConfig(data.config);
        await fetchCashbook();
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Opening balance updated!', showConfirmButton: false, timer: 1300 });
      }
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    }
  };

  // Refresh All Data
  const handleRefreshAll = async () => {
    await Promise.all([
      fetchSummary(),
      fetchCustomers(),
      fetchBills(),
      fetchFinancialTransactions(),
      fetchProfitLoss(),
      fetchCashbook(),
      fetchBillingMeta()
    ]);
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: 'Revenue & transaction records refreshed',
      showConfirmButton: false,
      timer: 1200
    });
  };

  // Open Customer Detail Modal
  const handleOpenCustomerDetail = async (customerUid) => {
    setSelectedCustomerUid(customerUid);
    setLoadingDetail(true);
    try {
      const res = await apiFetch(`/api/crm/billbook/customers/${customerUid}?retailerId=${encodeURIComponent(activeRetailerId)}`, {
        headers: {
          'x-retailer-id': activeRetailerId,
          'x-user-id': activeRetailerId
        }
      });
      const data = await res.json();
      if (data.success) {
        setCustomerDetail(data.customer);
        setCustomerDetailBills(data.bills || []);
      } else {
        Swal.fire({ icon: 'error', title: 'Error', text: data.message || 'Could not load details' });
      }
    } catch (err) {
      console.error('Error loading customer detail:', err);
      Swal.fire({ icon: 'error', title: 'Error', text: 'Server error loading customer revenue details.' });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCloseCustomerDetail = () => {
    setSelectedCustomerUid(null);
    setCustomerDetail(null);
    setCustomerDetailBills([]);
  };

  // Copy helper
  const handleCopyText = (text, label, e) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(text);
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: `${label} copied!`,
      showConfirmButton: false,
      timer: 1100
    });
  };

  // View PDF Bill
  const handleViewPdf = (billNumber) => {
    const url = `${API_URL}/api/crm/bills/${billNumber}/pdf`;
    setPreviewPdfUrl(url);
    setPreviewBillNumber(billNumber);
  };

  // Download PDF Bill
  const handleDownloadPdf = (billNumber, e) => {
    if (e) e.stopPropagation();
    const downloadUrl = `${API_URL}/api/crm/bills/${billNumber}/pdf?download=true`;
    const anchor = document.createElement('a');
    anchor.href = downloadUrl;
    anchor.download = `Bill_${billNumber}.pdf`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  // Format INR Currency
  const formatInr = (amount) => {
    return '₹' + Number(amount || 0).toLocaleString('en-IN');
  };

  // Format Date
  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  // Available Years for filter dropdown
  const availableYears = useMemo(() => {
    const currentY = new Date().getFullYear();
    const years = new Set([currentY, currentY - 1, currentY - 2]);
    monthlyAnalysis.forEach(m => {
      if (m.year) years.add(m.year);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [monthlyAnalysis]);

  // Filtered monthly records based on selected year/month
  const filteredMonthlyRecords = useMemo(() => {
    return monthlyAnalysis.filter(m => {
      if (filterYear !== 'ALL' && String(m.year) !== String(filterYear)) return false;
      if (filterMonth !== 'ALL' && String(m.month) !== String(filterMonth)) return false;
      return true;
    });
  }, [monthlyAnalysis, filterYear, filterMonth]);

  // Max revenue in monthly analysis for chart scaling
  const maxMonthlyRevenue = useMemo(() => {
    if (filteredMonthlyRecords.length === 0) return 1;
    return Math.max(...filteredMonthlyRecords.map(m => m.totalRevenue), 1);
  }, [filteredMonthlyRecords]);

  // Reset all filters in Bills tab
  const handleResetBillFilters = () => {
    setBillSearch('');
    setFilterYear('ALL');
    setFilterMonth('ALL');
    setFilterStartDate('');
    setFilterEndDate('');
  };

  // Single deduplicated Expenses list (merges CrmQuickEntry cash-out + legacy BusinessExpense)
  const unifiedExpenses = useMemo(() => {
    const quickOut = (cashbookData?.entries || [])
      .filter((e) => e.direction === 'out')
      .map((e) => ({
        key: `q_${e._id}`,
        id: e.entryId,
        date: e.entryDate,
        category: e.categoryName || 'Shop Expense',
        title: e.workName || e.categoryName || 'Expense',
        operatedBy: e.operatedByName || e.createdByName || 'Retailer',
        account: e.accountName || e.paymentMode || 'Cash Drawer',
        amount: Number(e.totalAmount || e.amountCharged || 0),
        remarks: e.remarks || '',
        canDelete: true,
        rawId: e._id
      }));

    const seenQuickIds = new Set(quickOut.map((r) => String(r.id || '')));

    const legacyOut = (profitLossData?.expensesBreakdown?.items || [])
      .filter((it) => {
        const titleStr = String(it.title || '');
        if (titleStr.includes('QENT-')) return false;
        if (it.id && seenQuickIds.has(String(it.id))) return false;
        return true;
      })
      .map((it, idx) => ({
        key: `leg_${it._id || idx}`,
        id: it.id || `EXP-${idx + 1}`,
        date: it.date,
        category: it.category || 'Shop Expense',
        title: it.title || it.category || 'Business Expense',
        operatedBy: it.createdByName || 'Retailer',
        account: it.paymentMode || 'Cash',
        amount: Number(it.amount || 0),
        remarks: it.remarks || '',
        canDelete: false,
        rawId: null
      }));

    return [...quickOut, ...legacyOut].sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [cashbookData, profitLossData]);

  const expenseCategoriesList = useMemo(() => {
    const set = new Set(unifiedExpenses.map((e) => e.category).filter(Boolean));
    return Array.from(set).sort();
  }, [unifiedExpenses]);

  const filteredExpenses = useMemo(() => {
    return unifiedExpenses.filter((row) => {
      if (expenseCategoryFilter !== 'ALL' && row.category !== expenseCategoryFilter) return false;
      if (!expenseSearch.trim()) return true;
      const q = expenseSearch.trim().toLowerCase();
      return (
        (row.id || '').toLowerCase().includes(q) ||
        (row.title || '').toLowerCase().includes(q) ||
        (row.category || '').toLowerCase().includes(q) ||
        (row.account || '').toLowerCase().includes(q) ||
        (row.operatedBy || '').toLowerCase().includes(q)
      );
    });
  }, [unifiedExpenses, expenseCategoryFilter, expenseSearch]);

  const handleExportExpensesExcel = () => {
    if (filteredExpenses.length === 0) {
      Swal.fire({ icon: 'info', title: 'No expenses to export', text: 'Adjust your filters or add an expense first.' });
      return;
    }
    const rows = filteredExpenses.map((r) => ({
      ID: r.id,
      Date: formatDate(r.date),
      Category: r.category,
      'Expense Details': r.title,
      'Operated By': r.operatedBy,
      'Paid From': r.account,
      'Amount (₹)': r.amount,
      Remarks: r.remarks || ''
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [{ wch: 15 }, { wch: 13 }, { wch: 16 }, { wch: 26 }, { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 24 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Expenses');
    XLSX.writeFile(wb, `MBMitra_Expenses_${cbDate}.xlsx`);
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Exported ${rows.length} expense(s)`, showConfirmButton: false, timer: 1300 });
  };

  const handleExportExpensesPdf = () => {
    if (filteredExpenses.length === 0) {
      Swal.fire({ icon: 'info', title: 'No expenses to export', text: 'Adjust your filters or add an expense first.' });
      return;
    }
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 32;
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('MB Mitra One — Shop Expenses Report', margin, 40);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 90, 105);
    doc.text(`Period: ${cashbookData?.periodLabel || cbDate}  |  Records: ${filteredExpenses.length}  |  Generated: ${new Date().toLocaleString('en-IN')}`, margin, 56);

    const cols = [
      { label: 'ID', w: 78 },
      { label: 'Date', w: 66 },
      { label: 'Category', w: 86 },
      { label: 'Details', w: 145 },
      { label: 'Account', w: 82 },
      { label: 'Amount', w: 72, align: 'right' }
    ];
    let y = 76;
    const rowH = 19;
    const drawHead = () => {
      doc.setFillColor(15, 23, 42);
      doc.rect(margin, y, cols.reduce((s, c) => s + c.w, 0), rowH + 2, 'F');
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      let x = margin;
      cols.forEach((c) => {
        doc.text(c.label, c.align === 'right' ? x + c.w - 4 : x + 4, y + 13, c.align === 'right' ? { align: 'right' } : undefined);
        x += c.w;
      });
      y += rowH + 2;
    };
    drawHead();
    let total = 0;
    filteredExpenses.forEach((r, idx) => {
      if (y + rowH > pageH - 44) {
        doc.addPage();
        y = 36;
        drawHead();
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, cols.reduce((s, c) => s + c.w, 0), rowH, 'F');
      }
      total += r.amount;
      const vals = [r.id, formatDate(r.date), r.category, r.title, r.account, `Rs.${r.amount.toLocaleString('en-IN')}`];
      doc.setFontSize(8.2);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      let x = margin;
      cols.forEach((c, ci) => {
        const txt = String(vals[ci] || '').slice(0, ci === 3 ? 28 : 16);
        doc.text(txt, c.align === 'right' ? x + c.w - 4 : x + 4, y + 13, c.align === 'right' ? { align: 'right' } : undefined);
        x += c.w;
      });
      y += rowH;
    });
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text(`Total Expenses: Rs.${total.toLocaleString('en-IN')}`, margin, Math.min(y + 20, pageH - 20));
    doc.save(`MBMitra_Expenses_${cbDate}.pdf`);
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Exported ${filteredExpenses.length} expense(s)`, showConfirmButton: false, timer: 1300 });
  };

  return (
    <div className="crm-billbook-container">
      {/* 1. Header Banner */}
      <div className="crm-billbook-header-card">
        <div className="crm-billbook-header-top">
          <div className="crm-billbook-badge-row">
            <button type="button" className="crm-billbook-back-btn" onClick={onBack}>
              ← Back to CRM Suite
            </button>
            <span className="crm-billbook-tag">CRM Revenue & Billing</span>
          </div>

          <div className="crm-billbook-top-actions">
            <button
              type="button"
              className={`crm-billbook-blur-btn ${blurBalances ? 'is-blurred' : ''}`}
              onClick={toggleBlurBalances}
              title="Blur/mask sensitive cash and bank balances from walk-in customers"
            >
              <span>{blurBalances ? '👁️' : '🙈'}</span> {blurBalances ? 'Show Balances' : 'Blur Balances'}
            </button>
            <button
              type="button"
              className="crm-billbook-refresh-btn"
              onClick={handleEditOpeningBalance}
              title="Set opening cash balance"
            >
              <span>💵</span> Opening: <span className={blurCls}>{formatInr(cashbookData?.cashDrawer?.openingCashBalance || 0)}</span>
            </button>
            <button
              type="button"
              className="crm-billbook-fast-btn"
              onClick={() => { setFastEntryMode(''); setShowFastEntry(true); }}
              title="Add new billing or cash entry"
            >
              <span>⚡</span> Fast Entry
            </button>
            <button
              type="button"
              className="crm-billbook-refresh-btn"
              onClick={handleRefreshAll}
              title="Refresh revenue calculations"
            >
              <span>🔄</span> Refresh
            </button>
          </div>
        </div>

        <div className="crm-billbook-header-intro">
          <h2>My Bill Book</h2>
          <p>Quick billing, cash drawer, bank/wallet balances, and profit reports.</p>
        </div>

        {/* 2. Top 4 Simple Balance Cards (mirrors client handover notes) */}
        <div className="crm-revenue-cards-grid">
          {/* Card A: Cash Balance */}
          <div className="crm-rev-card card-orange">
            <div className="rev-card-top">
              <span className="rev-card-badge">Cash</span>
              <span className="rev-card-icon">💵</span>
            </div>
            <div className="rev-card-body">
              <span className="rev-card-label">Cash Balance</span>
              <h3 className={`rev-card-value ${blurCls}`}>{loadingCashbook ? '...' : formatInr(cashbookData?.cashDrawer?.remainingCashBalance || 0)}</h3>
              <p className="rev-card-sub">
                In <span className={blurCls}>+{formatInr(cashbookData?.today?.cashIn || 0)}</span> • Out <span className={blurCls}>−{formatInr(cashbookData?.today?.cashOut || 0)}</span>
              </p>
            </div>
          </div>

          {/* Card B: Online Balance (Banks + Wallets + MB Mitra) */}
          <div className="crm-rev-card card-purple">
            <div className="rev-card-top">
              <span className="rev-card-badge">Online</span>
              <span className="rev-card-icon">🏦</span>
            </div>
            <div className="rev-card-body">
              <span className="rev-card-label">Online Balance</span>
              <h3 className={`rev-card-value ${blurCls}`}>
                {loadingCashbook ? '...' : formatInr(cashbookData?.totals?.totalOnlineBalance || 0)}
              </h3>
              <p className="rev-card-sub">
                Bank: <span className={blurCls}>{formatInr(cashbookData?.totals?.totalBankBalance || 0)}</span> ({(cashbookData?.accounts || []).length} acct)
              </p>
            </div>
          </div>

          {/* Card C: MB Mitra Wallet Balance (Live) */}
          <div className="crm-rev-card card-blue">
            <div className="rev-card-top">
              <span className="rev-card-badge">Portal Wallet</span>
              <span className="rev-card-icon">🟠</span>
            </div>
            <div className="rev-card-body">
              <span className="rev-card-label">MB Mitra Wallet</span>
              <h3 className={`rev-card-value ${blurCls}`}>
                {loadingCashbook ? '...' : formatInr(cashbookData?.totals?.mbMitraWalletBalance || 0)}
              </h3>
              <p className="rev-card-sub">Live balance (auto-synced)</p>
            </div>
          </div>

          {/* Card D: Total Remaining Money (Cash + Online) */}
          <div className="crm-rev-card card-emerald">
            <div className="rev-card-top">
              <span className="rev-card-badge">Remaining</span>
              <span className="rev-card-icon">💰</span>
            </div>
            <div className="rev-card-body">
              <span className="rev-card-label">Total Remaining Money</span>
              <h3 className={`rev-card-value ${blurCls}`}>
                {loadingCashbook ? '...' : formatInr(cashbookData?.totals?.totalLiquidBalance || 0)}
              </h3>
              <p className="rev-card-sub">
                {(cashbookData?.today?.profit || 0) >= 0 ? (
                  <>Today&apos;s Profit: <strong className={blurCls}>{formatInr(cashbookData?.today?.profit || 0)}</strong></>
                ) : (
                  <>Today&apos;s Net Loss: <strong className={blurCls} style={{ color: '#dc2626' }}>{formatInr(Math.abs(cashbookData?.today?.profit || 0))}</strong></>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Main Navigation Tab Strip (4 clean, zero-duplication tabs) */}
      <div className="crm-billbook-tabs-strip">
        <button
          type="button"
          className={`crm-billbook-tab-btn ${activeTab === 'cashbook' ? 'active' : ''}`}
          onClick={() => setActiveTab('cashbook')}
        >
          Cash Book
          <span className="tab-count-pill">{(cashbookData?.period?.entriesCount || 0) + (cashbookData?.period?.billsCount || 0) + (cashbookData?.period?.txnsCount || 0)}</span>
        </button>

        <button
          type="button"
          className={`crm-billbook-tab-btn ${activeTab === 'expenses' ? 'active' : ''}`}
          onClick={() => setActiveTab('expenses')}
        >
          Expenses
          <span className="tab-count-pill" style={unifiedExpenses.length > 0 ? { background: '#fee2e2', color: '#b91c1c' } : {}}>
            {unifiedExpenses.length}
          </span>
        </button>

        <button
          type="button"
          className={`crm-billbook-tab-btn ${activeTab === 'profit_loss' ? 'active' : ''}`}
          onClick={() => setActiveTab('profit_loss')}
        >
          Profit &amp; Loss
        </button>

        <button
          type="button"
          className={`crm-billbook-tab-btn ${activeTab === 'customers' ? 'active' : ''}`}
          onClick={() => setActiveTab('customers')}
        >
          Customers
          <span className="tab-count-pill">{customers.length}</span>
        </button>

        <button
          type="button"
          className={`crm-billbook-tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          Settings
          <span className="tab-count-pill">{billingCategories.length}</span>
        </button>
      </div>

      {/* ======================================================================
          UNIFIED TAB: CASH BOOK (Work, Transfers, Bills, Opening & Wallets)
          ====================================================================== */}
      {canViewLedger && activeTab === 'cashbook' && (
        <BillingCashBookTab
          cashbook={cashbookData}
          loading={loadingCashbook}
          blurBalances={blurBalances}
          filterMode={cbFilterMode}
          setFilterMode={setCbFilterMode}
          filterDate={cbDate}
          setFilterDate={setCbDate}
          filterMonth={cbMonth}
          setFilterMonth={setCbMonth}
          filterYear={cbYear}
          setFilterYear={setCbYear}
          customStart={cbCustomStart}
          setCustomStart={setCbCustomStart}
          customEnd={cbCustomEnd}
          setCustomEnd={setCbCustomEnd}
          onOpenFastEntry={() => { setFastEntryMode(''); setShowFastEntry(true); }}
          onRefresh={handleRefreshAll}
          retailerId={activeRetailerId}
          onEditOpeningBalance={handleEditOpeningBalance}
          moneyTransactions={financialTransactions}
          customerBills={bills}
          onViewPdf={handleViewPdf}
          onDownloadPdf={handleDownloadPdf}
          onPrintBill={(rawEntry) => setInvoiceModalEntry(rawEntry)}
        />
      )}

      {/* ======================================================================
          NEW TAB: DYNAMIC WORK CATEGORIES, CUSTOM FIELDS & RATE CHART
          ====================================================================== */}
      {canViewLedger && activeTab === 'settings' && (
        <BillingSettingsTab
          categories={billingCategories}
          rateChart={rateChart}
          config={billingConfig}
          retailerId={activeRetailerId}
          onRefresh={async () => {
            await Promise.all([fetchBillingMeta(), fetchCashbook()]);
          }}
        />
      )}

      {/* ======================================================================
          TAB A: FINANCIAL TRANSACTIONS (16 EXACT REQUIRED COLUMNS)
          ====================================================================== */}
      {!canViewLedger ? (
        <div className="crm-billbook-section" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
          <div style={{ fontSize: '36px', marginBottom: '8px' }}>🔒</div>
          <h3 style={{ fontSize: '18px', color: '#0f172a' }}>Ledger Access Restricted</h3>
          <p style={{ marginTop: '6px' }}>You do not have permission to view billing and ledger history.</p>
        </div>
      ) : activeTab === 'transactions' && (
        <div className="crm-billbook-section">
          <div className="crm-billbook-toolbar">
            <div className="crm-billbook-search-box">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                placeholder="Search by Transaction ID (MTXN...), Customer, Mobile, Bank, UTR..."
                value={financialSearch}
                onChange={(e) => setFinancialSearch(e.target.value)}
              />
              {financialSearch && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setFinancialSearch('')}
                >
                  ✕
                </button>
              )}
            </div>

            <div className="crm-billbook-toolbar-right">
              <div className="crm-status-filter-pills">
                {['ALL', 'Successful', 'Pending', 'Failed'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`filter-chip ${financialStatus === st ? 'active' : ''}`}
                    onClick={() => setFinancialStatus(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="crm-billbook-date-filters">
                <input
                  type="date"
                  className="crm-date-input"
                  value={financialStartDate}
                  onChange={(e) => setFinancialStartDate(e.target.value)}
                  title="From date"
                />
                <span style={{ color: '#94a3b8' }}>to</span>
                <input
                  type="date"
                  className="crm-date-input"
                  value={financialEndDate}
                  onChange={(e) => setFinancialEndDate(e.target.value)}
                  title="To date"
                />
                {(financialStartDate || financialEndDate) && (
                  <button
                    type="button"
                    className="crm-btn-reset-filters"
                    onClick={() => {
                      setFinancialStartDate('');
                      setFinancialEndDate('');
                    }}
                  >
                    Reset Dates
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Ledger Accounting Summary Strip */}
          <div className="crm-ledger-strip">
            <div className="ledger-cell">
              <span className="l-label">Total Cash In</span>
              <span className="l-val text-emerald">+{formatInr(financialLedger.totalCashReceived)}</span>
            </div>
            <div className="ledger-cell">
              <span className="l-label">Total Bank Debit</span>
              <span className="l-val text-blue">−{formatInr(financialLedger.totalAmountDebited)}</span>
            </div>
            <div className="ledger-cell">
              <span className="l-label">Total Commission Earned</span>
              <span className="l-val text-purple">+{formatInr(financialLedger.totalCommission)}</span>
            </div>
            <div className="ledger-cell">
              <span className="l-label">Net Online Movement</span>
              <span className="l-val">{formatInr(financialLedger.netAmountTotal)}</span>
            </div>
          </div>

          <div className="crm-billbook-table-container">
            <table className="crm-billbook-table financial-table">
              <thead>
                <tr>
                  {/* 1 */} <th>Transaction ID</th>
                  {/* 2 */} <th>Date</th>
                  {/* 3 */} <th>Customer UID</th>
                  {/* 4 */} <th>Customer Name</th>
                  {/* 5 */} <th>Mobile Number</th>
                  {/* 6 */} <th>Bank Name</th>
                  {/* 7 */} <th>Transaction Type</th>
                  {/* 8 */} <th>Payment Mode</th>
                  {/* 9 */} <th style={{ textAlign: 'right' }}>Cash Received</th>
                  {/* 10 */} <th style={{ textAlign: 'right' }}>Amount Debited</th>
                  {/* 11 */} <th style={{ textAlign: 'right' }}>Amount Credited</th>
                  {/* 12 */} <th style={{ textAlign: 'right' }}>Commission</th>
                  {/* 13 */} <th style={{ textAlign: 'right' }}>Net Amount</th>
                  {/* 14 */} <th style={{ textAlign: 'center' }}>Status</th>
                  {/* 15 */} <th>Reference Number</th>
                  {/* 16 */} <th style={{ textAlign: 'center', width: '100px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingFinancial ? (
                  <tr>
                    <td colSpan="16" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      <div className="crm-spinner" />
                      <p style={{ marginTop: '10px' }}>Loading synchronized financial transactions...</p>
                    </td>
                  </tr>
                ) : financialTransactions.length === 0 ? (
                  <tr>
                    <td colSpan="16" style={{ textAlign: 'center', padding: '50px 20px', color: '#64748b' }}>
                      <span style={{ fontSize: '36px', display: 'block', marginBottom: '8px' }}>💸</span>
                      <strong style={{ fontSize: '16px', color: '#0f172a' }}>No Financial Transactions Recorded</strong>
                      <p style={{ margin: '6px 0 0 0', fontSize: '13px' }}>
                        Transactions saved in Money Transaction automatically appear here.
                      </p>
                    </td>
                  </tr>
                ) : (
                  financialTransactions.map((t) => (
                    <tr key={t._id}>
                      {/* 1. Transaction ID */}
                      <td>
                        <span className="crm-uid-badge mono">{t.transactionId}</span>
                        <div style={{ marginTop: '4px', fontSize: '11px', whiteSpace: 'nowrap' }}>
                          {t.createdByRole === 'employee' ? (
                            <span style={{ color: '#4f46e5', fontWeight: 700 }} title={`Created by Employee ${t.createdByUid}`}>
                              👤 {t.createdByName || t.createdByUid || 'Employee'}
                            </span>
                          ) : (
                            <span style={{ color: '#059669', fontWeight: 700 }} title="Created by Retailer">
                              👑 Retailer
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 2. Date */}
                      <td>
                        <span className="crm-table-date">{formatDate(t.date)}</span>
                      </td>

                      {/* 3. Customer UID */}
                      <td>
                        <span className="crm-uid-badge" style={{ background: '#f5f3ff', color: '#7c3aed' }}>
                          {t.customerUid}
                        </span>
                      </td>

                      {/* 4. Customer Name */}
                      <td>
                        <strong className="crm-customer-name-link">{t.customerName}</strong>
                      </td>

                      {/* 5. Mobile Number */}
                      <td>
                        <span className="crm-phone-pill">📱 {t.mobileNumber}</span>
                      </td>

                      {/* 6. Bank Name */}
                      <td>
                        <span style={{ fontWeight: 700, color: '#0f172a' }}>{t.bankName}</span>
                      </td>

                      {/* 7. Transaction Type */}
                      <td>
                        <span className="crm-type-badge">{t.transactionType}</span>
                      </td>

                      {/* 8. Payment Mode */}
                      <td>
                        <span className="crm-mode-badge">{t.paymentMode}</span>
                      </td>

                      {/* 9. Cash Received */}
                      <td style={{ textAlign: 'right' }}>
                        <span className="text-emerald" style={{ fontWeight: 800 }}>
                          {formatInr(t.cashReceived)}
                        </span>
                      </td>

                      {/* 10. Amount Debited */}
                      <td style={{ textAlign: 'right' }}>
                        <span className="text-blue" style={{ fontWeight: 800 }}>
                          {t.amountDebited > 0 ? `−${formatInr(t.amountDebited)}` : '₹0'}
                        </span>
                      </td>

                      {/* 11. Amount Credited */}
                      <td style={{ textAlign: 'right' }}>
                        <span className="text-emerald" style={{ fontWeight: 800 }}>
                          {t.amountCredited > 0 ? `+${formatInr(t.amountCredited)}` : '₹0'}
                        </span>
                      </td>

                      {/* 12. Commission */}
                      <td style={{ textAlign: 'right' }}>
                        <span className="text-purple" style={{ fontWeight: 800 }}>
                          +{formatInr(t.commission)}
                        </span>
                      </td>

                      {/* 13. Net Amount */}
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ fontWeight: 900, color: '#0284c7' }}>
                          {formatInr(t.netAmount)}
                        </span>
                      </td>

                      {/* 14. Transaction Status */}
                      <td style={{ textAlign: 'center' }}>
                        <span className={`status-pill status-${(t.transactionStatus || 'successful').toLowerCase()}`}>
                          {t.transactionStatus === 'Successful' ? '✓ ' : t.transactionStatus === 'Pending' ? '⏳ ' : '✕ '}
                          {t.transactionStatus}
                        </span>
                      </td>

                      {/* 15. Reference Number */}
                      <td>
                        <span className="utr-val mono">{t.referenceNumber}</span>
                      </td>

                      {/* 16. Actions */}
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className="crm-btn-view-customer"
                          onClick={() => setSelectedTxnModal(t)}
                          title="View Transaction Details"
                        >
                          👁️ View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================================
          DEDICATED TAB: EXPENSES (Synced Period + Merged Quick & Legacy)
          ====================================================================== */}
      {canViewLedger && activeTab === 'expenses' && (() => {
        const totalExp = filteredExpenses.reduce((s, r) => s + r.amount, 0);
        const expByCat = Array.from(
          filteredExpenses.reduce((map, r) => {
            map.set(r.category, (map.get(r.category) || 0) + r.amount);
            return map;
          }, new Map()).entries()
        ).sort((a, b) => b[1] - a[1]);

        const handleRemoveExpense = async (row) => {
          const confirm = await Swal.fire({
            title: `Remove ${row.id}?`,
            text: `Removes "${row.title} (${formatInr(row.amount)})" from this list while keeping balance history preserved.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            confirmButtonText: 'Remove'
          });
          if (!confirm.isConfirmed) return;
          const res = await apiFetch(`/api/crm/billing/entries/${row.rawId}`, {
            method: 'DELETE',
            headers: { 'x-retailer-id': activeRetailerId, 'x-user-id': activeRetailerId }
          });
          const data = await res.json();
          if (data.success) {
            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Expense row removed', showConfirmButton: false, timer: 1200 });
            await Promise.all([fetchCashbook(), fetchProfitLoss()]);
          }
        };

        return (
          <div className="crm-billbook-section">
            {/* Shared Period Filter Toolbar */}
            <div className="pl-controls-card" style={{ marginBottom: '12px' }}>
              <div className="pl-mode-switch">
                <button type="button" className={`pl-switch-btn ${cbFilterMode === 'day' ? 'active' : ''}`} onClick={() => setCbFilterMode('day')}>📅 Day</button>
                <button type="button" className={`pl-switch-btn ${cbFilterMode === 'month' ? 'active' : ''}`} onClick={() => setCbFilterMode('month')}>📆 Monthly</button>
                <button type="button" className={`pl-switch-btn ${cbFilterMode === 'custom' ? 'active' : ''}`} onClick={() => setCbFilterMode('custom')}>🗓️ Custom</button>
              </div>
              <div className="pl-picker-group">
                {cbFilterMode === 'day' && (
                  <input type="date" className="crm-date-input" value={cbDate} onChange={(e) => setCbDate(e.target.value)} />
                )}
                {cbFilterMode === 'month' && (
                  <>
                    <select className="crm-filter-select" value={cbMonth} onChange={(e) => setCbMonth(Number(e.target.value))}>
                      {MONTHS_LIST.filter((m) => m.value !== 'ALL').map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                    </select>
                    <select className="crm-filter-select" value={cbYear} onChange={(e) => setCbYear(Number(e.target.value))}>
                      {availableYears.map((y) => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </>
                )}
                {cbFilterMode === 'custom' && (
                  <>
                    <input type="date" className="crm-date-input" value={cbCustomStart} onChange={(e) => setCbCustomStart(e.target.value)} />
                    <span style={{ color: '#94a3b8' }}>to</span>
                    <input type="date" className="crm-date-input" value={cbCustomEnd} onChange={(e) => setCbCustomEnd(e.target.value)} />
                  </>
                )}
                <div
                  style={{
                    padding: '6px 12px',
                    borderRadius: '10px',
                    background: totalExp > 0 ? '#fef2f2' : '#f8fafc',
                    border: `1px solid ${totalExp > 0 ? '#fecaca' : '#e2e8f0'}`,
                    color: totalExp > 0 ? '#b91c1c' : '#475569',
                    fontWeight: 800,
                    fontSize: '13.5px'
                  }}
                >
                  Total: <span className={blurCls}>{formatInr(totalExp)}</span>
                </div>
                <button
                  type="button"
                  className="crm-btn-primary"
                  style={{ background: '#dc2626', border: 'none', padding: '7px 14px', fontSize: '12.5px' }}
                  onClick={() => { setFastEntryMode('out'); setShowFastEntry(true); }}
                >
                  − Add Expense
                </button>
              </div>
            </div>

            {/* Search, Category Filter & Export Toolbar */}
            <div className="crm-billbook-toolbar" style={{ marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
              <div className="crm-billbook-search-box" style={{ minWidth: '220px' }}>
                <span className="search-icon">🔍</span>
                <input
                  type="text"
                  placeholder="Search expense, category, account..."
                  value={expenseSearch}
                  onChange={(e) => setExpenseSearch(e.target.value)}
                />
                {expenseSearch && (
                  <button type="button" className="search-clear-btn" onClick={() => setExpenseSearch('')}>✕</button>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <select
                  className="crm-filter-select"
                  value={expenseCategoryFilter}
                  onChange={(e) => setExpenseCategoryFilter(e.target.value)}
                >
                  <option value="ALL">All Categories ({unifiedExpenses.length})</option>
                  {expenseCategoriesList.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="crm-btn-secondary"
                  style={{ padding: '4px 10px', fontSize: '12px', fontWeight: 700, borderColor: '#bbf7d0', background: '#f0fdf4', color: '#15803d' }}
                  onClick={handleExportExpensesExcel}
                >
                  📊 Excel
                </button>
                <button
                  type="button"
                  className="crm-btn-secondary"
                  style={{ padding: '4px 10px', fontSize: '12px', fontWeight: 700, borderColor: '#fecaca', background: '#fef2f2', color: '#b91c1c' }}
                  onClick={handleExportExpensesPdf}
                >
                  📄 PDF
                </button>
              </div>
            </div>

            {expByCat.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                {expByCat.map(([cat, amt]) => (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => setExpenseCategoryFilter(expenseCategoryFilter === cat ? 'ALL' : cat)}
                    style={{
                      padding: '5px 12px',
                      background: expenseCategoryFilter === cat ? '#fef2f2' : '#fff',
                      border: `1px solid ${expenseCategoryFilter === cat ? '#f87171' : '#e2e8f0'}`,
                      borderRadius: '999px',
                      fontSize: '12px',
                      color: '#334155',
                      cursor: 'pointer'
                    }}
                  >
                    <strong>{cat}:</strong> <span className={blurCls} style={{ color: '#dc2626', fontWeight: 700 }}>{formatInr(amt)}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="crm-billbook-table-container">
              <table className="crm-billbook-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Expense Details</th>
                    <th>Operated By</th>
                    <th>Paid From</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th style={{ textAlign: 'center', width: '70px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '44px', color: '#64748b' }}>
                        <div style={{ fontSize: '30px', marginBottom: '6px' }}>🧾</div>
                        <strong>No expenses logged for this period</strong>
                        <p style={{ fontSize: '12.5px', marginTop: '4px' }}>
                          Click <strong>− Add Expense</strong> to log rent, electricity, staff salary, paper/toner, or any shop payout.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((row) => (
                      <tr key={row.key}>
                        <td><code className="crm-uid-badge">{row.id}</code></td>
                        <td><span className="crm-table-date">{formatDate(row.date)}</span></td>
                        <td><span className="status-pill status-failed">{row.category}</span></td>
                        <td>
                          <strong>{row.title}</strong>
                          {row.remarks && <div style={{ fontSize: '11px', color: '#64748b' }}>{row.remarks}</div>}
                        </td>
                        <td>{row.operatedBy}</td>
                        <td><span className="crm-mode-badge">{row.account}</span></td>
                        <td style={{ textAlign: 'right' }}>
                          <strong className={`text-rose ${blurCls}`}>−{formatInr(row.amount)}</strong>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {row.canDelete && (
                            <button
                              type="button"
                              className="cb-del-mini"
                              onClick={() => handleRemoveExpense(row)}
                              title="Remove expense row"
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
          </div>
        );
      })()}

      {/* ======================================================================
          TAB B: PROFIT & LOSS ANALYTICS (Simplified & Easy to Understand)
          ====================================================================== */}
      {activeTab === 'profit_loss' && (
        <div className="crm-billbook-section pl-section">
          {/* Controls: Synced Period Filter (Day / Monthly / Custom) */}
          <div className="pl-controls-card">
            <div className="pl-mode-switch">
              <button
                type="button"
                className={`pl-switch-btn ${cbFilterMode === 'day' ? 'active' : ''}`}
                onClick={() => setCbFilterMode('day')}
              >
                📅 Day Wise
              </button>
              <button
                type="button"
                className={`pl-switch-btn ${cbFilterMode === 'month' ? 'active' : ''}`}
                onClick={() => setCbFilterMode('month')}
              >
                📆 Month Wise
              </button>
              <button
                type="button"
                className={`pl-switch-btn ${cbFilterMode === 'custom' ? 'active' : ''}`}
                onClick={() => setCbFilterMode('custom')}
              >
                🗓️ Custom
              </button>
            </div>

            <div className="pl-picker-group">
              {cbFilterMode === 'day' && (
                <div className="pl-input-wrap">
                  <label>Date:</label>
                  <input
                    type="date"
                    className="crm-date-input"
                    value={cbDate}
                    onChange={(e) => setCbDate(e.target.value)}
                  />
                </div>
              )}
              {cbFilterMode === 'month' && (
                <div className="pl-input-wrap">
                  <label>Month:</label>
                  <select
                    className="crm-filter-select"
                    value={cbMonth}
                    onChange={(e) => setCbMonth(Number(e.target.value))}
                  >
                    {MONTHS_LIST.filter(m => m.value !== 'ALL').map(m => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                  <select
                    className="crm-filter-select"
                    value={cbYear}
                    onChange={(e) => setCbYear(Number(e.target.value))}
                  >
                    {availableYears.map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              )}
              {cbFilterMode === 'custom' && (
                <div className="pl-input-wrap">
                  <input type="date" className="crm-date-input" value={cbCustomStart} onChange={(e) => setCbCustomStart(e.target.value)} />
                  <span style={{ color: '#94a3b8' }}>to</span>
                  <input type="date" className="crm-date-input" value={cbCustomEnd} onChange={(e) => setCbCustomEnd(e.target.value)} />
                </div>
              )}

              <button
                type="button"
                className="crm-btn-primary"
                style={{ background: '#dc2626', border: 'none', padding: '7px 12px', fontSize: '12.5px' }}
                onClick={() => { setFastEntryMode('out'); setShowFastEntry(true); }}
              >
                − Add Expense
              </button>

              <button
                type="button"
                className="crm-billbook-refresh-btn"
                onClick={() => { fetchCashbook(); fetchProfitLoss(); }}
                title="Refresh Profit & Loss"
              >
                <span>🔄</span> Refresh
              </button>
            </div>
          </div>

          {/* Simple Visual Formula: How Profit & Loss Works */}
          {profitLossData && (() => {
            const s = profitLossData.summary;
            const totalExpVal = Number(s.totalExpenses || 0);
            const hasExp = totalExpVal > 0;
            const isNetProfit = Number(s.netProfit || 0) >= Number(s.netLoss || 0);
            const netAmt = isNetProfit ? Number(s.netProfit || 0) : Number(s.netLoss || 0);
            return (
              <>
                <div
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '12px 16px',
                    marginBottom: '12px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '13.5px', color: '#0f172a' }}>
                    <span><strong>Earned:</strong> <span className={`text-emerald ${blurCls}`} style={{ fontWeight: 800 }}>{formatInr(s.totalIncome)}</span></span>
                    <span style={{ fontWeight: 900, color: '#64748b' }}>−</span>
                    <span>
                      <strong>Expenses:</strong>{' '}
                      <span className={`${hasExp ? 'text-rose' : ''} ${blurCls}`} style={{ fontWeight: 800, color: hasExp ? undefined : '#475569' }}>
                        {formatInr(totalExpVal)}
                      </span>
                    </span>
                    <span style={{ fontWeight: 900, color: '#64748b' }}>=</span>
                    <span
                      style={{
                        padding: '3px 10px',
                        borderRadius: '999px',
                        fontWeight: 800,
                        background: isNetProfit ? '#dcfce7' : '#fee2e2',
                        color: isNetProfit ? '#166534' : '#991b1b'
                      }}
                    >
                      {isNetProfit ? 'Profit: ' : 'Net Loss: '}
                      <span className={blurCls}>{formatInr(netAmt)}</span>
                    </span>
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                    <strong>How it works:</strong> Service Profit (<em>Charged − Portal Fee</em>) + Commission + Bills − Expenses
                  </div>
                </div>

                {/* 3 Clear Equal-Height KPI Cards */}
                <div className="pl-kpi-3-grid">
                  <div className="pl-kpi-card pl-card-income">
                    <span className="pl-kpi-icon">💰</span>
                    <div className="pl-kpi-data">
                      <span className="pl-kpi-label">1. Money Earned (Income)</span>
                      <h3 className={`pl-kpi-val ${blurCls}`}>{formatInr(s.totalIncome)}</h3>
                      <span className="pl-kpi-sub">
                        Service Profit <span className={blurCls}>{formatInr(s.serviceProfit || 0)}</span> • Bills <span className={blurCls}>{formatInr(s.billingRevenue || 0)}</span> • Comm <span className={blurCls}>{formatInr(s.commissionIncome || 0)}</span>
                      </span>
                    </div>
                  </div>

                  <div className="pl-kpi-card pl-card-expenses">
                    <span className="pl-kpi-icon">🧾</span>
                    <div className="pl-kpi-data">
                      <span className="pl-kpi-label">2. Money Spent (Expenses)</span>
                      <h3
                        className={`pl-kpi-val ${hasExp ? 'text-rose' : ''} ${blurCls}`}
                        style={{ color: hasExp ? undefined : '#475569' }}
                      >
                        {formatInr(totalExpVal)}
                      </h3>
                      <span className="pl-kpi-sub">
                        {hasExp ? `${s.expensesCount} entry(s)` : 'No expenses logged'} •{' '}
                        <button
                          type="button"
                          onClick={() => setActiveTab('expenses')}
                          style={{ border: 'none', background: 'none', padding: 0, color: '#ea580c', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
                        >
                          Manage Expenses →
                        </button>
                      </span>
                    </div>
                  </div>

                  <div className={`pl-kpi-card ${isNetProfit ? 'pl-card-profit' : 'pl-card-loss'}`}>
                    <span className="pl-kpi-icon">{isNetProfit ? '✅' : '📉'}</span>
                    <div className="pl-kpi-data">
                      <span className="pl-kpi-label">3. {isNetProfit ? 'Net Profit' : 'Net Loss'}</span>
                      <h3 className={`pl-kpi-val ${isNetProfit ? 'text-emerald' : 'text-rose'} ${blurCls}`}>
                        {isNetProfit ? '+' : '−'}{formatInr(netAmt)}
                      </h3>
                      <span className="pl-kpi-percent">
                        {isNetProfit ? <>Margin: <strong>{s.profitPercentage}%</strong></> : <>Loss: <strong>{s.lossPercentage}%</strong></>}
                      </span>
                    </div>
                  </div>
                </div>
              </>
            );
          })()}

          {/* Graphical Representation: Interactive Donut / Pie Chart */}
          <div className="pl-graph-section">
            <div className="pl-graph-header">
              <h4>
                📊 Graphical Representation — {profitLossData ? profitLossData.periodLabel : 'Selected Period'}
              </h4>
              <p>Income vs Expense breakdown and net financial performance</p>
            </div>

            {loadingPL ? (
              <div style={{ textAlign: 'center', padding: '50px' }}>
                <div className="crm-spinner" />
                <p style={{ marginTop: '10px', color: '#64748b' }}>Calculating Profit &amp; Loss...</p>
              </div>
            ) : !profitLossData || !profitLossData.hasData ? (
              <div className="pl-no-data-card">
                <span style={{ fontSize: '46px', display: 'block', marginBottom: '8px' }}>📊</span>
                <h4>No Data Available</h4>
                <p>
                  No financial transactions, customer bills, or recorded expenses found for{' '}
                  <strong>{profitLossData ? profitLossData.periodLabel : 'this period'}</strong>.
                </p>
              </div>
            ) : (
              <div className="pl-chart-container">
                {/* SVG Donut / Pie Chart */}
                <div className="pl-svg-column">
                  {(() => {
                    const s = profitLossData.summary;
                    const isProfit = s.netProfit >= s.netLoss;

                    const slices = [
                      { label: 'Commission Earnings', value: s.commissionIncome || 0, color: '#7c3aed' },
                      { label: 'Customer Bills Revenue', value: s.billingRevenue || 0, color: '#0284c7' },
                      { label: 'Service Profit (Rate Chart)', value: Math.max(0, s.serviceProfit || 0), color: '#10b981' },
                      { label: 'Business Expenses / Cash-Out', value: s.totalExpenses || 0, color: '#ef4444' }
                    ].filter(sl => sl.value > 0);

                    const totalVal = slices.reduce((acc, sl) => acc + sl.value, 0);
                    if (totalVal <= 0) return null;

                    const cx = 100;
                    const cy = 100;
                    const r = 78;
                    const innerR = 48;
                    let curAngle = 0;

                    return (
                      <div className="pl-chart-box">
                        <svg viewBox="0 0 200 200" className="pl-donut-svg">
                          {slices.map((slice, idx) => {
                            const angle = (slice.value / totalVal) * 360;
                            const startAngle = curAngle;
                            const endAngle = curAngle + angle;
                            curAngle += angle;

                            if (angle >= 359.9) {
                              return (
                                <circle
                                  key={idx}
                                  cx={cx}
                                  cy={cy}
                                  r={(r + innerR) / 2}
                                  fill="transparent"
                                  stroke={slice.color}
                                  strokeWidth={r - innerR}
                                />
                              );
                            }

                            const startRad = (startAngle - 90) * (Math.PI / 180);
                            const endRad = (endAngle - 90) * (Math.PI / 180);

                            const x1 = cx + r * Math.cos(startRad);
                            const y1 = cy + r * Math.sin(startRad);
                            const x2 = cx + r * Math.cos(endRad);
                            const y2 = cy + r * Math.sin(endRad);

                            const x1In = cx + innerR * Math.cos(startRad);
                            const y1In = cy + innerR * Math.sin(startRad);
                            const x2In = cx + innerR * Math.cos(endRad);
                            const y2In = cy + innerR * Math.sin(endRad);

                            const largeArc = angle > 180 ? 1 : 0;
                            const pathData = `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} L ${x2In} ${y2In} A ${innerR} ${innerR} 0 ${largeArc} 0 ${x1In} ${y1In} Z`;

                            return (
                              <path
                                key={idx}
                                d={pathData}
                                fill={slice.color}
                                className="pl-svg-slice"
                              >
                                <title>
                                  {slice.label}: ₹{slice.value.toLocaleString('en-IN')} ({(slice.value / totalVal * 100).toFixed(1)}%)
                                </title>
                              </path>
                            );
                          })}

                          {/* Center Donut Label */}
                          <circle cx={cx} cy={cy} r={innerR - 1} fill="#ffffff" />
                          <text x={cx} y={cy - 6} textAnchor="middle" className="donut-center-title">
                            {isProfit ? 'NET PROFIT' : 'NET LOSS'}
                          </text>
                          <text
                            x={cx}
                            y={cy + 14}
                            textAnchor="middle"
                            className={`donut-center-amount ${isProfit ? 'text-emerald' : 'text-rose'}`}
                          >
                            {isProfit ? `+₹${s.netProfit.toLocaleString('en-IN')}` : `−₹${s.netLoss.toLocaleString('en-IN')}`}
                          </text>
                          <text x={cx} y={cy + 26} textAnchor="middle" className="donut-center-ratio">
                            {isProfit ? `${s.profitPercentage}% margin` : `${s.lossPercentage}% loss`}
                          </text>
                        </svg>

                        <div className="pl-legend-column">
                          <h5 style={{ margin: '0 0 10px 0', fontSize: '13px', color: '#334155' }}>
                            Financial Breakdown:
                          </h5>
                          {slices.map((slice, idx) => (
                            <div key={idx} className="pl-legend-row">
                              <span className="legend-indicator" style={{ background: slice.color }} />
                              <div className="legend-info">
                                <span className="legend-name">{slice.label}</span>
                                <span className="legend-amount">
                                  ₹{slice.value.toLocaleString('en-IN')}{' '}
                                  <small>({((slice.value / totalVal) * 100).toFixed(1)}%)</small>
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Breakdown Tables (Income & Expenses) */}
                <div className="pl-breakdown-column">
                  <div className="pl-items-box">
                    <h5 className="items-box-title text-emerald">
                      💰 Income Entries ({profitLossData.incomeBreakdown.items.length})
                    </h5>
                    {profitLossData.incomeBreakdown.items.length === 0 ? (
                      <p className="no-items-text">No income entries for this period.</p>
                    ) : (
                      <div className="items-list-wrap">
                        {profitLossData.incomeBreakdown.items.map((item, idx) => (
                          <div key={idx} className="breakdown-item-row">
                            <div className="item-title-meta">
                              <span className="item-type-tag">{item.type}</span>
                              <span className="item-title">{item.title}</span>
                              <span className="item-date">{formatDate(item.date)}</span>
                            </div>
                            <span className="item-amount text-emerald">+{formatInr(item.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pl-items-box" style={{ marginTop: '14px' }}>
                    <h5 className="items-box-title text-rose">
                      📉 Recorded Expenses ({profitLossData.expensesBreakdown.items.length})
                    </h5>
                    {profitLossData.expensesBreakdown.items.length === 0 ? (
                      <p className="no-items-text">No expenses recorded for this period.</p>
                    ) : (
                      <div className="items-list-wrap">
                        {profitLossData.expensesBreakdown.items.map((item, idx) => (
                          <div key={idx} className="breakdown-item-row">
                            <div className="item-title-meta">
                              <span className="item-type-tag expense-tag">{item.category}</span>
                              <span className="item-title">{item.title}</span>
                              <span className="item-date">{formatDate(item.date)}</span>
                            </div>
                            <span className="item-amount text-rose">−{formatInr(item.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Merged Monthly Revenue Trend Chart & Table */}
          <div className="crm-chart-card" style={{ marginTop: '18px' }}>
            <div className="crm-chart-header">
              <div className="crm-chart-title-wrap">
                <span className="crm-chart-icon">📈</span>
                <div>
                  <h4>Monthly Revenue Trend</h4>
                  <p>Billing performance across calendar months</p>
                </div>
              </div>
              <span className={`crm-chart-summary-badge ${blurCls}`}>
                Total: {formatInr(filteredMonthlyRecords.reduce((s, m) => s + m.totalRevenue, 0))}
              </span>
            </div>

            {filteredMonthlyRecords.length === 0 ? (
              <div className="crm-chart-empty">
                <span>📉</span>
                <p>No monthly billing data recorded yet.</p>
              </div>
            ) : (
              <div className="crm-chart-bars-container">
                <div className="crm-chart-bars-wrap">
                  {filteredMonthlyRecords.map((m) => {
                    const heightPercent = Math.max(12, Math.round((m.totalRevenue / maxMonthlyRevenue) * 100));
                    return (
                      <div key={m.key} className="crm-chart-col">
                        <div className={`crm-bar-label-top ${blurCls}`}>{formatInr(m.totalRevenue)}</div>
                        <div className="crm-bar-track">
                          <div
                            className="crm-bar-fill"
                            style={{ height: `${heightPercent}%` }}
                            title={`${m.fullLabel}: ${formatInr(m.totalRevenue)} (${m.totalBills} bills, ${m.totalCustomers} clients)`}
                          />
                        </div>
                        <div className="crm-bar-label-bottom">{m.monthLabel}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================================
          TAB 1: CUSTOMER-WISE REVENUE MANAGEMENT
          ====================================================================== */}
      {activeTab === 'customers' && (
        <div className="crm-billbook-section">
          <div className="crm-billbook-toolbar">
            <div className="crm-billbook-search-box">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                placeholder="Search by Customer UID, Name, or Mobile..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
              />
              {customerSearch && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setCustomerSearch('')}
                >
                  ✕
                </button>
              )}
            </div>

            <div className="crm-billbook-toolbar-right">
              <span className="table-count-label">
                Showing <strong>{customers.length}</strong> billed customer(s)
              </span>
            </div>
          </div>

          <div className="crm-billbook-table-container">
            <table className="crm-billbook-table">
              <thead>
                <tr>
                  <th>Customer UID</th>
                  <th>Customer Name</th>
                  <th>Mobile Number</th>
                  <th style={{ textAlign: 'center' }}>Total Works</th>
                  <th style={{ textAlign: 'center' }}>Total Bills</th>
                  <th style={{ textAlign: 'right' }}>Total Revenue</th>
                  <th style={{ textAlign: 'center' }}>Last Work Date</th>
                  <th style={{ textAlign: 'center', width: '130px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingCustomers ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      <div className="crm-spinner" />
                      <p style={{ marginTop: '10px' }}>Loading customer revenue records...</p>
                    </td>
                  </tr>
                ) : customers.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '48px', color: '#64748b' }}>
                      <div style={{ fontSize: '32px', marginBottom: '8px' }}>👥</div>
                      <strong>No customer billing records found.</strong>
                      <p style={{ fontSize: '12.5px', marginTop: '4px' }}>
                        When bills are generated in Customer Management, customer business metrics appear here automatically.
                      </p>
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.customerUid}>
                      <td>
                        <div className="crm-uid-cell">
                          <code className="crm-uid-badge">{c.customerUid}</code>
                          <button
                            type="button"
                            className="crm-copy-btn"
                            title="Copy UID"
                            onClick={(e) => handleCopyText(c.customerUid, 'Customer UID', e)}
                          >
                            📋
                          </button>
                        </div>
                      </td>
                      <td>
                        <strong className="crm-cust-name-text">{c.customerName || '—'}</strong>
                      </td>
                      <td>
                        <span className="crm-phone-text">📞 {c.mobileNumber || '—'}</span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="crm-works-pill">{c.totalWorks || 0}</span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="crm-bills-pill">{c.totalBills || 0}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <strong className="crm-revenue-badge">{formatInr(c.totalRevenue)}</strong>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="crm-date-text">{formatDate(c.lastWorkDate)}</span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className="crm-view-detail-btn"
                          onClick={() => handleOpenCustomerDetail(c.customerUid)}
                        >
                          👁️ View Details
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================================
          TAB 2: MONTHLY REVENUE ANALYSIS & VISUAL CHART
          ====================================================================== */}
      {activeTab === 'monthly' && (
        <div className="crm-billbook-section">
          {/* Month/Year Filter Bar */}
          <div className="crm-monthly-filter-bar">
            <div className="crm-filter-group">
              <label>Filter Year:</label>
              <select
                value={filterYear}
                onChange={(e) => setFilterYear(e.target.value)}
                className="crm-select-control"
              >
                <option value="ALL">All Years</option>
                {availableYears.map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div className="crm-filter-group">
              <label>Filter Month:</label>
              <select
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="crm-select-control"
              >
                {MONTHS_LIST.map(m => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>

            {(filterYear !== 'ALL' || filterMonth !== 'ALL') && (
              <button
                type="button"
                className="crm-reset-filter-btn"
                onClick={() => {
                  setFilterYear('ALL');
                  setFilterMonth('ALL');
                }}
              >
                Reset Filters
              </button>
            )}
          </div>

          {/* Revenue Trend Visual Chart */}
          <div className="crm-chart-card">
            <div className="crm-chart-header">
              <div className="crm-chart-title-wrap">
                <span className="crm-chart-icon">📊</span>
                <div>
                  <h4>Monthly Revenue Trend</h4>
                  <p>Visual representation of billing performance across calendar months</p>
                </div>
              </div>
              <span className="crm-chart-summary-badge">
                Total Shown: {formatInr(filteredMonthlyRecords.reduce((s, m) => s + m.totalRevenue, 0))}
              </span>
            </div>

            {filteredMonthlyRecords.length === 0 ? (
              <div className="crm-chart-empty">
                <span>📉</span>
                <p>No billing data recorded for the selected period.</p>
              </div>
            ) : (
              <div className="crm-chart-bars-container">
                <div className="crm-chart-bars-wrap">
                  {filteredMonthlyRecords.map((m) => {
                    const heightPercent = Math.max(12, Math.round((m.totalRevenue / maxMonthlyRevenue) * 100));
                    return (
                      <div key={m.key} className="crm-chart-col">
                        <div className="crm-bar-label-top">{formatInr(m.totalRevenue)}</div>
                        <div className="crm-bar-track">
                          <div
                            className="crm-bar-fill"
                            style={{ height: `${heightPercent}%` }}
                            title={`${m.fullLabel}: ${formatInr(m.totalRevenue)} (${m.totalBills} bills, ${m.totalCustomers} clients)`}
                          >
                            <div className="crm-bar-tooltip">
                              <strong>{m.fullLabel}</strong>
                              <div>Revenue: {formatInr(m.totalRevenue)}</div>
                              <div>Bills: {m.totalBills} | Clients: {m.totalCustomers}</div>
                            </div>
                          </div>
                        </div>
                        <div className="crm-bar-label-bottom">{m.monthLabel}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Monthly Data Table */}
          <div className="crm-billbook-table-container" style={{ marginTop: '20px' }}>
            <table className="crm-billbook-table">
              <thead>
                <tr>
                  <th>Month & Year</th>
                  <th style={{ textAlign: 'center' }}>Number of Bills</th>
                  <th style={{ textAlign: 'center' }}>Number of Customers</th>
                  <th style={{ textAlign: 'right' }}>Total Revenue</th>
                  <th style={{ textAlign: 'right' }}>Average Bill Size</th>
                </tr>
              </thead>
              <tbody>
                {filteredMonthlyRecords.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                      No monthly records found.
                    </td>
                  </tr>
                ) : (
                  filteredMonthlyRecords.map((m) => (
                    <tr key={m.key}>
                      <td>
                        <strong className="crm-month-title">{m.fullLabel}</strong>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="crm-bills-pill">{m.totalBills}</span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="crm-works-pill">{m.totalCustomers}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <strong className="crm-revenue-badge">{formatInr(m.totalRevenue)}</strong>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ fontWeight: 600, color: '#475569' }}>
                          {formatInr(m.averageBill)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================================
          TAB 3: ALL BILLS DIRECTORY
          ====================================================================== */}
      {activeTab === 'bills' && (
        <div className="crm-billbook-section">
          {/* Search & Comprehensive Filters */}
          <div className="crm-bill-filter-grid">
            <div className="crm-bill-search-box">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                placeholder="Search Bill No, Customer, UID, or Work..."
                value={billSearch}
                onChange={(e) => setBillSearch(e.target.value)}
              />
              {billSearch && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setBillSearch('')}
                >
                  ✕
                </button>
              )}
            </div>

            <div className="crm-filter-group">
              <select
                value={filterYear}
                onChange={(e) => setFilterYear(e.target.value)}
                className="crm-select-control"
              >
                <option value="ALL">All Years</option>
                {availableYears.map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div className="crm-filter-group">
              <select
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="crm-select-control"
              >
                {MONTHS_LIST.map(m => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>

            <div className="crm-date-range-group">
              <input
                type="date"
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
                title="From Date"
                className="crm-date-control"
              />
              <span style={{ color: '#94a3b8' }}>to</span>
              <input
                type="date"
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
                title="To Date"
                className="crm-date-control"
              />
            </div>

            {(billSearch || filterYear !== 'ALL' || filterMonth !== 'ALL' || filterStartDate || filterEndDate) && (
              <button
                type="button"
                className="crm-reset-filter-btn"
                onClick={handleResetBillFilters}
              >
                Reset
              </button>
            )}
          </div>

          <div className="crm-billbook-results-summary">
            <span>
              Showing <strong>{bills.length}</strong> bill(s) | Total Billed Amount:{' '}
              <strong style={{ color: '#16a34a' }}>
                {formatInr(bills.reduce((s, b) => s + (Number(b.amount) || 0), 0))}
              </strong>
            </span>
          </div>

          <div className="crm-billbook-table-container">
            <table className="crm-billbook-table">
              <thead>
                <tr>
                  <th>Bill Number</th>
                  <th>Bill Date</th>
                  <th>Customer UID</th>
                  <th>Customer Name</th>
                  <th>Work Description</th>
                  <th style={{ textAlign: 'right' }}>Bill Amount</th>
                  <th style={{ textAlign: 'center' }}>Bill Status</th>
                  <th style={{ textAlign: 'center', width: '170px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingBills ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      <div className="crm-spinner" />
                      <p style={{ marginTop: '10px' }}>Loading billing records...</p>
                    </td>
                  </tr>
                ) : bills.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '48px', color: '#64748b' }}>
                      <div style={{ fontSize: '32px', marginBottom: '8px' }}>🧾</div>
                      <strong>No bills matched your criteria.</strong>
                      <p style={{ fontSize: '12.5px', marginTop: '4px' }}>
                        Try adjusting your filters or date range.
                      </p>
                    </td>
                  </tr>
                ) : (
                  bills.map((b) => (
                    <tr key={b.billNumber}>
                      <td>
                        <div className="crm-uid-cell">
                          <code className="crm-bill-num-badge">{b.billNumber}</code>
                          <button
                            type="button"
                            className="crm-copy-btn"
                            title="Copy Bill Number"
                            onClick={(e) => handleCopyText(b.billNumber, 'Bill Number', e)}
                          >
                            📋
                          </button>
                        </div>
                        {b.createdByRole && (
                          <div style={{ marginTop: '3px', fontSize: '10.5px' }}>
                            {b.createdByRole === 'employee' ? (
                              <span style={{ color: '#4f46e5', fontWeight: 600 }}>👤 {b.createdByName || b.createdByUid}</span>
                            ) : (
                              <span style={{ color: '#059669', fontWeight: 600 }}>👑 Retailer</span>
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="crm-date-text">{formatDateTime(b.billDate)}</span>
                      </td>
                      <td>
                        <code className="crm-uid-badge">{b.customerUid}</code>
                      </td>
                      <td>
                        <strong className="crm-cust-name-text">{b.customerName || '—'}</strong>
                      </td>
                      <td>
                        <span className="crm-work-desc-text" title={b.workDescription}>
                          {b.workDescription}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <strong className="crm-revenue-badge">{formatInr(b.amount)}</strong>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="crm-status-paid-pill">✓ Paid</span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div className="crm-bill-action-group">
                          <button
                            type="button"
                            className="crm-btn-view-bill"
                            onClick={() => handleViewPdf(b.billNumber)}
                            title="View Official Bill"
                          >
                            👁️ View
                          </button>
                          <button
                            type="button"
                            className="crm-btn-dl-bill"
                            onClick={(e) => handleDownloadPdf(b.billNumber, e)}
                            title="Download PDF Invoice"
                          >
                            ⬇️ PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL 1: INDIVIDUAL CUSTOMER REVENUE DETAILS & BILLING HISTORY
          ====================================================================== */}
      {selectedCustomerUid && (
        <div className="crm-modal-overlay" onClick={handleCloseCustomerDetail}>
          <div className="crm-modal-dialog wide" onClick={(e) => e.stopPropagation()}>
            <div className="crm-dialog-header">
              <div className="crm-dialog-title-wrap">
                <span className="crm-dialog-icon">👤</span>
                <div>
                  <h3>Customer Revenue & Billing Profile</h3>
                  <p>Comprehensive ledger, earnings, and historical invoices for UID: {selectedCustomerUid}</p>
                </div>
              </div>
              <button
                type="button"
                className="crm-dialog-close"
                onClick={handleCloseCustomerDetail}
              >
                ✕
              </button>
            </div>

            <div className="crm-dialog-body" style={{ maxHeight: '78vh', overflowY: 'auto' }}>
              {loadingDetail || !customerDetail ? (
                <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                  <div className="crm-spinner" />
                  <p style={{ marginTop: '10px' }}>Loading customer revenue profile...</p>
                </div>
              ) : (
                <>
                  {/* Customer Information Card */}
                  <div className="crm-cust-detail-card">
                    <div className="crm-cust-detail-header">
                      <div className="cust-identity-row">
                        <span className="cust-avatar-icon">👤</span>
                        <div>
                          <h3 className="cust-full-name">{customerDetail.customerName}</h3>
                          <div className="cust-uid-row">
                            <span className="uid-label">Customer UID:</span>
                            <code className="uid-code">{customerDetail.customerUid}</code>
                            <button
                              type="button"
                              className="crm-copy-btn"
                              onClick={(e) => handleCopyText(customerDetail.customerUid, 'Customer UID', e)}
                              title="Copy UID"
                            >
                              📋
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="cust-revenue-hero">
                        <span className="hero-label">Total Revenue</span>
                        <h2 className="hero-amount">{formatInr(customerDetail.totalRevenue)}</h2>
                        <span className="hero-sub">{customerDetail.totalBills} bill(s) paid</span>
                      </div>
                    </div>

                    <div className="crm-cust-meta-grid">
                      <div className="meta-item">
                        <span className="meta-lbl">Mobile Number:</span>
                        <span className="meta-val">📞 {customerDetail.mobileNumber || '—'}</span>
                      </div>
                      <div className="meta-item">
                        <span className="meta-lbl">Email Address:</span>
                        <span className="meta-val">✉️ {customerDetail.email || '—'}</span>
                      </div>
                      <div className="meta-item">
                        <span className="meta-lbl">Total Completed Works:</span>
                        <span className="meta-val">🛠️ {customerDetail.totalWorks}</span>
                      </div>
                      <div className="meta-item">
                        <span className="meta-lbl">Total Issued Bills:</span>
                        <span className="meta-val">🧾 {customerDetail.totalBills}</span>
                      </div>
                      <div className="meta-item">
                        <span className="meta-lbl">First Bill Date:</span>
                        <span className="meta-val">{formatDate(customerDetail.firstBillDate)}</span>
                      </div>
                      <div className="meta-item">
                        <span className="meta-lbl">Latest Bill Date:</span>
                        <span className="meta-val">{formatDate(customerDetail.latestBillDate)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Customer Billing History Table */}
                  <div className="crm-history-section">
                    <div className="crm-history-header">
                      <h4>Billing History ({customerDetailBills.length})</h4>
                      <span className="crm-history-sub">
                        Showing actual historical records issued from Customer Management.
                      </span>
                    </div>

                    <div className="crm-table-scroll">
                      <table className="crm-billbook-table">
                        <thead>
                          <tr>
                            <th>Bill Number</th>
                            <th>Bill Date</th>
                            <th>Work Description</th>
                            <th style={{ textAlign: 'right' }}>Work Amount</th>
                            <th style={{ textAlign: 'center' }}>Bill Status</th>
                            <th style={{ textAlign: 'center', width: '160px' }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {customerDetailBills.length === 0 ? (
                            <tr>
                              <td colSpan="6" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                                No historical bills found for this customer.
                              </td>
                            </tr>
                          ) : (
                            customerDetailBills.map((b) => (
                              <tr key={b.billNumber}>
                                <td>
                                  <div className="crm-uid-cell">
                                    <code className="crm-bill-num-badge">{b.billNumber}</code>
                                    <button
                                      type="button"
                                      className="crm-copy-btn"
                                      title="Copy Bill Number"
                                      onClick={(e) => handleCopyText(b.billNumber, 'Bill Number', e)}
                                    >
                                      📋
                                    </button>
                                  </div>
                                </td>
                                <td>
                                  <span className="crm-date-text">{formatDateTime(b.billDate)}</span>
                                </td>
                                <td>
                                  <span className="crm-work-desc-text">{b.workDescription}</span>
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  <strong className="crm-revenue-badge">{formatInr(b.amount)}</strong>
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <span className="crm-status-paid-pill">✓ Paid</span>
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  <div className="crm-bill-action-group">
                                    <button
                                      type="button"
                                      className="crm-btn-view-bill"
                                      onClick={() => handleViewPdf(b.billNumber)}
                                    >
                                      👁️ View Bill
                                    </button>
                                    <button
                                      type="button"
                                      className="crm-btn-dl-bill"
                                      onClick={(e) => handleDownloadPdf(b.billNumber, e)}
                                    >
                                      ⬇️ PDF
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="crm-dialog-footer">
              <button
                type="button"
                className="crm-btn-primary"
                onClick={handleCloseCustomerDetail}
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL: VIEW FINANCIAL TRANSACTION DETAILS (My Bill Book View)
          ====================================================================== */}
      {selectedTxnModal && (
        <div className="crm-modal-overlay" onClick={() => setSelectedTxnModal(null)}>
          <div className="crm-modal-dialog" style={{ maxWidth: '580px' }} onClick={(e) => e.stopPropagation()}>
            <div className="crm-dialog-header">
              <div className="crm-dialog-title-wrap">
                <span className="crm-dialog-icon">💸</span>
                <div>
                  <h3>Transaction Entry — {selectedTxnModal.transactionId}</h3>
                  <p>Synchronized from Money Transaction Module</p>
                </div>
              </div>
              <button
                type="button"
                className="crm-dialog-close"
                onClick={() => setSelectedTxnModal(null)}
              >
                ✕
              </button>
            </div>

            <div className="crm-dialog-body">
              <div className="crm-txn-detail-sheet">
                <div className="sheet-row">
                  <span className="s-label">Transaction ID:</span>
                  <span className="s-val mono">{selectedTxnModal.transactionId}</span>
                </div>
                <div className="sheet-row">
                  <span className="s-label">Date & Time:</span>
                  <span className="s-val">{formatDateTime(selectedTxnModal.date)}</span>
                </div>
                <div className="sheet-row">
                  <span className="s-label">Customer Name:</span>
                  <span className="s-val">{selectedTxnModal.customerName}</span>
                </div>
                <div className="sheet-row">
                  <span className="s-label">Mobile Number:</span>
                  <span className="s-val">📱 {selectedTxnModal.mobileNumber}</span>
                </div>
                {selectedTxnModal.customerUid && selectedTxnModal.customerUid !== '—' && (
                  <div className="sheet-row">
                    <span className="s-label">Customer UID:</span>
                    <span className="s-val mono">{selectedTxnModal.customerUid}</span>
                  </div>
                )}
                <div className="sheet-divider" />

                <div className="sheet-row highlight-green">
                  <span className="s-label">Cash Received:</span>
                  <span className="s-val bold">{formatInr(selectedTxnModal.cashReceived)}</span>
                </div>

                <div className="sheet-row highlight-purple">
                  <span className="s-label">Retailer Commission:</span>
                  <span className="s-val bold">+{formatInr(selectedTxnModal.commission)}</span>
                </div>

                <div className="sheet-row highlight-blue">
                  <span className="s-label">Amount Debited (Bank Out):</span>
                  <span className="s-val bold">{formatInr(selectedTxnModal.amountDebited)}</span>
                </div>

                <div className="sheet-row">
                  <span className="s-label">Net Transfer Amount:</span>
                  <span className="s-val bold">{formatInr(selectedTxnModal.netAmount)}</span>
                </div>
                <div className="sheet-divider" />

                <div className="sheet-row">
                  <span className="s-label">Settlement Bank:</span>
                  <span className="s-val">{selectedTxnModal.bankName}</span>
                </div>
                <div className="sheet-row">
                  <span className="s-label">Payment Mode:</span>
                  <span className="s-val">{selectedTxnModal.paymentMode}</span>
                </div>
                <div className="sheet-row">
                  <span className="s-label">Status:</span>
                  <span className={`status-pill status-${(selectedTxnModal.transactionStatus || 'successful').toLowerCase()}`}>
                    {selectedTxnModal.transactionStatus}
                  </span>
                </div>
                <div className="sheet-row">
                  <span className="s-label">Reference / UTR:</span>
                  <span className="s-val mono">{selectedTxnModal.referenceNumber || '—'}</span>
                </div>
                <div className="sheet-row">
                  <span className="s-label">Created By:</span>
                  <span className="s-val bold" style={{ color: selectedTxnModal.createdByRole === 'employee' ? '#4f46e5' : '#059669' }}>
                    {selectedTxnModal.createdByRole === 'employee'
                      ? `👤 ${selectedTxnModal.createdByName || selectedTxnModal.createdByUid || 'Employee'}`
                      : '👑 Retailer'}
                  </span>
                </div>
                {selectedTxnModal.remarks && (
                  <div className="sheet-row">
                    <span className="s-label">Remarks:</span>
                    <span className="s-val">{selectedTxnModal.remarks}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="crm-dialog-footer">
              <button
                type="button"
                className="crm-btn-primary"
                onClick={() => setSelectedTxnModal(null)}
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL 2: INLINE PDF BILL PREVIEW MODAL
          ====================================================================== */}
      {previewPdfUrl && (
        <div className="crm-modal-overlay" onClick={() => setPreviewPdfUrl(null)}>
          <div className="crm-modal-dialog preview-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="crm-dialog-header">
              <div className="crm-dialog-title-wrap">
                <span className="crm-dialog-icon">🧾</span>
                <div>
                  <h3>Official Bill Preview — {previewBillNumber}</h3>
                  <p>Preserved PDF Invoice Record</p>
                </div>
              </div>
              <div className="crm-preview-header-actions">
                <button
                  type="button"
                  className="crm-btn-dl-bill"
                  onClick={() => handleDownloadPdf(previewBillNumber)}
                >
                  ⬇️ Download PDF
                </button>
                <button
                  type="button"
                  className="crm-dialog-close"
                  onClick={() => setPreviewPdfUrl(null)}
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="crm-dialog-body preview-body" style={{ padding: 0 }}>
              <iframe
                src={previewPdfUrl}
                title={`Bill-${previewBillNumber}`}
                className="crm-pdf-iframe"
              />
            </div>

            <div className="crm-dialog-footer">
              <button
                type="button"
                className="crm-btn-secondary"
                onClick={() => setPreviewPdfUrl(null)}
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL 3: FAST ENTRY MODAL
          ====================================================================== */}
      <BillingQuickEntryModal
        isOpen={showFastEntry && isActiveTab}
        initialDirection={fastEntryMode}
        onClose={() => setShowFastEntry(false)}
        onSaved={async () => {
          await Promise.all([fetchCashbook(), fetchProfitLoss(), fetchCustomers(), fetchFinancialTransactions()]);
        }}
        retailerId={activeRetailerId}
        categories={billingCategories}
        rateChart={rateChart}
        accounts={cashbookData?.accounts || []}
        customFields={billingConfig?.customFields || []}
        operators={billingOperators}
        defaultCustomerLabel={billingConfig?.defaultCustomerName || 'As a Customer'}
      />

      {/* ======================================================================
          MODAL 4: PRINTABLE NON-GST BILL BOOK (MB Mitra One Template)
          ====================================================================== */}
      <BillInvoiceModal
        isOpen={Boolean(invoiceModalEntry)}
        entry={invoiceModalEntry}
        retailerId={activeRetailerId}
        onClose={() => setInvoiceModalEntry(null)}
        onUpdated={async (updatedEntry) => {
          setInvoiceModalEntry(updatedEntry);
          await Promise.all([fetchCashbook(), fetchProfitLoss(), fetchCustomers(), fetchFinancialTransactions()]);
        }}
        onOpenLegacyPdf={(billNo) => {
          setInvoiceModalEntry(null);
          handleViewPdf(billNo);
        }}
      />
    </div>
  );
}
