import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
    id: 'offline_aadhar_kyc',
    label: 'Aadhaar Paperless Offline e-KYC',
    badge: 'Paperless XML',
    description: 'Download and inspect secure offline paperless e-KYC ZIP/XML data without physical biometric devices.',
    iconType: 'offline_kyc',
    theme: 'indigo',
    features: ['Paperless XML / ZIP', 'No Biometric Required']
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
    if (initialView) return initialView;
    if (initialServiceId) return 'form';
    return 'cards';
  });

  const [serviceId, setServiceId] = useState(() => initialServiceId || STATUS_API_SERVICES[0].id);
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
  const isLightTheme = theme === 'light';
  const isAadhaarService = serviceId === 'aadhar_card_details_by_otp_api';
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
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setError('');
    setProviderError(null);
    setResult(null);

    let parameters;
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
    <section className={`status-api${isLightTheme ? '' : ' status-api--dark'}`}>
      {/* Back to Six Service Cards */}
      <div className="status-api-nav-bar">
        <button
          type="button"
          className="status-api-back-btn"
          onClick={handleBackToCards}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          <span>Back to Status Services</span>
        </button>

        <div className="status-api-gateway-badge">
          <span className="status-pulse-dot" />
          <span>CONNECTED TO PROVIDER GATEWAY</span>
        </div>
      </div>

      <header className="status-api__header">
        <div>
          <span className="status-api__eyebrow">PROVIDER TOOLS</span>
          <h2>Status API</h2>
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
            <label htmlFor="status-api-service">Choose a service</label>
            <select id="status-api-service" value={serviceId} onChange={handleServiceChange}>
              {STATUS_API_SERVICES.map(service => (
                <option key={service.id} value={service.id}>{service.label}</option>
              ))}
            </select>
          </div>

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
            {isSubmitting ? 'Checking…' : isAwaitingAadhaarOtp ? 'Verify OTP' : isAadhaarService ? 'Send OTP' : 'Run service'}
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
          <pre>{formatResponse(result)}</pre>
        </section>
      )}
    </section>
  );
};

export default StatusApiView;
