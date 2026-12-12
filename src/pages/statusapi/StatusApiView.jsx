import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { API_URL } from '../../utils/apiClient';
import './StatusApiView.css';

export const STATUS_API_SERVICES = [
  {
    id: 'aadhar_card_details_by_otp_api',
    label: 'Aadhaar Card Details by OTP',
    badge: 'Aadhaar OTP',
    description: 'Fetch complete demographic details including name, address, and DOB directly via secure Aadhaar OTP verification.',
    iconType: 'aadhaar',
    theme: 'blue',
    features: ['Instant OTP Verification', 'Full Demographic Data']
  },
  {
    id: 'advance_pan_verification',
    label: 'Advance PAN Verification',
    badge: 'ITD Record',
    description: 'Comprehensive verification of PAN records including holder name, father name, and active status in ITD database.',
    iconType: 'advance_pan',
    theme: 'emerald',
    features: ['Official ITD Database', 'Holder & Father Name']
  },
  {
    id: 'pan_link_status',
    label: 'PAN-Aadhaar Link Status',
    badge: 'Link Status',
    description: 'Instantly verify whether a PAN number is officially linked with an Aadhaar card as per government records.',
    iconType: 'link_status',
    theme: 'purple',
    features: ['Official Seeding Status', 'Instant Tax Compliance']
  },
  {
    id: 'indiapost',
    label: 'India Post Tracking',
    badge: 'Speed Post',
    description: 'Track real-time consignment delivery status for Speed Post, registered mail, and official government dispatches.',
    iconType: 'indiapost',
    theme: 'rose',
    features: ['Live Consignment Tracking', 'Speed & Registered Post']
  },
  {
    id: 'pro_pan_verification',
    label: 'Pro PAN Verification by PAN Number',
    badge: 'Pro API',
    description: 'High-speed instant verification of PAN cardholder identity and validity directly using PAN number input.',
    iconType: 'pro_pan',
    theme: 'orange',
    features: ['High-Speed Response', 'Direct PAN Validation']
  }
];

const PARAMETER_EXAMPLES = {
  aadhar_card_details_by_otp_api: { uidno: '' }
};

const formatResponse = value => (
  typeof value === 'string' ? value : JSON.stringify(value, null, 2)
);

const isProviderFailure = providerData => {
  if (!providerData || typeof providerData !== 'object') return false;
  const status = String(providerData.status || '').trim().toLowerCase();
  return providerData.success === false || ['failed', 'failure', 'error'].includes(status);
};

const getProviderMessage = providerData => {
  if (!providerData || typeof providerData !== 'object') return '';
  const status = String(providerData.status || 'failed').trim().toLowerCase();
  return providerData.response?.text || providerData.message || (
    isProviderFailure(providerData)
      ? `The provider returned status "${status}" without an explanation.`
      : ''
  );
};

export const renderServiceIcon = (iconType) => {
  switch (iconType) {
    case 'aadhaar':
      return (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <path d="M7 8h10" />
          <path d="M7 12h5" />
          <circle cx="16" cy="14" r="2" />
          <path d="M12 18h6" />
        </svg>
      );
    case 'advance_pan':
      return (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="4" width="20" height="16" rx="3" />
          <line x1="2" y1="10" x2="22" y2="10" />
          <path d="M6 15h4" />
          <circle cx="16.5" cy="14.5" r="2.5" />
          <line x1="18.5" y1="16.5" x2="21" y2="19" />
        </svg>
      );
    case 'offline_kyc':
      return (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <polyline points="9 12 11 14 15 10" />
        </svg>
      );
    case 'link_status':
      return (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
      );
    case 'indiapost':
      return (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="1" y="3" width="15" height="13" rx="2" />
          <polygon points="16 8 20 8 23 11 23 16 16 16 8" />
          <circle cx="5.5" cy="18.5" r="2.5" />
          <circle cx="18.5" cy="18.5" r="2.5" />
        </svg>
      );
    case 'pro_pan':
    default:
      return (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      );
  }
};

const StatusApiView = ({
  theme = 'light',
  initialServiceId = null,
  initialView = null,
  onBack = null
}) => {
  let navigate = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    navigate = useNavigate();
  } catch {
    navigate = null;
  }

  const [activeView, setActiveView] = useState(() => {
    if (initialView && initialView !== 'cards') return initialView;
    return 'form';
  });

  const [serviceId, setServiceId] = useState(
    () => initialServiceId || sessionStorage.getItem('statusApiServiceId') || STATUS_API_SERVICES[0].id
  );
  useEffect(() => {
    if (serviceId) {
      sessionStorage.setItem('statusApiServiceId', serviceId);
    }
  }, [serviceId]);
  const [parametersText, setParametersText] = useState(
    JSON.stringify(PARAMETER_EXAMPLES[initialServiceId || STATUS_API_SERVICES[0].id] || {}, null, 2)
  );
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [providerError, setProviderError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [aadhaarOtpToken, setAadhaarOtpToken] = useState('');
  const [aadhaarUidno, setAadhaarUidno] = useState('');
  const [aadhaarOtp, setAadhaarOtp] = useState('');
  const [aadhaarNumberInput, setAadhaarNumberInput] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [panDetails, setPanDetails] = useState(null);
  const [panLinkDetails, setPanLinkDetails] = useState(null);
  const [statusApiFees, setStatusApiFees] = useState({});

  useEffect(() => {
    fetch(`${API_URL}/api/status-api/fees`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && data.fees) setStatusApiFees(data.fees);
      })
      .catch(() => {});
  }, []);
  const isLightTheme = theme === 'light';
  const isAadhaarService = serviceId === 'aadhar_card_details_by_otp_api';
  const isAdvancePanService = serviceId === 'advance_pan_verification';
  const isPanLinkService = serviceId === 'pan_link_status';
  const isIndiaPostService = serviceId === 'indiapost';
  const isProPanService = serviceId === 'pro_pan_verification';
  const isAwaitingAadhaarOtp = isAadhaarService && Boolean(aadhaarOtpToken);

  const handleSelectService = (selectedId) => {
    setServiceId(selectedId);
    setParametersText(JSON.stringify(PARAMETER_EXAMPLES[selectedId] || {}, null, 2));
    setResult(null);
    setError('');
    setProviderError(null);
    setAadhaarOtpToken('');
    setAadhaarUidno('');
    setAadhaarOtp('');
    setAadhaarNumberInput('');
    setPanNumber('');
    setTrackingNumber('');
    setPanDetails(null);
    setPanLinkDetails(null);
    setActiveView('form');
  };

  const handleBackToCards = () => {
    setActiveView('cards');
    setError('');
    setResult(null);
    setProviderError(null);
    setAadhaarOtpToken('');
    setAadhaarUidno('');
    setAadhaarOtp('');
    setAadhaarNumberInput('');
    setPanNumber('');
    setTrackingNumber('');
    setPanDetails(null);
    setPanLinkDetails(null);
  };

  const handleBackToPanCard = () => {
    if (typeof onBack === 'function') {
      onBack();
    } else if (navigate) {
      navigate('/pancard');
    } else {
      window.location.href = '/pancard';
    }
  };

  const handleServiceChange = event => {
    const nextServiceId = event.target.value;
    setServiceId(nextServiceId);
    setParametersText(JSON.stringify(PARAMETER_EXAMPLES[nextServiceId] || {}, null, 2));
    setResult(null);
    setError('');
    setProviderError(null);
    setAadhaarOtpToken('');
    setAadhaarUidno('');
    setAadhaarOtp('');
    setAadhaarNumberInput('');
    setPanNumber('');
    setTrackingNumber('');
    setPanDetails(null);
    setPanLinkDetails(null);
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setError('');
    setProviderError(null);
    setResult(null);
    setPanDetails(null);
    setPanLinkDetails(null);

    let parameters;
    if (isProPanService || isAdvancePanService) {
      const normalizedPan = panNumber.trim().toUpperCase();
      if (!normalizedPan) {
        setError('Enter a PAN card number.');
        return;
      }
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(normalizedPan)) {
        setError('Enter a valid 10-character PAN card number (e.g., ABCDE1234F).');
        return;
      }
      parameters = isProPanService ? { pan_no: normalizedPan } : { panno: normalizedPan };
    } else if (isAadhaarService) {
      if (!isAwaitingAadhaarOtp) {
        const normalizedAadhaar = aadhaarNumberInput.trim();
        if (!/^\d{12}$/.test(normalizedAadhaar)) {
          setError('Enter the 12-digit Aadhaar number to request an OTP.');
          return;
        }
        parameters = { uidno: normalizedAadhaar };
      } else {
        parameters = { uidno: aadhaarUidno };
      }
    } else if (isPanLinkService) {
      const normalizedPan = panNumber.trim().toUpperCase();
      const normalizedAadhaar = aadhaarNumberInput.trim();
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(normalizedPan)) {
        setError('Enter a valid 10-character PAN card number (e.g., ABCDE1234F).');
        return;
      }
      if (!/^\d{12}$/.test(normalizedAadhaar)) {
        setError('Enter a valid 12-digit Aadhaar number.');
        return;
      }
      parameters = { pan_no: normalizedPan, aadhar_no: normalizedAadhaar, panno: normalizedPan, uidno: normalizedAadhaar };
    } else if (isIndiaPostService) {
      const normalizedTrack = trackingNumber.trim().toUpperCase();
      if (!normalizedTrack) {
        setError('Enter a consignment / tracking number.');
        return;
      }
      parameters = { track_number: normalizedTrack };
    } else {
      try {
        parameters = JSON.parse(parametersText);
      } catch {
        setError('This is not valid JSON. Check the example and include quotes around field names and text values.');
        return;
      }

      if (!parameters || typeof parameters !== 'object' || Array.isArray(parameters)) {
        setError('Request parameters must be a JSON object, for example {"mobile_number":"9876543210"}.');
        return;
      }
      if (Object.keys(parameters).some(key => key.toLowerCase() === 'apikeyfill')) {
        setError('Do not enter an API key. The server adds it securely.');
        return;
      }
    }

    if (isAadhaarService && !isAwaitingAadhaarOtp &&
        !/^\d{12}$/.test(String(parameters.uidno || '').trim())) {
      setError('Enter the 12-digit Aadhaar number to request an OTP.');
      return;
    }

    if (isAwaitingAadhaarOtp && !aadhaarOtp.trim()) {
      setError('Enter the OTP sent to your Aadhaar-registered mobile number.');
      return;
    }

    const sessionToken = sessionStorage.getItem('sessionToken');
    if (!sessionToken) {
      setError('Your session has expired. Please sign in again.');
      return;
    }

    const requestParameters = isAwaitingAadhaarOtp
      ? {
          ...parameters,
          uidno: aadhaarUidno,
          otp: aadhaarOtp.trim(),
          token: aadhaarOtpToken
        }
      : parameters;

    const isAadhaarSendOtp = isAadhaarService && !isAwaitingAadhaarOtp;
    const feeAmount = isAadhaarSendOtp ? 0 : Math.max(0, Number(statusApiFees[serviceId]) || 0);
    if (feeAmount > 0) {
      const currentServiceLabel = STATUS_API_SERVICES.find(s => s.id === serviceId)?.label || 'Status API';
      const confirmRes = await Swal.fire({
        title: 'Service Fee Confirmation',
        html: `
          <div style="text-align: center; margin-top: 6px;">
            <div style="font-size: 15px; font-weight: 700; color: #1e293b; margin-bottom: 8px;">
              ${currentServiceLabel}
            </div>
            <div style="background: #fff7ed; border: 1.5px solid #fed7aa; border-radius: 12px; padding: 12px; margin: 12px 0;">
              <div style="font-size: 13px; color: #9a3412; font-weight: 600;">Fee to Access:</div>
              <div style="font-size: 26px; font-weight: 900; color: #ea580c; margin-top: 4px;">
                ₹${feeAmount.toFixed(2)}
              </div>
              <div style="font-size: 12px; color: #64748b; margin-top: 6px;">
                This amount will be deducted directly from your wallet balance.
              </div>
            </div>
          </div>
        `,
        icon: 'info',
        showCancelButton: true,
        confirmButtonText: `💳 Pay ₹${feeAmount.toFixed(2)} & Continue`,
        cancelButtonText: 'Cancel',
        confirmButtonColor: '#ea580c',
        cancelButtonColor: '#64748b',
        reverseButtons: true
      });
      if (!confirmRes.isConfirmed) return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/api/status-api/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`
        },
        body: JSON.stringify({ serviceId, parameters: requestParameters })
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.message || `The Status API request failed (HTTP ${response.status}).`);
        setProviderError(data.data ?? null);
        return;
      }

      if (isProviderFailure(data.data)) {
        setError(getProviderMessage(data.data) || 'The provider could not complete this request.');
        setProviderError(data.data);
        return;
      }

      if (data.walletBalance !== undefined && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('walletUpdated', { detail: data.walletBalance }));
      }

      if (isProPanService || isAdvancePanService) {
        setPanDetails(data.panDetails || null);
      }
      if (isPanLinkService) {
        setPanLinkDetails(data.panLinkDetails || null);
      }

      if (isAadhaarService && !isAwaitingAadhaarOtp) {
        if (typeof data.otpToken !== 'string' || !data.otpToken) {
          setError('The provider did not return an OTP session token, so the OTP cannot be verified.');
          setResult(data.data);
          return;
        }

        setAadhaarUidno(String(parameters.uidno).trim());
        setAadhaarOtpToken(data.otpToken);
        setAadhaarOtp('');
        setResult(data.data);
        return;
      }

      if (isAwaitingAadhaarOtp) {
        setAadhaarOtpToken('');
        setAadhaarUidno('');
        setAadhaarOtp('');
      }

      setResult(data.data);
    } catch (requestError) {
      setError(requestError.message || 'Could not reach the server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // STEP 2: Display Six Service Cards
  if (activeView === 'cards') {
    return (
      <section className={`status-api${isLightTheme ? '' : ' status-api--dark'}`}>
        {/* Top Navigation Row */}
        <div className="status-api-nav-bar">
          <button
            type="button"
            className="status-api-back-btn"
            onClick={handleBackToPanCard}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            <span>Back to Pan Card Services</span>
          </button>

          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: isLightTheme ? '#ea580c' : '#fb923c' }}>
            Status API Services
          </h2>

          <div className="status-api-gateway-badge">
            <span className="status-pulse-dot" />
            <span>DIRECT STATUS API GATEWAY</span>
          </div>
        </div>

        {/* Six Service Cards Grid */}
        <div className="status-service-cards-grid">
          {STATUS_API_SERVICES.map(service => (
            <div
              key={service.id}
              className={`status-service-card status-card--${service.theme || 'orange'}`}
              onClick={() => handleSelectService(service.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectService(service.id);
                }
              }}
            >
              <div className="status-card-top-beam" />

              <div className="status-card-header">
                <div className={`status-card-icon-wrap status-icon--${service.theme || 'orange'}`}>
                  {renderServiceIcon(service.iconType)}
                </div>
                <span className={`status-card-badge status-badge--${service.theme || 'orange'}`}>
                  <span className="status-badge-dot" />
                  {service.badge}
                </span>
              </div>

              <div className="status-card-body">
                <h3 className="status-card-title">{service.label}</h3>
                <p className="status-card-desc">{service.description}</p>

                {service.features && (
                  <div className="status-card-features">
                    {service.features.map((feat, idx) => (
                      <span key={idx} className="status-feature-tag">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        <span>{feat}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="status-card-footer">
                <div className="status-card-endpoint-pill">
                  <span className="status-endpoint-indicator" />
                  <span>Direct API</span>
                </div>
                <span className="status-card-action">
                  <span>Open Service</span>
                  <svg className="status-card-action-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // STEP 3: Individual Service Form Interface (with pre-selected service)
  return (
    <section className={`status-api status-api-printable${isLightTheme ? '' : ' status-api--dark'}`}>
      <style>{`
        @media print {
          @page { size: A4; margin: 10mm; }
          body * { visibility: hidden !important; }
          .status-api-printable, .status-api-printable * { visibility: visible !important; }
          .status-api-printable { position: fixed !important; left: 0 !important; top: 0 !important; width: 100% !important; background: #fff !important; }
          .status-api-nav-bar { display: none !important; }
        }
      `}</style>
      {/* Back to Six Service Cards */}
      <div className="status-api-nav-bar">
        <button
          type="button"
          className="status-api-back-btn"
          onClick={onBack ? onBack : handleBackToCards}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          <span>Back to Dashboard</span>
        </button>

        <div className="status-api-gateway-badge">
          <span className="status-pulse-dot" />
          <span>CONNECTED TO PROVIDER GATEWAY</span>
        </div>
      </div>

      <header className="status-api__header">
        <div>
          <span className="status-api__eyebrow">PROVIDER TOOLS</span>
          <h2>{STATUS_API_SERVICES.find(s => s.id === serviceId)?.label || 'Status API'}</h2>
          <p>Run an approved provider service and inspect its response.</p>
        </div>
        <div className="status-api__security">
          <span aria-hidden="true">🔒</span>
          <span>API credentials are added securely on the server</span>
        </div>
      </header>

      <div className="status-api__layout">
        <form className="status-api__form" onSubmit={handleSubmit}>

          <div className="status-api__field">
            {isAwaitingAadhaarOtp ? (
              <>
                <label htmlFor="status-api-otp">One-time password (OTP)</label>
                <input
                  id="status-api-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={aadhaarOtp}
                  onChange={event => setAadhaarOtp(event.target.value)}
                  aria-describedby="status-api-otp-help"
                />
                <small id="status-api-otp-help">
                  Enter the OTP sent to the mobile number registered with Aadhaar.
                </small>
              </>
            ) : isProPanService || isAdvancePanService ? (
              <>
                <label htmlFor="status-api-pan">PAN Card Number</label>
                <input
                  id="status-api-pan"
                  type="text"
                  maxLength={10}
                  placeholder="ABCDE1234F"
                  autoComplete="off"
                  value={panNumber}
                  onChange={event => setPanNumber(event.target.value.toUpperCase())}
                  aria-describedby="status-api-pan-help"
                />
                <small id="status-api-pan-help">
                  Enter the 10-character PAN number (e.g., ABCDE1234F).
                </small>
              </>
            ) : isAadhaarService ? (
              <>
                <label htmlFor="status-api-aadhaar">Aadhaar Number</label>
                <input
                  id="status-api-aadhaar"
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="123456789012"
                  autoComplete="off"
                  value={aadhaarNumberInput}
                  onChange={event => setAadhaarNumberInput(event.target.value.replace(/\D/g, ''))}
                  aria-describedby="status-api-aadhaar-help"
                />
                <small id="status-api-aadhaar-help">
                  Enter the 12-digit Aadhaar number to receive an OTP.
                </small>
              </>
            ) : isPanLinkService ? (
              <>
                <label htmlFor="status-api-link-pan">PAN Card Number</label>
                <input
                  id="status-api-link-pan"
                  type="text"
                  maxLength={10}
                  placeholder="ABCDE1234F"
                  autoComplete="off"
                  value={panNumber}
                  onChange={event => setPanNumber(event.target.value.toUpperCase())}
                />
                <label htmlFor="status-api-link-aadhaar" style={{ marginTop: '10px' }}>Aadhaar Number</label>
                <input
                  id="status-api-link-aadhaar"
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="123456789012"
                  autoComplete="off"
                  value={aadhaarNumberInput}
                  onChange={event => setAadhaarNumberInput(event.target.value.replace(/\D/g, ''))}
                />
                <small>
                  Enter the 10-character PAN number and 12-digit Aadhaar number to check link status.
                </small>
              </>
            ) : isIndiaPostService ? (
              <>
                <label htmlFor="status-api-track">Consignment / Tracking Number</label>
                <input
                  id="status-api-track"
                  type="text"
                  placeholder="EE123456789IN"
                  autoComplete="off"
                  value={trackingNumber}
                  onChange={event => setTrackingNumber(event.target.value.toUpperCase())}
                  aria-describedby="status-api-track-help"
                />
                <small id="status-api-track-help">
                  Enter the India Post consignment / tracking number.
                </small>
              </>
            ) : (
              <>
                <label htmlFor="status-api-parameters">Request parameters</label>
                <textarea
                  id="status-api-parameters"
                  value={parametersText}
                  onChange={event => setParametersText(event.target.value)}
                  rows={9}
                  spellCheck="false"
                  autoComplete="off"
                  aria-describedby="status-api-parameter-help"
                />
                <small id="status-api-parameter-help">
                  Enter a JSON object using the exact field names required by the provider. Do not include
                  {' '}<code>apikeyfill</code>.
                </small>
              </>
            )}
          </div>

          {error && <div className="status-api__alert" role="alert">{error}</div>}

          <button className="status-api__submit" type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? 'Checking…'
              : `${isAwaitingAadhaarOtp
                  ? 'Verify OTP'
                  : isAadhaarService
                  ? 'Send OTP'
                  : isProPanService || isAdvancePanService
                  ? 'Verify PAN'
                  : isPanLinkService
                  ? 'Check Link Status'
                  : isIndiaPostService
                  ? 'Track Consignment'
                  : 'Run service'}${!(isAadhaarService && !isAwaitingAadhaarOtp) && Number(statusApiFees[serviceId]) > 0 ? ` (₹${Number(statusApiFees[serviceId])})` : ''}`}
          </button>
        </form>

        <aside className="status-api__help">
          <h3>How to use</h3>
          <ol>
            <li>Choose the API service you need.</li>
            <li>Enter its required fields as a JSON object.</li>
            <li>Run the service to see the provider response.</li>
          </ol>
          {isAadhaarService ? (
            <p className="status-api__note">
              Enter the 12-digit Aadhaar number and select <strong>Send OTP</strong>. After the OTP
              is sent, an OTP field will appear here; enter it and select <strong>Verify OTP</strong>.
            </p>
          ) : (
            <p className="status-api__note">
              Required fields differ by service. Use the field names listed in your provider
              documentation; this tool does not guess or send missing fields.
            </p>
          )}
        </aside>
      </div>

      {providerError !== null && (
        <section className="status-api__response status-api__response--error" aria-label="Provider error details">
          <h3>Provider response details</h3>
          <pre>{formatResponse(providerError)}</pre>
        </section>
      )}

      {result !== null && (
        <section className="status-api__response" aria-label="Provider response">
          <h3>Provider response</h3>
          {(isProPanService || isAdvancePanService) && panDetails ? (
            <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', margin: '12px 0 0' }}>
              <div><dt>PAN Number</dt><dd>{panDetails.pan_no || 'Not Available'}</dd></div>
              <div><dt>Holder Name</dt><dd>{panDetails.holder_name || 'Not Available'}</dd></div>
              <div><dt>Father Name</dt><dd>{panDetails.father_name || 'Not Available'}</dd></div>
              <div><dt>First Name</dt><dd>{panDetails.first_name || 'Not Available'}</dd></div>
              <div><dt>Middle Name</dt><dd>{panDetails.middle_name || 'Not Available'}</dd></div>
              <div><dt>Last Name</dt><dd>{panDetails.last_name || 'Not Available'}</dd></div>
              <div><dt>Father First Name</dt><dd>{panDetails.f_first_name || 'Not Available'}</dd></div>
              <div><dt>Father Middle Name</dt><dd>{panDetails.f_middle_name || 'Not Available'}</dd></div>
              <div><dt>Father Last Name</dt><dd>{panDetails.f_last_name || 'Not Available'}</dd></div>
              <div><dt>Gender</dt><dd>{panDetails.gender || 'Not Available'}</dd></div>
              <div><dt>DOB</dt><dd>{panDetails.dob || 'Not Available'}</dd></div>
              <div><dt>Category</dt><dd>{panDetails.category || 'Not Available'}</dd></div>
              <div><dt>Link Status</dt><dd>{panDetails.link_status || 'Not Available'}</dd></div>
            </dl>
          ) : isPanLinkService && panLinkDetails ? (
            <>
              <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', margin: '12px 0 0' }}>
                <div><dt>UID Number</dt><dd>{(panLinkDetails.uid_number && panLinkDetails.uid_number !== 'Not Available' ? panLinkDetails.uid_number : aadhaarNumberInput) || 'Not Available'}</dd></div>
                <div><dt>PAN Number</dt><dd>{panLinkDetails.pan_number ?? 'Not Available'}</dd></div>
                <div><dt>Linked</dt><dd>{panLinkDetails.linked ?? 'Not Available'}</dd></div>
                <div><dt>Message</dt><dd>{panLinkDetails.message ?? 'Not Available'}</dd></div>
              </dl>
              {Object.values(panLinkDetails).every(v => v === 'Not Available') && (
                <pre style={{ marginTop: '12px' }}>{formatResponse(result)}</pre>
              )}
            </>
          ) : isAadhaarService && !isAwaitingAadhaarOtp && result && typeof result === 'object' ? (() => {
            const payload =
              (result.response && typeof result.response === 'object' && !Array.isArray(result.response) && result.response) ||
              (result.data && typeof result.data === 'object' && !Array.isArray(result.data) && result.data) ||
              (result.result && typeof result.result === 'object' && !Array.isArray(result.result) && result.result) ||
              result;
            const entries = Object.entries(payload).filter(([k, v]) =>
              !['code', 'status', 'success', 'token', 'request_id', 'residentphoto'].includes(k.toLowerCase()) &&
              v !== null && v !== undefined && String(v).trim() !== '' && typeof v !== 'object'
            );
            if (entries.length === 0) {
              return <pre>{formatResponse(result)}</pre>;
            }
            return (
              <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', margin: '12px 0 0' }}>
                {entries.map(([key, val]) => (
                  <div
                    key={key}
                    style={{
                      ...(key.toLowerCase() === 'eid' ? { gridColumn: 'span 2' } : {}),
                      ...(key.toLowerCase() === 'localresname' ? { gridColumnStart: 1 } : {})
                    }}
                  >
                    <dt style={{ textTransform: 'capitalize' }}>{key.replace(/_/g, ' ')}</dt>
                    <dd style={{ wordBreak: 'break-word' }}>{String(val)}</dd>
                  </div>
                ))}
              </dl>
            );
          })() : isIndiaPostService && result && Array.isArray(result.response) && result.response.length > 0 ? (
            <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column' }}>
              {result.response.map((item, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === result.response.length - 1;
                return (
                  <div key={idx} style={{ display: 'flex', alignItems: 'stretch', gap: '14px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '18px', flexShrink: 0 }}>
                      <span style={{ fontSize: '14px', lineHeight: '20px', color: isFirst ? '#0f172a' : '#64748b' }}>
                        {isFirst ? '◆' : '◇'}
                      </span>
                      {!isLast && (
                        <div style={{ width: '2px', flex: 1, minHeight: '24px', background: '#cbd5e1', margin: '2px 0' }} />
                      )}
                    </div>
                    <div style={{ paddingBottom: isLast ? '0' : '16px', color: isFirst ? '#0f172a' : '#64748b', fontSize: '14px', lineHeight: '1.45' }}>
                      <div style={{ fontWeight: isFirst ? 600 : 400 }}>
                        {[item.office, item.event].filter(Boolean).join(', ')}
                      </div>
                      <div style={{ fontSize: '13px', marginTop: '2px' }}>
                        {[item.date, item.time].filter(Boolean).join(' ')}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <pre>{formatResponse(result)}</pre>
          )}
        </section>
      )}
    </section>
  );
};

export default StatusApiView;
