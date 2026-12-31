import React, { useState, useEffect, useRef } from 'react';
import './RechargeView.css';
import { apiFetch } from '../../utils/apiClient';
import Swal from 'sweetalert2';

const Toast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 5000,
  timerProgressBar: true
});

const getSessionHeaders = () => {
  const token = sessionStorage.getItem('sessionToken') || localStorage.getItem('sessionToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const normalizeBalance = (value) => {
  const balance = Number(value);
  return Number.isFinite(balance) ? balance : 0;
};

const RechargeView = ({ walletBalance = 0, onBalanceUpdate }) => {
  const [activeTab, setActiveTab] = useState('mobilePrepaid');
  const [loading, setLoading] = useState(false);
  const [checkingOrderId, setCheckingOrderId] = useState('');
  const [localWalletBalance, setLocalWalletBalance] = useState(() => normalizeBalance(walletBalance));
  const [rechargeHistory, setRechargeHistory] = useState([]);
  const [operatorsByCategory, setOperatorsByCategory] = useState({});
  const [operatorsLoading, setOperatorsLoading] = useState(true);
  const [operatorsError, setOperatorsError] = useState('');
  const [circles, setCircles] = useState([]);
  const [circlesLoading, setCirclesLoading] = useState(true);
  const [circlesError, setCirclesError] = useState('');
  const [plans, setPlans] = useState(null);
  const [plansLoading, setPlansLoading] = useState(false);
  const [plansError, setPlansError] = useState('');
  const [activePlanCategory, setActivePlanCategory] = useState('');
  const [selectedPlanKey, setSelectedPlanKey] = useState('');
  const [operatorSearch, setOperatorSearch] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState('All');
  const [historyFromDate, setHistoryFromDate] = useState('');
  const [historyToDate, setHistoryToDate] = useState('');
  const [detectingOperator, setDetectingOperator] = useState(false);
  const [detectedOperatorMsg, setDetectedOperatorMsg] = useState('');
  const [operatorDetectionError, setOperatorDetectionError] = useState('');
  const operatorDetectionRequest = useRef(0);
  const [formData, setFormData] = useState({
    number: '',
    amount: '',
    operatorcode: '',
    circlecode: '0'
  });

  useEffect(() => {
    setLocalWalletBalance(normalizeBalance(walletBalance));
  }, [walletBalance]);

  const categoryLabels = {
    mobilePrepaid: '📱 Mobile Prepaid',
    dth: '📺 DTH Recharge',
    postpaid: '💳 Postpaid Bills',
    electricity: '⚡ Electricity Bills',
    gas: '🔥 Gas Bills',
    fastag: '🛣️ FASTag Recharge',
    giftcard: '🎁 Gift Cards',
    history: '📜 Recharge History'
  };

  useEffect(() => {
    let active = true;

    const fetchOperators = async () => {
      try {
        setOperatorsLoading(true);
        setOperatorsError('');

        const response = await apiFetch('/api/a1topup/operators');
        const result = await response.json();
        if (!response.ok || !result.success || !result.operators) {
          throw new Error(result.message || 'Unable to load A1Topup operators');
        }

        const categoryByGroup = {
          MOBILE_PREPAID: 'mobilePrepaid',
          DTH: 'dth',
          POSTPAID: 'postpaid',
          ELECTRICITY: 'electricity',
          GAS: 'gas',
          FASTAG: 'fastag',
          GIFT_CARD: 'giftcard'
        };
        const nextOperators = {};

        Object.entries(result.operators).forEach(([group, entries]) => {
          const category = categoryByGroup[group];
          if (!category || !entries || typeof entries !== 'object') return;

          nextOperators[category] = Object.entries(entries).map(([code, operator]) => ({
            code,
            name: operator.name,
            category: operator.category
          }));
        });

        if (active) {
          setOperatorsByCategory(nextOperators);
        }
      } catch (error) {
        if (active) {
          setOperatorsError(error.message || 'Unable to load A1Topup operators');
        }
      } finally {
        if (active) {
          setOperatorsLoading(false);
        }
      }
    };

    fetchOperators();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    const fetchCircles = async () => {
      try {
        const response = await apiFetch('/api/a1topup/circles');
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.circles)) {
          throw new Error(result.message || 'Unable to load recharge circles');
        }
        if (active) setCircles(result.circles);
      } catch (error) {
        if (active) setCirclesError(error.message || 'Unable to load recharge circles');
      } finally {
        if (active) setCirclesLoading(false);
      }
    };

    fetchCircles();
    return () => {
      active = false;
    };
  }, []);

  const fetchRechargeHistory = async () => {
    try {
      setLoading(true);
      const response = await apiFetch('/api/a1topup/history', {
        headers: getSessionHeaders()
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Failed to load recharge history');
      }
      setRechargeHistory(result.transactions || []);
    } catch (error) {
      console.error('Error fetching history:', error);
      Toast.fire({
        icon: 'error',
        title: 'Error',
        text: error.message || 'Failed to load recharge history'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCheckStatus = async (orderid) => {
    try {
      setCheckingOrderId(orderid);
      const response = await apiFetch('/api/a1topup/status', {
        method: 'POST',
        headers: {
          ...getSessionHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ orderid })
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Unable to verify recharge status');
      }

      setRechargeHistory((current) => current.map((transaction) =>
        transaction.orderid === orderid
          ? { ...transaction, ...result.transaction }
          : transaction
      ));
      const updatedBalance = normalizeBalance(result.walletBalance);
      setLocalWalletBalance(updatedBalance);
      onBalanceUpdate?.(updatedBalance);
      Toast.fire({
        icon: result.transaction.status === 'Pending' ? 'info' : 'success',
        title: `Recharge ${result.transaction.status}`,
        text: result.transaction.status === 'Pending'
          ? 'The provider has not finalized this recharge yet. Do not submit it again.'
          : `The provider confirmed this recharge as ${result.transaction.status.toLowerCase()}.`
      });
    } catch (error) {
      Toast.fire({
        icon: 'error',
        title: 'Status Check Failed',
        text: error.message || 'Unable to verify recharge status'
      });
    } finally {
      setCheckingOrderId('');
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === 'number') {
      operatorDetectionRequest.current += 1;
      setFormData(prev => ({
        ...prev,
        number: value,
        ...(detectedOperatorMsg ? { operatorcode: '', circlecode: '0' } : {}),
        ...(selectedPlanKey ? { amount: '' } : {})
      }));
      setPlans(null);
      setPlansError('');
      setSelectedPlanKey('');
      setDetectedOperatorMsg('');
      setOperatorDetectionError('');
      setDetectingOperator(false);
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value,
        ...(name === 'circlecode' && selectedPlanKey ? { amount: '' } : {})
      }));
    }
    if (name === 'circlecode') {
      setPlans(null);
      setPlansError('');
      setSelectedPlanKey('');
    } else if (name === 'amount') {
      setSelectedPlanKey('');
    }
  };

  /**
   * Auto-detect operator & circle when a 10-digit mobile number is entered.
   * Only runs on mobilePrepaid tab — other categories don't need auto-detect.
   */
  const handleNumberBlur = async (e) => {
    const number = String(e.target.value || '').trim();
    if (activeTab !== 'mobilePrepaid' || !/^\d{10}$/.test(number)) return;

    const requestId = ++operatorDetectionRequest.current;
    try {
      setDetectingOperator(true);
      setDetectedOperatorMsg('');
      setOperatorDetectionError('');

      const response = await apiFetch(
        `/api/a1topup/detect-operator?number=${encodeURIComponent(number)}`,
        { headers: getSessionHeaders() }
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Unable to detect operator and circle');
      }

      if (requestId !== operatorDetectionRequest.current) return;

      const matchedCircle = circles.find((circle) => circle.code === result.circleCode);
      if (!result.operatorCode || result.circleCode === '0') {
        throw new Error('The detected operator or circle is not available for recharge.');
      }
      setFormData(prev => ({
        ...prev,
        operatorcode: result.operatorCode,
        circlecode: result.circleCode
      }));
      setOperatorSearch('');
      setPlans(null);
      setPlansError('');
      setSelectedPlanKey('');
      setDetectedOperatorMsg(
        `Detected: ${result.operatorName || result.operatorCode} · ${result.circleName || matchedCircle?.name || result.circleCode}`
      );
    } catch (error) {
      if (requestId === operatorDetectionRequest.current) {
        setOperatorDetectionError(error.message || 'Unable to detect operator and circle');
      }
    } finally {
      if (requestId === operatorDetectionRequest.current) {
        setDetectingOperator(false);
      }
    }
  };

  const handleFetchPlans = async () => {
    if (!formData.operatorcode || !formData.circlecode || formData.circlecode === '0') {
      setPlansError('Select a prepaid operator and a specific circle to view plans.');
      return;
    }

    try {
      setPlansLoading(true);
      setPlansError('');
      setPlans(null);
      setSelectedPlanKey('');
      const response = await apiFetch('/api/a1topup/plans', {
        method: 'POST',
        headers: {
          ...getSessionHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          operatorcode: formData.operatorcode,
          circlecode: formData.circlecode
        })
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Unable to load plans');
      }
      setPlans(result);
    } catch (error) {
      setPlansError(error.message || 'Unable to load plans');
    } finally {
      setPlansLoading(false);
    }
  };

  const selectPlan = (plan, planKey) => {
    const amount = Number(plan.rs ?? plan.amount);
    if (!plans?.canSelect || !Number.isFinite(amount) || amount < 10) return;
    setFormData((previous) => ({ ...previous, amount: String(amount) }));
    setSelectedPlanKey(planKey);
  };

  const handleSubmitRecharge = async (e) => {
    e.preventDefault();

    if (!formData.number || !formData.amount || !formData.operatorcode) {
      Toast.fire({
        icon: 'warning',
        title: 'Missing Details',
        text: 'Please fill all required fields'
      });
      return;
    }

    if (parseFloat(formData.amount) < 10) {
      Toast.fire({
        icon: 'error',
        title: 'Invalid Amount',
        text: 'Minimum recharge amount is ₹10'
      });
      return;
    }

    if (parseFloat(formData.amount) > localWalletBalance) {
      Toast.fire({
        icon: 'error',
        title: 'Insufficient Balance',
        text: `Your wallet balance (₹${localWalletBalance.toFixed(2)}) is insufficient for ₹${formData.amount} recharge`
      });
      return;
    }

    try {
      setLoading(true);
      const response = await apiFetch('/api/a1topup/recharge', {
        method: 'POST',
        headers: {
          ...getSessionHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          number: formData.number,
          amount: parseFloat(formData.amount),
          operatorcode: formData.operatorcode,
          circlecode: formData.circlecode
        })
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        if (result.status === 'Failed') {
          const currentBalance = result.walletBalance === undefined
            ? normalizeBalance(walletBalance)
            : normalizeBalance(result.walletBalance);
          setLocalWalletBalance(currentBalance);
          onBalanceUpdate?.(currentBalance);
          await fetchRechargeHistory();
        }
        throw new Error(result.message || 'Recharge failed');
      }

      const nextBalance = result.walletBalance === undefined
        ? localWalletBalance - Number(formData.amount)
        : normalizeBalance(result.walletBalance);
      setLocalWalletBalance(nextBalance);
      onBalanceUpdate?.(nextBalance);

      const isPending = result.status === 'Pending';
      Toast.fire({
        icon: isPending ? 'info' : 'success',
        title: isPending ? 'Recharge Pending' : 'Recharge Successful',
        text: isPending
          ? `Recharge for ${formData.number} is pending confirmation. Do not retry this order.`
          : `Recharge of ₹${formData.amount} completed for ${formData.number}`
      });

      // Reset form
      setFormData({
        number: '',
        amount: '',
        operatorcode: '',
        circlecode: '0'
      });

      // Refresh wallet balance and history
      await fetchRechargeHistory();
    } catch (error) {
      Toast.fire({
        icon: 'error',
        title: 'Error',
        text: error.message || 'Failed to process recharge'
      });
    } finally {
      setLoading(false);
    }
  };

  const renderRechargeForm = () => {
    const operators = operatorsByCategory[activeTab] || [];
    const filteredOperators = operators.filter((operator) => {
      const searchTerm = operatorSearch.trim().toLowerCase();
      return !searchTerm ||
        operator.name.toLowerCase().includes(searchTerm) ||
        operator.code.toLowerCase().includes(searchTerm);
    });

    return (
      <form onSubmit={handleSubmitRecharge} className="recharge-form">
        <div className="form-group">
          <label>Mobile/Subscriber Number *</label>
          <input
            type="text"
            name="number"
            value={formData.number}
            onChange={handleInputChange}
            onBlur={handleNumberBlur}
            placeholder="Enter phone number"
            maxLength="15"
            required
            className="form-input"
          />
          {detectingOperator && <small role="status">Detecting operator and circle...</small>}
          {detectedOperatorMsg && <small role="status">{detectedOperatorMsg}</small>}
          {operatorDetectionError && (
            <small className="operator-state-error" role="alert">{operatorDetectionError}</small>
          )}
        </div>

        <div className="form-group operator-picker">
          <div className="operator-picker-heading">
            <label>Select Operator *</label>
            {!operatorsLoading && !operatorsError && (
              <span>{operators.length} providers</span>
            )}
          </div>

          {operatorsLoading ? (
            <div className="operator-state">Loading provider catalogue...</div>
          ) : operatorsError ? (
            <div className="operator-state operator-state-error" role="alert">
              {operatorsError}
            </div>
          ) : filteredOperators.length === 0 ? (
            <div className="operator-state">No operators match your search.</div>
          ) : (
            <div className="operator-grid" role="group" aria-label="A1Topup operators">
              {filteredOperators.map((operator) => {
                const isSelected = formData.operatorcode === operator.code;
                return (
                  <button
                    key={operator.code}
                    type="button"
                    className={`operator-card${isSelected ? ' selected' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setFormData((previous) => ({
                        ...previous,
                        operatorcode: operator.code,
                        ...(selectedPlanKey ? { amount: '' } : {})
                      }));
                      setPlans(null);
                      setPlansError('');
                      setSelectedPlanKey('');
                    }}
                  >
                    <span className="operator-mark" aria-hidden="true">
                      {operator.code.slice(0, 2)}
                    </span>
                    <span className="operator-card-copy">
                      <strong>{operator.name}</strong>
                      <small>{operator.category} · {operator.code}</small>
                    </span>
                    <span className="operator-check" aria-hidden="true">
                      {isSelected ? '✓' : '+'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {activeTab === 'mobilePrepaid' && (
          <div className="form-group">
            <label>Circle Code</label>
            <select
              name="circlecode"
              value={formData.circlecode}
              onChange={handleInputChange}
              className="form-input"
              disabled={circlesLoading || Boolean(circlesError)}
            >
              {circlesLoading && <option value="0">Loading circles...</option>}
              {circles.map((circle) => (
                <option key={circle.code} value={circle.code}>
                  {circle.name} ({circle.code})
                </option>
              ))}
            </select>
            {circlesError && (
              <small className="operator-state-error" role="alert">{circlesError}</small>
            )}
          </div>
        )}

        {activeTab === 'mobilePrepaid' && (
          <section className="plan-picker" aria-label="Mobile recharge plans">
            <div className="plan-picker-header">
              <div>
                <h3>Browse recharge plans</h3>
                <p>Plans are fetched only when requested. Live lookups may use your A1 Plan API quota and wallet.</p>
              </div>
              <button
                type="button"
                className="btn-submit plan-fetch-button"
                onClick={handleFetchPlans}
                disabled={plansLoading || circlesError || !formData.operatorcode || formData.circlecode === '0'}
              >
                {plansLoading ? 'Loading plans...' : 'View Plans'}
              </button>
            </div>
            {plansError && <div className="operator-state operator-state-error" role="alert">{plansError}</div>}
            {plans?.isSandbox && (
              <div className="plan-sandbox-notice" role="status">
                Sandbox sample plans are illustrative, not current live offers.
                {!plans.canSelect && ' Plan selection is disabled while recharge mode is live.'}
              </div>
            )}
            {plans && (() => {
              const nonEmptyGroups = Object.entries(plans.groups || {}).filter(
                ([, gp]) => Array.isArray(gp) && gp.length > 0
              );
              if (nonEmptyGroups.length === 0) return null;
              const currentCat = nonEmptyGroups.some(([name]) => name === activePlanCategory)
                ? activePlanCategory
                : nonEmptyGroups[0][0];
              const activeGroup = nonEmptyGroups.find(([name]) => name === currentCat) || nonEmptyGroups[0];
              return (
                <>
                  <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', padding: '6px 2px 12px', marginBottom: '6px' }}>
                    {nonEmptyGroups.map(([groupName, gp]) => {
                      const isAct = groupName === currentCat;
                      return (
                        <button
                          key={groupName}
                          type="button"
                          onClick={() => setActivePlanCategory(groupName)}
                          style={{
                            padding: '8px 15px',
                            borderRadius: '10px',
                            border: 'none',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            background: isAct ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : '#eff6ff',
                            color: isAct ? '#ffffff' : '#334155',
                            boxShadow: isAct ? '0 4px 12px rgba(102, 126, 234, 0.3)' : 'none',
                          }}
                        >
                          {groupName} ({gp.length})
                        </button>
                      );
                    })}
                  </div>
                  <div className="plan-group" key={activeGroup[0]}>
                    <h4>{activeGroup[0]}</h4>
                    <div className="plan-grid">
                      {activeGroup[1].map((plan, index) => {
                        if (!plan || typeof plan !== 'object') return null;
                        const planKey = `${activeGroup[0]}-${index}`;
                        const amount = Number(plan.rs ?? plan.amount);
                        return (
                          <button
                            type="button"
                            key={planKey}
                            className={`plan-card${selectedPlanKey === planKey ? ' selected' : ''}`}
                            disabled={!plans.canSelect || !Number.isFinite(amount) || amount < 10}
                            onClick={() => selectPlan(plan, planKey)}
                          >
                            <strong>₹{Number.isFinite(amount) ? amount : '—'}</strong>
                            <span>{plan.validity || 'Validity not specified'}</span>
                            <small>{plan.desc || plan.description || 'Recharge pack'}</small>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              );
            })()}
          </section>
        )}

        <div className="form-group">
          <label>Recharge Amount (₹) *</label>
          <input
            type="number"
            name="amount"
            value={formData.amount}
            onChange={handleInputChange}
            placeholder="Enter amount (minimum ₹10)"
            min="10"
            step="1"
            required
            className="form-input"
          />
          <small className="form-hint">Wallet Balance: ₹{localWalletBalance.toFixed(2)}</small>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-submit"
          style={{
            opacity: loading ? 0.6 : 1,
            cursor: loading ? 'not-allowed' : 'pointer'
          }}
        >
          {loading ? 'Processing...' : 'Submit Recharge'}
        </button>
      </form>
    );
  };

  const renderRechargeHistory = () => {
    if (loading) {
      return <div className="loading">Loading history...</div>;
    }

    if (rechargeHistory.length === 0) {
      return (
        <div className="empty-state">
          <div className="empty-icon">📜</div>
          <p>No recharge history found</p>
        </div>
      );
    }

    const filteredHistory = rechargeHistory.filter((tx) => {
      const q = historySearch.trim().toLowerCase();
      if (q) {
        const num = String(tx.number || '').toLowerCase();
        const op = String(tx.operator || tx.operatorName || '').toLowerCase();
        const tid = String(tx.transactionId || tx.txnid || tx._id || '').toLowerCase();
        if (!num.includes(q) && !op.includes(q) && !tid.includes(q)) return false;
      }
      if (historyStatus !== 'All') {
        if (String(tx.status || '').toLowerCase() !== historyStatus.toLowerCase()) return false;
      }
      if (historyFromDate) {
        const txDate = new Date(tx.createdAt).toISOString().slice(0, 10);
        if (txDate < historyFromDate) return false;
      }
      if (historyToDate) {
        const txDate = new Date(tx.createdAt).toISOString().slice(0, 10);
        if (txDate > historyToDate) return false;
      }
      return true;
    });

    return (
      <div className="history-table">
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '14px', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Search by Number, Operator or Transaction ID..."
            value={historySearch}
            onChange={(e) => setHistorySearch(e.target.value)}
            style={{ flex: '1 1 220px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
          />
          <select
            value={historyStatus}
            onChange={(e) => setHistoryStatus(e.target.value)}
            style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', background: '#fff' }}
          >
            <option value="All">All Status</option>
            <option value="Success">Success</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
          </select>
          <input
            type="date"
            value={historyFromDate}
            onChange={(e) => setHistoryFromDate(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
          />
          <input
            type="date"
            value={historyToDate}
            onChange={(e) => setHistoryToDate(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
          />
          {(historySearch || historyStatus !== 'All' || historyFromDate || historyToDate) && (
            <button
              type="button"
              onClick={() => { setHistorySearch(''); setHistoryStatus('All'); setHistoryFromDate(''); setHistoryToDate(''); }}
              style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}
            >
              Reset
            </button>
          )}
        </div>
        <table>
          <thead>
            <tr>
              <th>Date & Time</th>
              <th>Number</th>
              <th>Amount</th>
              <th>Operator</th>
              <th>Status</th>
              <th>Transaction ID</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredHistory.map((transaction, idx) => (
              <tr key={idx}>
                <td>{new Date(transaction.createdAt).toLocaleString('en-IN')}</td>
                <td>{transaction.number}</td>
                <td>₹{transaction.amount.toFixed(2)}</td>
                <td>{transaction.operator}</td>
                <td>
                  <span className={`status-badge status-${transaction.status?.toLowerCase()}`}>
                    {transaction.status}
                  </span>
                </td>
                <td>{transaction.orderid}</td>
                <td>
                  {transaction.status === 'Pending' && (
                    <button
                      type="button"
                      className="btn-submit check-status"
                      disabled={checkingOrderId === transaction.orderid}
                      onClick={() => handleCheckStatus(transaction.orderid)}
                    >
                      {checkingOrderId === transaction.orderid ? 'Checking...' : 'Check Status'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="recharge-view">
      {/* Header */}
      <div className="recharge-header">
        <div className="header-content">
          <h1>📱 Recharge Services</h1>
          <p>Mobile, DTH, Postpaid, Bills & More</p>
        </div>
        <div className="wallet-info">
          <div className="wallet-card">
            <span className="wallet-label">Wallet Balance</span>
            <span className="wallet-amount">₹{localWalletBalance.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="recharge-tabs">
        {Object.entries(categoryLabels).map(([key, label]) => (
          <button
            key={key}
            className={`tab-button ${activeTab === key ? 'active' : ''}`}
            onClick={() => {
              setActiveTab(key);
              setOperatorSearch('');
              if (key !== 'history') {
                setFormData((previous) => ({
                  ...previous,
                  operatorcode: '',
                  ...(selectedPlanKey ? { amount: '' } : {})
                }));
                setPlans(null);
                setPlansError('');
                setSelectedPlanKey('');
              }
              if (key === 'history') {
                fetchRechargeHistory();
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="recharge-content">
        {activeTab === 'history' ? renderRechargeHistory() : renderRechargeForm()}
      </div>
    </div>
  );
};

export default RechargeView;
