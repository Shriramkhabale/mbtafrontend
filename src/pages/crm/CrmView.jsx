import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { apiFetch } from '../../utils/apiClient';
import { hasUserAccess, getStoredUserPermissions } from '../../utils/userPermissions';
import CustomerManagementView from './CustomerManagementView';
import MyBillBookView from './MyBillBookView';
import BankAccountDetailsView from './BankAccountDetailsView';
import MoneyTransactionView from './MoneyTransactionView';
import TaskManagementView from './TaskManagementView';
import EnquiryView from './EnquiryView';
import './CrmView.css';

// Fallback initial cards if network is delayed
const FALLBACK_CRM_CARDS = [
  {
    _id: 'task_fallback',
    cardId: 'task',
    title: 'Task & Pending Work',
    subtitle: 'Track daily tasks, pending customer work, statuses, and staff assignments.',
    icon: '📋',
    badge: 'Tasks',
    color: '#3b82f6',
    url: '/crm/task',
    isActive: true,
    order: 0
  },
  {
    _id: 'bill_fallback',
    cardId: 'my_bill_book',
    title: 'My Bill Book',
    subtitle: 'Digital billing, invoice records, and ledger management.',
    icon: '📖',
    badge: 'Billing',
    color: '#10b981',
    url: '/crm/my-bill-book',
    isActive: true,
    order: 2
  },
  {
    _id: 'cust_fallback',
    cardId: 'customer_management',
    title: 'Customer Management',
    subtitle: 'Customer directory, contact details, and client profiles.',
    icon: '👥',
    badge: 'Clients',
    color: '#8b5cf6',
    url: '/crm/customer-management',
    isActive: true,
    order: 3
  },
  {
    _id: 'bank_fallback',
    cardId: 'bank_account_details',
    title: 'Bank Account Details',
    subtitle: 'Manage bank accounts and account information.',
    icon: '🏦',
    badge: 'Banking',
    color: '#0284c7',
    url: '/crm/bank-accounts',
    isActive: true,
    order: 4
  },
  {
    _id: 'money_fallback',
    cardId: 'money_transaction',
    title: 'Money Transaction',
    subtitle: 'Manage cash, online payments, commissions, and financial transactions.',
    icon: '💸',
    badge: 'Transactions',
    color: '#059669',
    url: '/crm/money-transactions',
    isActive: true,
    order: 5
  },
  {
    _id: 'enquiry_fallback',
    cardId: 'enquiry',
    title: 'Enquiry & Leads',
    subtitle: 'Capture walk-in enquiries, track follow-ups, and convert leads to Tasks or Billing.',
    icon: '💬',
    badge: 'Leads',
    color: '#0d9488',
    url: '/crm/enquiry',
    isActive: true,
    order: 7
  }
];

export default function CrmView({
  theme = 'light',
  user,
  currentUser = user,
  walletBalance,
  onBalanceUpdate,
  onClose,
  userPermissions
}) {
  const [cards, setCards] = useState(FALLBACK_CRM_CARDS);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCard, setSelectedCard] = useState(null);
  const [blurOverview, setBlurOverview] = useState(() => {
    try {
      return localStorage.getItem('crm_billing_blur_balances') === 'true';
    } catch {
      return false;
    }
  });
  const [overview, setOverview] = useState({
    loading: true,
    todayRevenue: 0,
    todayProfit: 0,
    cashBalance: 0,
    onlineBalance: 0,
    totalRemaining: 0,
    pendingTasks: 0,
    overdueTasks: 0,
    openEnquiries: 0,
    dueFollowUps: 0,
    totalCustomers: 0
  });

  const activeRetailerId = useMemo(() => {
    if (typeof currentUser === 'string' && currentUser.trim() && currentUser.trim().toLowerCase() !== 'user' && currentUser.trim().toLowerCase() !== 'admin') {
      return currentUser.includes('-EMP') ? currentUser.split('-EMP')[0].trim() : currentUser.trim();
    }
    if (currentUser && typeof currentUser === 'object') {
      const id = currentUser.retailerId || currentUser.userId || currentUser.userUid || currentUser.customId;
      if (id && String(id).trim() && String(id).trim().toLowerCase() !== 'user') return String(id).trim();
    }
    const cur = localStorage.getItem('currentUser');
    if (cur && cur.trim() && cur.trim().toLowerCase() !== 'user' && cur.trim().toLowerCase() !== 'admin') {
      return cur.includes('-EMP') ? cur.split('-EMP')[0].trim() : cur.trim();
    }
    try {
      const stored = JSON.parse(localStorage.getItem('user') || '{}');
      const id = stored.retailerId || stored.userId || stored.userUid || stored.customId;
      if (id && String(id).trim()) return String(id).trim();
    } catch (_) {}
    return 'MBTAR000010101';
  }, [currentUser]);
  const [activeSubView, setActiveSubView] = useState(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      const perms = getStoredUserPermissions();
      if ((path.includes('task') || path.includes('pending')) && (hasUserAccess(perms, 'crm.task.access') || hasUserAccess(perms, 'crm.pending.access'))) return 'task';
      if (path.includes('customer') && hasUserAccess(perms, 'crm.customer.access')) return 'customer_management';
      if (path.includes('bill') && hasUserAccess(perms, 'crm.billbook.access')) return 'my_bill_book';
      if (path.includes('bank') && hasUserAccess(perms, 'crm.bank.access')) return 'bank_account_details';
      if ((path.includes('money') || path.includes('transaction')) && hasUserAccess(perms, 'crm.money.access')) return 'money_transaction';
      if (path.includes('enquir')) return 'enquiry';
    }
    return null;
  });
  // Keep Task, Bill Book, and Enquiry tabs mounted once opened so user can switch simultaneously without losing state
  const [openedTabs, setOpenedTabs] = useState(() => new Set());
  const [quickTriggers, setQuickTriggers] = useState({ task: 0, my_bill_book: 0, enquiry: 0 });

  const openQuickFeature = (tabKey) => {
    setActiveSubView(tabKey);
    setQuickTriggers((prev) => ({ ...prev, [tabKey]: prev[tabKey] + 1 }));
  };

  useEffect(() => {
    if (['task', 'my_bill_book', 'enquiry'].includes(activeSubView)) {
      setOpenedTabs((prev) => {
        if (prev.has(activeSubView)) return prev;
        const next = new Set(prev);
        next.add(activeSubView);
        return next;
      });
    }
  }, [activeSubView]);

  // Fetch dynamic cards from backend API
  const fetchCrmCards = async () => {
    try {
      const res = await apiFetch('/api/crm/cards');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          // Consolidate duplicate Pending Work & Enquiry cards so every module appears ONCE cleanly
          const cleaned = data
            .filter((c) => {
              const cid = (c.cardId || '').trim().toLowerCase();
              const title = (c.title || '').trim().toLowerCase();
              if (cid === 'pending_work' || title.includes('pending work')) return false;
              if (title === 'enquiry' || title === 'enqury' || title === 'enq' || (cid.includes('enq') && title !== 'enquiry & leads')) return false;
              return true;
            })
            .map((c) => {
              const cid = (c.cardId || '').trim().toLowerCase();
              const title = (c.title || '').trim().toLowerCase();
              if (cid === 'task' || title === 'task') {
                return {
                  ...c,
                  title: 'Task & Pending Work',
                  subtitle: 'Track daily tasks, pending customer work, statuses, and staff assignments.'
                };
              }
              if (cid.includes('enq') || title.includes('enquir')) {
                return {
                  ...c,
                  cardId: 'enquiry',
                  title: 'Enquiry & Leads',
                  icon: '💬',
                  badge: 'Leads',
                  color: '#0d9488',
                  subtitle: 'Capture walk-in enquiries, track follow-ups, and convert leads to Tasks or Billing.'
                };
              }
              return c;
            });
          // Deduplicate by cardId/title
          const seenEnq = new Set();
          const deduped = cleaned.filter((c) => {
            const isEnq = (c.cardId || '').trim().toLowerCase().includes('enq') || (c.title || '').trim().toLowerCase().includes('enquir');
            if (isEnq) {
              if (seenEnq.has('enquiry')) return false;
              seenEnq.add('enquiry');
            }
            return true;
          });
          if (!seenEnq.has('enquiry')) {
            deduped.push(FALLBACK_CRM_CARDS.find((c) => c.cardId === 'enquiry'));
          }
          setCards(deduped);
        }
      }
    } catch (err) {
      console.warn('Using fallback CRM cards:', err.message);
    } finally {
      setLoading(false);
    }
  };

  // Fetch live overall CRM snapshot so user sees key numbers immediately without opening cards
  const fetchOverview = async () => {
    try {
      const hdrs = { 'x-retailer-id': activeRetailerId, 'x-user-id': activeRetailerId };
      const todayIso = new Date().toISOString().split('T')[0];
      const [cbRes, taskRes, enqRes, custRes] = await Promise.allSettled([
        apiFetch(`/api/crm/billing/cashbook?retailerId=${encodeURIComponent(activeRetailerId)}&mode=day&date=${todayIso}`, { headers: hdrs }).then(r => r.json()),
        apiFetch(`/api/crm/tasks/stats?retailerId=${encodeURIComponent(activeRetailerId)}`, { headers: hdrs }).then(r => r.json()),
        apiFetch(`/api/crm/enquiries/summary?retailerId=${encodeURIComponent(activeRetailerId)}`, { headers: hdrs }).then(r => r.json()),
        apiFetch(`/api/crm/billbook/customers?retailerId=${encodeURIComponent(activeRetailerId)}`, { headers: hdrs }).then(r => r.json())
      ]);

      const cb = cbRes.status === 'fulfilled' && cbRes.value?.success ? cbRes.value : null;
      const tk = taskRes.status === 'fulfilled' && taskRes.value?.success ? taskRes.value : null;
      const eq = enqRes.status === 'fulfilled' && enqRes.value?.success ? enqRes.value : null;
      const cs = custRes.status === 'fulfilled' && custRes.value?.success ? custRes.value : null;

      setOverview({
        loading: false,
        todayRevenue: Number(cb?.today?.revenue || 0),
        todayProfit: Number(cb?.today?.profit || 0),
        cashBalance: Number(cb?.cashDrawer?.remainingCashBalance || 0),
        onlineBalance: Number(cb?.totals?.totalOnlineBalance || 0),
        totalRemaining: Number(cb?.totals?.totalLiquidBalance || 0),
        pendingTasks: Number(tk?.summary?.pendingTasks ?? tk?.stats?.pending ?? 0),
        overdueTasks: Number(tk?.summary?.overdueTasks ?? tk?.stats?.overdue ?? 0),
        openEnquiries: Number((eq?.summary?.newCount || 0) + (eq?.summary?.followUpCount || 0)),
        dueFollowUps: Number(eq?.summary?.dueFollowUps || 0),
        totalCustomers: Number(cs?.totalCount ?? (cs?.customers || []).length ?? 0)
      });
    } catch {
      setOverview((prev) => ({ ...prev, loading: false }));
    }
  };

  useEffect(() => {
    fetchCrmCards();
  }, []);

  useEffect(() => {
    if (!activeSubView) {
      fetchOverview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubView, activeRetailerId]);

  const toggleBlurOverview = () => {
    setBlurOverview((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('crm_billing_blur_balances', String(next));
      } catch (_) {}
      return next;
    });
  };

  const fmtInr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

  const effectivePermissions = useMemo(() => {
    return userPermissions || getStoredUserPermissions();
  }, [userPermissions]);

  // Filter only active cards (configured in Admin Panel) that user has permission to see, and search matches
  const activeCards = useMemo(() => {
    return cards
      .filter((card) => {
        const cid = (card.cardId || '').toLowerCase();
        const ctitle = (card.title || '').toLowerCase();
        return cid !== 'employee_management' && !ctitle.includes('employee');
      })
      .filter((card) => card.isActive !== false)
      .filter((card) => {
        const cid = (card.cardId || '').toLowerCase();
        const ctitle = (card.title || '').toLowerCase();

        if (cid === 'task' || ctitle.includes('task')) {
          return hasUserAccess(effectivePermissions, 'crm.task.access') || hasUserAccess(effectivePermissions, 'crm.pending.access');
        }
        if (cid === 'pending_work' || ctitle.includes('pending')) {
          return hasUserAccess(effectivePermissions, 'crm.pending.access');
        }
        if (cid === 'my_bill_book' || ctitle.includes('bill')) {
          return hasUserAccess(effectivePermissions, 'crm.billbook.access');
        }
        if (cid === 'customer_management' || ctitle.includes('customer')) {
          return hasUserAccess(effectivePermissions, 'crm.customer.access');
        }
        if (cid === 'bank_account_details' || ctitle.includes('bank')) {
          return hasUserAccess(effectivePermissions, 'crm.bank.access');
        }
        if (cid === 'money_transaction' || ctitle.includes('money') || ctitle.includes('transaction')) {
          return hasUserAccess(effectivePermissions, 'crm.money.access');
        }
        return true;
      })
      .filter((card) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          (card.title || '').toLowerCase().includes(q) ||
          (card.subtitle || '').toLowerCase().includes(q) ||
          (card.badge || '').toLowerCase().includes(q)
        );
      });
  }, [cards, searchQuery, effectivePermissions]);

  const openModuleNormally = (tabKey) => {
    setQuickTriggers((prev) => ({ ...prev, [tabKey]: 0 }));
    setOpenedTabs((prev) => {
      if (!prev.has(tabKey)) return prev;
      const next = new Set(prev);
      next.delete(tabKey);
      return next;
    });
    setActiveSubView(tabKey);
  };

  const handleCardClick = (card) => {
    const cid = (card.cardId || '').toLowerCase();
    const ctitle = (card.title || '').toLowerCase();

    if (cid === 'task' || ctitle.includes('task') || cid === 'pending_work' || ctitle.includes('pending')) {
      if (!hasUserAccess(effectivePermissions, 'crm.task.access') && !hasUserAccess(effectivePermissions, 'crm.pending.access')) return;
      openModuleNormally('task');
      return;
    }
    if (cid === 'customer_management' || ctitle.includes('customer')) {
      if (!hasUserAccess(effectivePermissions, 'crm.customer.access')) return;
      setActiveSubView('customer_management');
      return;
    }
    if (cid === 'my_bill_book' || ctitle.includes('bill')) {
      if (!hasUserAccess(effectivePermissions, 'crm.billbook.access')) return;
      openModuleNormally('my_bill_book');
      return;
    }
    if (cid === 'bank_account_details' || ctitle.includes('bank')) {
      if (!hasUserAccess(effectivePermissions, 'crm.bank.access')) return;
      setActiveSubView('bank_account_details');
      return;
    }
    if (cid === 'money_transaction' || ctitle.includes('money') || ctitle.includes('transaction')) {
      if (!hasUserAccess(effectivePermissions, 'crm.money.access')) return;
      setActiveSubView('money_transaction');
      return;
    }
    if (cid === 'enquiry' || ctitle.includes('enquir')) {
      openModuleNormally('enquiry');
      return;
    }
    setSelectedCard(card);
  };

  const canAccessTask = hasUserAccess(effectivePermissions, 'crm.task.access') || hasUserAccess(effectivePermissions, 'crm.pending.access');
  const canAccessBill = hasUserAccess(effectivePermissions, 'crm.billbook.access');

  const quickTabsBar = (
    <div className="crm-quick-tabs-bar">
      <button
        type="button"
        className={`crm-qtab-btn ${activeSubView === null ? 'active' : ''}`}
        onClick={() => setActiveSubView(null)}
      >
        <span>🏠</span> CRM Suite
      </button>
      {canAccessTask && (
        <button
          type="button"
          className={`crm-qtab-btn ${activeSubView === 'task' ? 'active' : ''}`}
          onClick={() => openQuickFeature('task')}
        >
          <span>📋</span> Add New Task
        </button>
      )}
      {canAccessBill && (
        <button
          type="button"
          className={`crm-qtab-btn ${activeSubView === 'my_bill_book' ? 'active' : ''}`}
          onClick={() => openQuickFeature('my_bill_book')}
        >
          <span>⚡</span> Fast Entry
        </button>
      )}
      <button
        type="button"
        className={`crm-qtab-btn ${activeSubView === 'enquiry' ? 'active' : ''}`}
        onClick={() => openQuickFeature('enquiry')}
      >
        <span>💬</span> Log Enquiry
      </button>
    </div>
  );

  // Ultra-compact floating Portal switcher at top-center (visible above open modals, single bar with zero duplication)
  const floatingPortalDock = (activeSubView === 'task' || activeSubView === 'my_bill_book' || activeSubView === 'enquiry') && typeof document !== 'undefined'
    ? createPortal(
        <div
          style={{
            position: 'fixed',
            top: '8px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 100010,
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 5px',
            borderRadius: '999px',
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            boxShadow: '0 4px 14px rgba(15, 23, 42, 0.16)'
          }}
        >
          <button
            type="button"
            className="crm-qtab-btn"
            style={{ borderRadius: '999px', padding: '3px 9px', fontSize: '11px', gap: '4px', border: 'none', background: 'transparent' }}
            onClick={() => setActiveSubView(null)}
            title="Back to CRM Suite"
          >
            🏠 Suite
          </button>
          {canAccessTask && (
            <button
              type="button"
              className={`crm-qtab-btn ${activeSubView === 'task' ? 'active' : ''}`}
              style={{ borderRadius: '999px', padding: '3px 10px', fontSize: '11px', gap: '4px', border: 'none' }}
              onClick={() => openQuickFeature('task')}
            >
              📋 Task
            </button>
          )}
          {canAccessBill && (
            <button
              type="button"
              className={`crm-qtab-btn ${activeSubView === 'my_bill_book' ? 'active' : ''}`}
              style={{ borderRadius: '999px', padding: '3px 10px', fontSize: '11px', gap: '4px', border: 'none' }}
              onClick={() => openQuickFeature('my_bill_book')}
            >
              ⚡ Fast Entry
            </button>
          )}
          <button
            type="button"
            className={`crm-qtab-btn ${activeSubView === 'enquiry' ? 'active' : ''}`}
            style={{ borderRadius: '999px', padding: '3px 10px', fontSize: '11px', gap: '4px', border: 'none' }}
            onClick={() => openQuickFeature('enquiry')}
          >
            💬 Enquiry
          </button>
        </div>,
        document.body
      )
    : null;

  // Keep core workspace tabs (Task, Bill Book, Enquiry) alive simultaneously when switching
  if (activeSubView === 'task' || activeSubView === 'my_bill_book' || activeSubView === 'enquiry') {
    return (
      <div className="crm-tabbed-shell">
        {floatingPortalDock}
        {canAccessTask && (openedTabs.has('task') || activeSubView === 'task') && (
          <div style={{ display: activeSubView === 'task' ? 'block' : 'none' }}>
            <TaskManagementView
              user={currentUser}
              userPermissions={effectivePermissions}
              quickOpenTrigger={quickTriggers.task}
              isActiveTab={activeSubView === 'task'}
              onBack={() => setActiveSubView(null)}
            />
          </div>
        )}
        {canAccessBill && (openedTabs.has('my_bill_book') || activeSubView === 'my_bill_book') && (
          <div style={{ display: activeSubView === 'my_bill_book' ? 'block' : 'none' }}>
            <MyBillBookView
              user={currentUser}
              userPermissions={effectivePermissions}
              quickOpenTrigger={quickTriggers.my_bill_book}
              isActiveTab={activeSubView === 'my_bill_book'}
              onBack={() => setActiveSubView(null)}
            />
          </div>
        )}
        {(openedTabs.has('enquiry') || activeSubView === 'enquiry') && (
          <div style={{ display: activeSubView === 'enquiry' ? 'block' : 'none' }}>
            <EnquiryView
              user={currentUser}
              quickOpenTrigger={quickTriggers.enquiry}
              isActiveTab={activeSubView === 'enquiry'}
              onBack={() => setActiveSubView(null)}
              onNavigateToTask={() => setActiveSubView('task')}
              onNavigateToBilling={() => setActiveSubView('my_bill_book')}
            />
          </div>
        )}
      </div>
    );
  }

  if (activeSubView === 'customer_management' && hasUserAccess(effectivePermissions, 'crm.customer.access')) {
    return (
      <div className="crm-tabbed-shell">
        {quickTabsBar}
        <CustomerManagementView
          user={currentUser}
          userPermissions={effectivePermissions}
          onBack={() => setActiveSubView(null)}
        />
      </div>
    );
  }

  if (activeSubView === 'bank_account_details' && hasUserAccess(effectivePermissions, 'crm.bank.access')) {
    return (
      <div className="crm-tabbed-shell">
        {quickTabsBar}
        <BankAccountDetailsView
          user={currentUser}
          userPermissions={effectivePermissions}
          onBack={() => setActiveSubView(null)}
          onNavigateToMoneyTxn={() => setActiveSubView('money_transaction')}
        />
      </div>
    );
  }

  if (activeSubView === 'money_transaction' && hasUserAccess(effectivePermissions, 'crm.money.access')) {
    return (
      <div className="crm-tabbed-shell">
        {quickTabsBar}
        <MoneyTransactionView
          user={currentUser}
          userPermissions={effectivePermissions}
          onBack={() => setActiveSubView(null)}
          onNavigateToBankAccounts={() => setActiveSubView('bank_account_details')}
          onNavigateToBillBook={() => setActiveSubView('my_bill_book')}
        />
      </div>
    );
  }

  return (
    <div className={`crm-view-container theme-${theme}`}>
      {quickTabsBar}
      {/* CRM Header Banner */}
      <div className="crm-header-card">
        <div className="crm-header-left">
          <div className="crm-header-icon-box">👥</div>
          <div className="crm-header-text">
            <h2>
              CRM — Customer Relationship & Operations
              <span className="crm-header-badge">CRM Suite</span>
            </h2>
            <p>
              Manage tasks, pending works, digital bill books, customers, bank accounts, and transactions seamlessly.
            </p>
          </div>
        </div>

        <div className="crm-header-actions">
          {onClose && (
            <button
              type="button"
              className="crm-back-btn"
              onClick={onClose}
              title="Return to Dashboard"
            >
              ← Back to Dashboard
            </button>
          )}
        </div>
      </div>

      {/* Live At-a-Glance Overview Strip (no need to open individual cards) */}
      <div className="crm-overview-section">
        <div className="crm-overview-head">
          <span className="crm-overview-title">Today&apos;s Snapshot</span>
          <div className="crm-overview-head-actions">
            <button
              type="button"
              className="crm-overview-mini-btn"
              onClick={toggleBlurOverview}
              title="Blur/show sensitive money figures"
            >
              {blurOverview ? '👁️ Show Amounts' : '🙈 Hide Amounts'}
            </button>
            <button
              type="button"
              className="crm-overview-mini-btn"
              onClick={fetchOverview}
              title="Refresh live snapshot"
            >
              🔄 Refresh
            </button>
          </div>
        </div>

        <div className="crm-overview-grid">
          <button
            type="button"
            className="crm-ov-card ov-emerald"
            onClick={() => hasUserAccess(effectivePermissions, 'crm.billbook.access') && setActiveSubView('my_bill_book')}
          >
            <div className="crm-ov-top">
              <span className="crm-ov-label">Today&apos;s Revenue</span>
              <span className="crm-ov-icon">💰</span>
            </div>
            <div className={`crm-ov-val ${blurOverview ? 'crm-ov-blur' : ''}`}>
              {overview.loading ? '...' : fmtInr(overview.todayRevenue)}
            </div>
            <div className="crm-ov-sub">
              {overview.todayProfit >= 0 ? (
                <>Profit: <strong className={blurOverview ? 'crm-ov-blur' : ''} style={{ color: '#059669' }}>{fmtInr(overview.todayProfit)}</strong></>
              ) : (
                <>Net Loss: <strong className={blurOverview ? 'crm-ov-blur' : ''} style={{ color: '#dc2626' }}>{fmtInr(Math.abs(overview.todayProfit))}</strong></>
              )}
            </div>
          </button>

          <button
            type="button"
            className="crm-ov-card ov-orange"
            onClick={() => hasUserAccess(effectivePermissions, 'crm.billbook.access') && setActiveSubView('my_bill_book')}
          >
            <div className="crm-ov-top">
              <span className="crm-ov-label">Remaining Money</span>
              <span className="crm-ov-icon">💵</span>
            </div>
            <div className={`crm-ov-val ${blurOverview ? 'crm-ov-blur' : ''}`}>
              {overview.loading ? '...' : fmtInr(overview.totalRemaining)}
            </div>
            <div className="crm-ov-sub">
              Cash <span className={blurOverview ? 'crm-ov-blur' : ''}>{fmtInr(overview.cashBalance)}</span> • Online <span className={blurOverview ? 'crm-ov-blur' : ''}>{fmtInr(overview.onlineBalance)}</span>
            </div>
          </button>

          <button
            type="button"
            className="crm-ov-card ov-blue"
            onClick={() => (hasUserAccess(effectivePermissions, 'crm.task.access') || hasUserAccess(effectivePermissions, 'crm.pending.access')) && setActiveSubView('task')}
          >
            <div className="crm-ov-top">
              <span className="crm-ov-label">Pending Work</span>
              <span className="crm-ov-icon">⏳</span>
            </div>
            <div className="crm-ov-val">{overview.loading ? '...' : overview.pendingTasks}</div>
            <div className="crm-ov-sub">
              {overview.overdueTasks > 0 ? <span style={{ color: '#dc2626', fontWeight: 700 }}>{overview.overdueTasks} overdue</span> : 'All on schedule'}
            </div>
          </button>

          <button
            type="button"
            className="crm-ov-card ov-teal"
            onClick={() => setActiveSubView('enquiry')}
          >
            <div className="crm-ov-top">
              <span className="crm-ov-label">Open Enquiries</span>
              <span className="crm-ov-icon">💬</span>
            </div>
            <div className="crm-ov-val">{overview.loading ? '...' : overview.openEnquiries}</div>
            <div className="crm-ov-sub">
              {overview.dueFollowUps > 0 ? <span style={{ color: '#b45309', fontWeight: 700 }}>{overview.dueFollowUps} follow-up due</span> : 'Leads up to date'}
            </div>
          </button>

          <button
            type="button"
            className="crm-ov-card ov-purple"
            onClick={() => hasUserAccess(effectivePermissions, 'crm.customer.access') && setActiveSubView('customer_management')}
          >
            <div className="crm-ov-top">
              <span className="crm-ov-label">Customers</span>
              <span className="crm-ov-icon">👥</span>
            </div>
            <div className="crm-ov-val">{overview.loading ? '...' : overview.totalCustomers}</div>
            <div className="crm-ov-sub">Total billed clients</div>
          </button>
        </div>
      </div>

      {/* Toolbar: Search & Statistics */}
      <div className="crm-toolbar">
        <div className="crm-search-box">
          <span className="crm-search-icon">🔍</span>
          <input
            type="text"
            className="crm-search-input"
            placeholder="Search CRM modules (e.g. Task, Pending, Bill Book, Customer)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="crm-toolbar-stats">
          <span className="crm-count-pill">
            ✓ {activeCards.length} Modules Available
          </span>
        </div>
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="crm-loading-state">
          <div className="crm-state-icon">⏳</div>
          <h3 className="crm-state-title">Loading CRM Modules...</h3>
          <p className="crm-state-desc">Fetching dynamic card configurations.</p>
        </div>
      ) : activeCards.length === 0 ? (
        <div className="crm-empty-state">
          <div className="crm-state-icon">📂</div>
          <h3 className="crm-state-title">No CRM Cards Available</h3>
          <p className="crm-state-desc">
            {searchQuery
              ? `No modules matched your search "${searchQuery}".`
              : 'Cards enabled in the Admin Panel will appear here.'}
          </p>
        </div>
      ) : (
        <div className="crm-cards-grid">
          {activeCards.map((card) => {
            const cardAccent = card.color || '#ea580c';
            return (
              <div
                key={card._id || card.cardId}
                className="crm-card-item"
                style={{ '--card-accent': cardAccent }}
                onClick={() => handleCardClick(card)}
                title={`Click to open ${card.title}`}
              >
                <div>
                  <div className="crm-card-top">
                    <div
                      className="crm-card-icon-wrap"
                      style={{
                        background: `${cardAccent}18`,
                        borderColor: `${cardAccent}40`
                      }}
                    >
                      <span style={{ fontSize: '24px' }}>{card.icon || '📋'}</span>
                    </div>

                    {card.badge && (
                      <span
                        className="crm-card-badge"
                        style={{
                          background: `${cardAccent}15`,
                          color: cardAccent
                        }}
                      >
                        {card.badge}
                      </span>
                    )}
                  </div>

                  <div className="crm-card-body">
                    <h3 className="crm-card-title">{card.title}</h3>
                    <p className="crm-card-desc">
                      {card.subtitle || 'Click to access this CRM operations module.'}
                    </p>
                  </div>
                </div>

                <div className="crm-card-footer">
                  <span className="crm-card-action-text" style={{ color: cardAccent }}>
                    Open Module
                    <span className="crm-card-chevron">→</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive Module Modal (Basic Navigation Structure) */}
      {selectedCard && (
        <div className="crm-modal-backdrop" onClick={() => setSelectedCard(null)}>
          <div className="crm-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="crm-modal-header">
              <div className="crm-modal-title-wrap">
                <div
                  className="crm-modal-icon"
                  style={{ background: selectedCard.color || '#ea580c' }}
                >
                  {selectedCard.icon || '📋'}
                </div>
                <div>
                  <h3 className="crm-modal-title">{selectedCard.title}</h3>
                  <p className="crm-modal-sub">CRM Operation Workspace</p>
                </div>
              </div>
              <button
                type="button"
                className="crm-modal-close-btn"
                onClick={() => setSelectedCard(null)}
                title="Close"
              >
                ✕
              </button>
            </div>

            <div className="crm-modal-body">
              {selectedCard.badge && (
                <span
                  className="crm-modal-badge"
                  style={{
                    color: selectedCard.color || '#ea580c',
                    borderColor: `${selectedCard.color || '#ea580c'}55`,
                    background: `${selectedCard.color || '#ea580c'}15`
                  }}
                >
                  {selectedCard.badge}
                </span>
              )}

              <p className="crm-modal-body-desc">
                {selectedCard.subtitle || `Access and manage ${selectedCard.title} operations.`}
              </p>

              <div className="crm-modal-info-box">
                <span style={{ fontSize: '24px' }}>💡</span>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '13px', color: '#0f172a' }}>
                    Module Navigation Initialized
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                    This card is dynamically managed via Admin Panel. Workflows for{' '}
                    <strong>{selectedCard.title}</strong> can be integrated or configured with custom URLs.
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                <button
                  type="button"
                  className="crm-modal-btn-primary"
                  onClick={() => setSelectedCard(null)}
                >
                  ✓ Close Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
