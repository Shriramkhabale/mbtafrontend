import React, { useState, useEffect, useRef, useCallback } from 'react';
import JsBarcode from 'jsbarcode';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { API_URL, apiFetch } from '../../utils/apiClient';
import './PanApplicationReceiptModal.css';

const INDIAN_STATE_CODES = {
  'JAMMU AND KASHMIR': '01',
  'HIMACHAL PRADESH': '02',
  'PUNJAB': '03',
  'CHANDIGARH': '04',
  'UTTARAKHAND': '05',
  'HARYANA': '06',
  'DELHI': '07',
  'RAJASTHAN': '08',
  'UTTAR PRADESH': '09',
  'BIHAR': '10',
  'SIKKIM': '11',
  'ARUNACHAL PRADESH': '12',
  'NAGALAND': '13',
  'MANIPUR': '14',
  'MIZORAM': '15',
  'TRIPURA': '16',
  'MEGHALAYA': '17',
  'ASSAM': '18',
  'WEST BENGAL': '19',
  'JHARKHAND': '20',
  'ODISHA': '21',
  'CHHATTISGARH': '22',
  'MADHYA PRADESH': '23',
  'GUJARAT': '24',
  'DAMAN AND DIU': '25',
  'DADRA AND NAGAR HAVELI': '26',
  'MAHARASHTRA': '27',
  'ANDHRA PRADESH': '28',
  'KARNATAKA': '29',
  'GOA': '30',
  'LAKSHADWEEP': '31',
  'KERALA': '32',
  'TAMIL NADU': '33',
  'PUDUCHERRY': '34',
  'ANDAMAN AND NICOBAR ISLANDS': '35',
  'TELANGANA': '36',
  'LADAKH': '37'
};

const formatReceiptDate = (d) => {
  if (!d) return new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatDob = (d) => {
  if (!d) return 'N/A';
  if (/^\d{2}-[a-zA-Z]{3}-\d{4}$/.test(String(d))) return d;
  const dt = new Date(d);
  if (!isNaN(dt.getTime())) {
    const day = String(dt.getDate()).padStart(2, '0');
    const mon = dt.toLocaleString('en-US', { month: 'short' }).toLowerCase();
    const yr = dt.getFullYear();
    return `${day}-${mon}-${yr}`;
  }
  return String(d);
};

const formatMobile = (m) => {
  if (!m) return 'N/A';
  const clean = String(m).replace(/^\+?91/, '').replace(/\D/g, '');
  return clean ? `91-${clean}` : 'N/A';
};

const formatState = (st) => {
  if (!st || st === 'PLEASE SELECT' || st === 'SELECT') return 'N/A';
  const upper = String(st).trim().toUpperCase();
  if (upper.includes('(')) return upper;
  const code = INDIAN_STATE_CODES[upper];
  return code ? `${upper} (${code})` : upper;
};

const parseFeeNumber = (v) => {
  if (v === '' || v === undefined || v === null) return 0;
  const clean = String(v).replace(/[^0-9.-]/g, '');
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : num;
};

export default function PanApplicationReceiptModal({ app, onClose, currentUser, isFreshSubmission = false }) {
  const overlayRef = useRef(null);
  const modalContainerRef = useRef(null);
  const modalBodyRef = useRef(null);
  const barcodeRef = useRef(null);
  const receiptRef = useRef(null);

  const [activeTab, setActiveTab] = useState('receipt'); // 'receipt' or 'shop_info'
  const [isDownloading, setIsDownloading] = useState(false);
  const [shopSavedMsg, setShopSavedMsg] = useState(false);

  // Shop / Retailer Information State (Prefilled & Editable)
  const [shopInfo, setShopInfo] = useState(() => {
    try {
      const saved = localStorage.getItem('mb_pan_receipt_shop_info');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      shopName: 'MB MITRA DIGITAL SERVICES',
      shopAddress: 'MAIN ROAD, ATHANI, KARNATAKA - 591304',
      mobileNumber: '9000827360',
      emailAddress: 'Matrubhoomiathan@gmail.com',
      agentLogo: ''
    };
  });

  // Extract application fields accurately matching PAN RECIPT (2).docx
  const getInitialReceiptData = useCallback((appData, currentShop) => {
    const details = appData?.details || {};
    const ack = appData?.ackNumber || details.ackNumber || 'MBM' + Date.now().toString().slice(-10);
    const rDate = formatReceiptDate(appData?.createdAt || appData?.submittedDate || new Date());

    const isCorrection = (appData?.applicationType || '').toLowerCase().includes('correction') || 
                         (details.applicationType || '').toLowerCase().includes('correction') || 
                         Boolean(details.panNumber);
    const panType = isCorrection ? 'CORRECTION PAN' : 'NEW PAN';
    const cat = (details.category || details.applicantStatus || 'INDIVIDUAL').toUpperCase();
    const appName = (appData?.applicantName || details.applicantName || details.nameOnCard || 'N/A').toUpperCase();
    const cardName = (details.nameOnCard || appData?.applicantName || 'N/A').toUpperCase();

    const fName = (
      appData?.fatherName || 
      details.fatherName || 
      (details.fatherFirstName ? `${details.fatherFirstName} ${details.fatherLastName || ''}`.trim() : '') || 
      'XYZ'
    ).toUpperCase();

    const mName = (
      details.motherName || 
      (details.motherFirstName ? `${details.motherFirstName} ${details.motherLastName || ''}`.trim() : '') || 
      'Not mentioned'
    );

    const dob = formatDob(appData?.dob || details.dob || details.dateOfIncorporation);
    const state = formatState(details.commState || details.state || details.districtState || 'KARNATAKA');
    const mob = formatMobile(appData?.mobileNumber || details.mobileNumber);
    const eml = appData?.email || details.email || currentShop?.emailAddress || 'Matrubhoomiathan@gmail.com';

    return {
      ackNumber: ack,
      receiptDate: rDate,
      panType: panType,
      category: cat,
      applicantName: appName,
      nameOnCard: cardName,
      fatherName: fName,
      motherName: mName,
      dob: dob,
      state: state,
      mobile: mob,
      email: eml,
      copyNote: 'Copy to be kept with application',
      mainTitle: 'MBTA Acknoledgement Receipt of PAN Application',
      companyBrandName: 'MBTA BUSINESS PRIVATE LIMITED',
      companyBrandSub: '(PAN-Centre Managed by NSDL)',
      feeLabelPan: 'PAN application fee',
      feePan: '107',
      feeLabelSgst: 'SGST %',
      feeSgst: '0.00',
      feeLabelOthers: 'Others',
      feeOthers: '8',
      feeLabelTotal: 'Total',
      feeTotal: '115.00',
      footerDisclaimer: 'This is a computer generated recieit and does not require signature'
    };
  }, []);

  const [receiptData, setReceiptData] = useState(() => getInitialReceiptData(app, shopInfo));
  const initialAppKeyRef = useRef(app?._id || app?.ackNumber || 'initial');

  // ONLY sync state if a completely different application is opened (prevents wiping user edits!)
  useEffect(() => {
    const currentKey = app?._id || app?.ackNumber;
    if (app && currentKey && currentKey !== initialAppKeyRef.current) {
      initialAppKeyRef.current = currentKey;
      setReceiptData(getInitialReceiptData(app, shopInfo));
    }
  }, [app, getInitialReceiptData, shopInfo]);

  // Lock body scroll while modal is open
  useEffect(() => {
    const originalBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = originalBodyOverflow;
    };
  }, []);

  // Fetch retailer profile on mount to prefill if not yet saved
  useEffect(() => {
    const fetchRetailerProfile = async () => {
      const userToFetch = currentUser || localStorage.getItem('currentUser') || sessionStorage.getItem('currentUser');
      if (!userToFetch) return;

      try {
        const res = await apiFetch(`${API_URL}/api/users/${userToFetch}`);
        if (res && res.ok) {
          const userData = await res.json();
          setShopInfo(prev => {
            const hasCustomSaved = localStorage.getItem('mb_pan_receipt_shop_info');
            if (hasCustomSaved) return prev;
            const updated = {
              shopName: userData.shopName || userData.name || prev.shopName,
              shopAddress: userData.businessAddress || prev.shopAddress,
              mobileNumber: userData.mobile || prev.mobileNumber,
              emailAddress: userData.email || prev.emailAddress,
              agentLogo: userData.agentLogo || userData.logo || prev.agentLogo
            };
            return updated;
          });
        }
      } catch (err) {
        console.warn('Could not fetch retailer profile:', err);
      }
    };

    fetchRetailerProfile();
  }, [currentUser]);

  // Render Barcode dynamically whenever ackNumber changes (Compact height 24px)
  useEffect(() => {
    if (barcodeRef.current && receiptData.ackNumber) {
      try {
        JsBarcode(barcodeRef.current, String(receiptData.ackNumber).trim(), {
          format: 'CODE128',
          width: 1.4,
          height: 24,
          displayValue: false,
          margin: 0,
          background: 'transparent',
          lineColor: '#000000'
        });
      } catch (err) {
        console.warn('Barcode render error:', err);
      }
    }
  }, [receiptData.ackNumber, activeTab]);

  // Field change handler for receipt table - recalculates Total automatically when fees change
  const handleFieldChange = (field, value) => {
    setReceiptData(prev => {
      const updated = { ...prev, [field]: value };
      
      // Auto-recalculate Total whenever any fee component is changed
      if (field === 'feePan' || field === 'feeSgst' || field === 'feeOthers') {
        const panFee = field === 'feePan' ? parseFeeNumber(value) : parseFeeNumber(updated.feePan);
        const sgstFee = field === 'feeSgst' ? parseFeeNumber(value) : parseFeeNumber(updated.feeSgst);
        const othersFee = field === 'feeOthers' ? parseFeeNumber(value) : parseFeeNumber(updated.feeOthers);
        const sum = panFee + sgstFee + othersFee;
        updated.feeTotal = sum.toFixed(2);
      }

      return updated;
    });
  };

  // Field change handler for shop header
  const handleShopChange = (field, value) => {
    setShopInfo(prev => {
      const updated = { ...prev, [field]: value };
      try {
        localStorage.setItem('mb_pan_receipt_shop_info', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  // Handle Agent Logo Upload
  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      handleShopChange('agentLogo', event.target.result);
    };
    reader.readAsDataURL(file);
  };

  // Reset to original application values
  const handleResetToOriginal = () => {
    setReceiptData(getInitialReceiptData(app, shopInfo));
  };

  // Save Shop Info from the Tab
  const handleSaveShopInfo = () => {
    try {
      localStorage.setItem('mb_pan_receipt_shop_info', JSON.stringify(shopInfo));
      setShopSavedMsg(true);
      setTimeout(() => setShopSavedMsg(false), 2500);
      setActiveTab('receipt');
    } catch (err) {
      console.error('Error saving shop info:', err);
    }
  };

  // ROCK-SOLID PRINT HANDLER (Fixes Blank Print Preview completely using isolated iframe)
  const handlePrintReceipt = () => {
    const receiptElement = receiptRef.current;
    if (!receiptElement) return;

    // Clone receipt and convert all inputs to pure, clean text spans
    const printClone = receiptElement.cloneNode(true);
    const inputs = printClone.querySelectorAll('.pan-doc-inline-input');
    inputs.forEach((inp) => {
      const span = document.createElement('span');
      span.textContent = inp.value || '';
      span.className = inp.className;
      span.style.display = 'inline-block';
      span.style.width = '100%';
      span.style.border = 'none';
      span.style.background = 'transparent';
      span.style.padding = '0';
      span.style.margin = '0';
      span.style.lineHeight = '1.3';
      span.style.fontFamily = 'Arial, sans-serif';
      span.style.color = '#000000';
      span.style.fontSize = window.getComputedStyle(inp).fontSize || '10px';
      span.style.fontWeight = inp.classList.contains('font-bold') ? '700' : 'normal';
      if (inp.classList.contains('text-center')) span.style.textAlign = 'center';
      if (inp.classList.contains('text-right')) span.style.textAlign = 'right';

      inp.parentNode.replaceChild(span, inp);
    });

    // Remove upload logo placeholder button in print
    const uploadBtn = printClone.querySelector('.pan-doc-agent-logo-placeholder');
    if (uploadBtn) {
      uploadBtn.style.display = 'none';
    }

    // Create an isolated hidden print iframe
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>PAN Application Receipt - ${receiptData.ackNumber}</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 8mm 12mm;
            }
            * {
              box-sizing: border-box;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            body {
              margin: 0;
              padding: 0;
              background: #ffffff;
              color: #000000;
              font-family: Arial, sans-serif;
            }
            .pan-receipt-print-area {
              width: 100%;
              max-width: 100%;
              margin: 0 auto;
              padding: 0;
              background: #ffffff;
              color: #000000;
              border: none !important;
              box-shadow: none !important;
            }
            .pan-doc-header-table {
              width: 100%;
              margin-bottom: 4px;
              border-collapse: collapse;
            }
            .pan-doc-header-table td {
              padding: 2px 4px;
              vertical-align: middle;
            }
            .pan-doc-logo-left {
              width: 110px;
              text-align: left;
            }
            .pan-doc-logo-left img {
              max-height: 42px;
              max-width: 105px;
              object-fit: contain;
            }
            .pan-doc-shop-center {
              text-align: center;
            }
            .pan-doc-shop-name-input {
              font-size: 14px;
              font-weight: 800;
              text-transform: uppercase;
              color: #000000;
              margin: 0 0 1px 0;
              display: block;
            }
            .pan-doc-shop-details-input {
              font-size: 9.5px;
              color: #222222;
              margin: 0;
              display: block;
              line-height: 1.25;
            }
            .pan-doc-shop-contact-line {
              font-size: 9.5px;
              color: #222222;
              margin-top: 1px;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            .pan-doc-logo-right {
              width: 110px;
              text-align: right;
            }
            .pan-doc-logo-right img {
              max-height: 42px;
              max-width: 105px;
              object-fit: contain;
            }
            .pan-doc-main-table {
              width: 100%;
              border-collapse: collapse;
              border: 1.5px solid #000000;
              font-size: 10.5px;
              color: #000000;
              margin-top: 3px;
            }
            .pan-doc-main-table th,
            .pan-doc-main-table td {
              border: 1px solid #000000;
              padding: 3.5px 6px;
              vertical-align: middle;
            }
            .pan-doc-title-row {
              background: #f1f5f9;
              border-bottom: 1.5px solid #000000;
            }
            .pan-doc-copy-note {
              font-size: 8.5px;
              text-align: right;
              margin: 0;
              font-style: italic;
            }
            .pan-doc-title-input {
              font-size: 13px;
              font-weight: 800;
              text-align: center;
              display: block;
            }
            .pan-doc-barcode-container {
              display: flex;
              flex-direction: column;
              align-items: flex-start;
              padding: 1px 0;
            }
            .pan-doc-barcode-svg {
              height: 28px;
              max-width: 100%;
              margin-bottom: 1px;
            }
            .pan-doc-ack-date-line {
              display: flex;
              justify-content: space-between;
              width: 100%;
              font-size: 10.5px;
            }
            .pan-doc-label-cell {
              font-weight: 700;
              width: 25%;
              background: #fafafa;
            }
            .pan-doc-value-cell {
              font-weight: 600;
            }
            .pan-doc-brand-cell {
              font-weight: 800;
              font-size: 10.5px;
              text-align: center;
              background: #f8fafc;
              line-height: 1.35;
              padding: 6px 8px;
            }
            .pan-doc-fee-label {
              font-weight: 600;
              text-align: center;
            }
            .pan-doc-fee-val {
              text-align: center;
              font-weight: 700;
              width: 75px;
            }
            .pan-doc-footer-row {
              text-align: center;
              font-size: 9px;
              font-style: italic;
              color: #333333;
              padding: 3px 6px;
              background: #fafafa;
            }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .font-bold { font-weight: 700; }
          </style>
        </head>
        <body>
          ${printClone.outerHTML}
        </body>
      </html>
    `);
    doc.close();

    // Trigger print once iframe document is parsed
    setTimeout(() => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch (e) {
        console.error('Print iframe error:', e);
        window.print();
      }
      setTimeout(() => {
        iframe.remove();
      }, 1500);
    }, 250);
  };

  // CRYSTAL-CLEAR DOWNLOAD PDF HANDLER (Fixes chopped/garbled text completely)
  const handleDownloadPdf = async () => {
    if (!receiptRef.current) return;
    setIsDownloading(true);
    try {
      const canvas = await html2canvas(receiptRef.current, {
        scale: 2.5,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc) => {
          // 1. Style print area properly for PDF rendering
          const clonedArea = clonedDoc.querySelector('.pan-receipt-print-area');
          if (clonedArea) {
            clonedArea.style.width = '720px';
            clonedArea.style.maxWidth = '720px';
            clonedArea.style.padding = '14px 18px';
            clonedArea.style.border = '1px solid #000000';
            clonedArea.style.boxShadow = 'none';
            clonedArea.style.background = '#ffffff';
          }

          // 2. Hide upload logo button in PDF
          const uploadBtn = clonedDoc.querySelector('.pan-doc-agent-logo-placeholder');
          if (uploadBtn) {
            uploadBtn.style.display = 'none';
          }

          // 3. CRITICAL: Replace all <input> elements with clean <span> elements!
          // This eliminates html2canvas's input-clipping bug completely, producing crisp full characters!
          const clonedInputs = clonedDoc.querySelectorAll('.pan-doc-inline-input');
          clonedInputs.forEach((inp) => {
            const span = clonedDoc.createElement('span');
            span.textContent = inp.value || '';
            span.className = inp.className;
            span.style.display = 'inline-block';
            span.style.width = '100%';
            span.style.border = 'none';
            span.style.background = 'transparent';
            span.style.boxShadow = 'none';
            span.style.outline = 'none';
            span.style.padding = '2px 0';
            span.style.margin = '0';
            span.style.lineHeight = '1.35';
            span.style.fontFamily = 'Arial, sans-serif';
            span.style.color = '#000000';
            span.style.fontSize = window.getComputedStyle(inp).fontSize || '10.5px';
            span.style.fontWeight = inp.classList.contains('font-bold') ? '700' : 'normal';
            if (inp.classList.contains('text-center')) span.style.textAlign = 'center';
            if (inp.classList.contains('text-right')) span.style.textAlign = 'right';

            inp.parentNode.replaceChild(span, inp);
          });

          // 4. Ensure table cells have proper padding and full line height in cloned document
          const cells = clonedDoc.querySelectorAll('.pan-doc-main-table td, .pan-doc-main-table th');
          cells.forEach((cell) => {
            cell.style.padding = '3.5px 6px';
            cell.style.lineHeight = '1.35';
            cell.style.verticalAlign = 'middle';
          });
        }
      });

      const imgData = canvas.toDataURL('image/png', 1.0);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const margin = 12;
      const contentWidth = pdfWidth - (margin * 2);
      const contentHeight = (canvas.height * contentWidth) / canvas.width;
      
      pdf.addImage(imgData, 'PNG', margin, 10, contentWidth, contentHeight);
      pdf.save(`PAN_Receipt_${receiptData.ackNumber}.pdf`);
    } catch (err) {
      console.error('PDF generation error:', err);
      handlePrintReceipt();
    } finally {
      setIsDownloading(false);
    }
  };

  if (!app) return null;

  return (
    <div className="pan-receipt-modal-overlay no-print-overlay" ref={overlayRef} onClick={onClose}>
      <div className="pan-receipt-modal-container" ref={modalContainerRef} onClick={e => e.stopPropagation()}>
        
        {/* Modal Top Header Bar */}
        <div className="pan-receipt-modal-header no-print">
          <div className="pan-receipt-modal-title-wrap">
            <div className="pan-receipt-modal-icon">🧾</div>
            <div>
              <h3 className="pan-receipt-modal-title">PAN Application Acknowledgement Receipt</h3>
              <div className="pan-receipt-modal-subtitle">
                Official NSDL format customer acknowledgement receipt
              </div>
            </div>
          </div>
          <button
            type="button"
            className="pan-receipt-modal-close-btn"
            onClick={onClose}
            title="Close"
          >
            ✕
          </button>
        </div>

        {/* Modal Tabs Bar (With inline edit hint & reset) */}
        <div className="pan-receipt-tabs-bar no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              className={`pan-receipt-tab-btn ${activeTab === 'receipt' ? 'active' : ''}`}
              onClick={() => setActiveTab('receipt')}
            >
              <span>📄</span>
              <span>Receipt Preview & Edit</span>
            </button>
            <button
              type="button"
              className={`pan-receipt-tab-btn ${activeTab === 'shop_info' ? 'active' : ''}`}
              onClick={() => setActiveTab('shop_info')}
            >
              <span>🏪</span>
              <span>Edit Shop / Retailer Header</span>
            </button>
          </div>

          {activeTab === 'receipt' && (
            <div className="pan-receipt-tabs-right-hint">
              <span>✏️ Click any field to edit</span>
              <button
                type="button"
                className="pan-receipt-reset-btn"
                onClick={handleResetToOriginal}
                title="Reset receipt fields to original submitted data"
              >
                ↺ Reset
              </button>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="pan-receipt-modal-body" ref={modalBodyRef}>
          
          {/* Fresh Submission Success Banner (Compact) */}
          {isFreshSubmission && (
            <div className="pan-receipt-success-banner no-print">
              <div className="pan-receipt-success-left">
                <span>✅</span>
                <span>PAN Card Application Submitted Successfully!</span>
              </div>
              <div className="pan-receipt-success-badge">
                Ack No: {receiptData.ackNumber}
              </div>
            </div>
          )}

          {/* TAB 1: Shop & Header Settings */}
          {activeTab === 'shop_info' && (
            <div className="pan-receipt-form-card no-print">
              <div style={{ marginBottom: '12px', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px' }}>
                <h4 style={{ margin: '0 0 2px 0', fontSize: '14px', color: '#0f172a', fontWeight: '800' }}>
                  Retailer / Shop Header Configuration
                </h4>
                <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b' }}>
                  These details appear at the top header of the customer's PAN receipt and are remembered.
                </p>
              </div>

              <div className="pan-receipt-form-grid">
                <div className="pan-receipt-form-group">
                  <label className="pan-receipt-label">Shop Name</label>
                  <input
                    type="text"
                    name="shopName"
                    value={shopInfo.shopName}
                    onChange={(e) => handleShopChange('shopName', e.target.value)}
                    className="pan-receipt-input"
                    placeholder="Enter Shop or Business Name"
                  />
                </div>

                <div className="pan-receipt-form-group">
                  <label className="pan-receipt-label">Mobile Number</label>
                  <input
                    type="text"
                    name="mobileNumber"
                    value={shopInfo.mobileNumber}
                    onChange={(e) => handleShopChange('mobileNumber', e.target.value)}
                    className="pan-receipt-input"
                    placeholder="Enter Shop Contact Number"
                  />
                </div>

                <div className="pan-receipt-form-group">
                  <label className="pan-receipt-label">Email Address</label>
                  <input
                    type="email"
                    name="emailAddress"
                    value={shopInfo.emailAddress}
                    onChange={(e) => handleShopChange('emailAddress', e.target.value)}
                    className="pan-receipt-input"
                    placeholder="Enter Shop Email Address"
                  />
                </div>

                <div className="pan-receipt-form-group">
                  <label className="pan-receipt-label">Agent Logo (Optional)</label>
                  <div className="pan-receipt-logo-upload-wrap">
                    <div className="pan-receipt-logo-preview">
                      {shopInfo.agentLogo ? (
                        <img src={shopInfo.agentLogo} alt="Agent Logo" />
                      ) : (
                        <span style={{ fontSize: '9px', color: '#94a3b8' }}>No Logo</span>
                      )}
                    </div>
                    <div style={{ flex: 1 }}>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        style={{ fontSize: '11px', width: '100%' }}
                      />
                      {shopInfo.agentLogo && (
                        <button
                          type="button"
                          onClick={() => handleShopChange('agentLogo', '')}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#dc2626',
                            fontSize: '10.5px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            marginTop: '2px',
                            padding: 0
                          }}
                        >
                          Remove Logo
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pan-receipt-form-group full-width">
                  <label className="pan-receipt-label">Shop Address</label>
                  <input
                    type="text"
                    name="shopAddress"
                    value={shopInfo.shopAddress}
                    onChange={(e) => handleShopChange('shopAddress', e.target.value)}
                    className="pan-receipt-input"
                    placeholder="Enter full shop address (e.g. Shop No 4, Main Road, City, State - PIN)"
                  />
                </div>
              </div>

              <div style={{ marginTop: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  onClick={handleSaveShopInfo}
                  className="pan-receipt-action-btn pan-receipt-btn-primary"
                >
                  💾 Save & Preview Receipt
                </button>
                {shopSavedMsg && (
                  <span style={{ color: '#16a34a', fontWeight: '700', fontSize: '12px' }}>
                    ✓ Shop details saved successfully!
                  </span>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: EXACT COMPACT RECEIPT DOCUMENT (Matching PAN RECIPT (2).docx without scrolling) */}
          {activeTab === 'receipt' && (
            <div className="pan-receipt-print-area" ref={receiptRef}>
              
              {/* Header matching header1.xml with editable shop details */}
              <table className="pan-doc-header-table">
                <tbody>
                  <tr>
                    <td className="pan-doc-logo-left">
                      <img src="/logo.png" alt="Admin Logo" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                    </td>
                    <td className="pan-doc-shop-center">
                      <input
                        type="text"
                        className="pan-doc-inline-input pan-doc-shop-name-input text-center font-bold"
                        value={shopInfo.shopName}
                        onChange={(e) => handleShopChange('shopName', e.target.value)}
                        title="Click to edit Shop Name"
                        placeholder="SHOP NAME"
                      />
                      <input
                        type="text"
                        className="pan-doc-inline-input pan-doc-shop-details-input text-center"
                        value={shopInfo.shopAddress}
                        onChange={(e) => handleShopChange('shopAddress', e.target.value)}
                        title="Click to edit Shop Address"
                        placeholder="Shop Address"
                      />
                      <div className="pan-doc-shop-contact-line">
                        <span>MOB:&nbsp;</span>
                        <input
                          type="text"
                          className="pan-doc-inline-input pan-doc-contact-input text-center"
                          value={shopInfo.mobileNumber}
                          onChange={(e) => handleShopChange('mobileNumber', e.target.value)}
                          title="Click to edit Shop Mobile Number"
                          placeholder="Mobile"
                          style={{ width: '95px' }}
                        />
                        <span>&nbsp;|&nbsp;EMAIL:&nbsp;</span>
                        <input
                          type="text"
                          className="pan-doc-inline-input pan-doc-contact-input text-center"
                          value={shopInfo.emailAddress}
                          onChange={(e) => handleShopChange('emailAddress', e.target.value)}
                          title="Click to edit Shop Email"
                          placeholder="Email"
                          style={{ width: '160px' }}
                        />
                      </div>
                    </td>
                    <td className="pan-doc-logo-right">
                      <label className="pan-doc-agent-logo-label" title="Click to upload/change Agent Logo">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          style={{ display: 'none' }}
                        />
                        {shopInfo.agentLogo ? (
                          <img src={shopInfo.agentLogo} alt="Agent Logo" />
                        ) : (
                          <div className="pan-doc-agent-logo-placeholder">
                            AGENT LOGO<br />
                            <span style={{ fontSize: '7.5px', color: '#64748b' }}>+ Upload</span>
                          </div>
                        )}
                      </label>
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* SINGLE BORDERED TABLE MATCHING EXACT STRUCTURE OF PAN RECIPT (2).docx */}
              <table className="pan-doc-main-table">
                <tbody>
                  {/* Row 1: Header banner spanning all 7 cols */}
                  <tr className="pan-doc-title-row">
                    <td colSpan="7">
                      <div className="pan-doc-copy-note">
                        <input
                          type="text"
                          className="pan-doc-inline-input text-right font-italic"
                          style={{ fontStyle: 'italic', fontSize: '8.5px', color: '#334155' }}
                          value={receiptData.copyNote}
                          onChange={(e) => handleFieldChange('copyNote', e.target.value)}
                          title="Click to edit copy note"
                        />
                      </div>
                      <div className="pan-doc-title-heading-wrap">
                        <input
                          type="text"
                          className="pan-doc-inline-input pan-doc-title-input text-center font-bold"
                          value={receiptData.mainTitle}
                          onChange={(e) => handleFieldChange('mainTitle', e.target.value)}
                          title="Click to edit receipt title"
                        />
                      </div>
                    </td>
                  </tr>

                  {/* Row 2: MBTA Acknoledgement NO & Barcode + Date */}
                  <tr>
                    <td colSpan="2" className="pan-doc-label-cell">
                      MBTA Acknoledgement NO
                    </td>
                    <td colSpan="5">
                      <div className="pan-doc-barcode-container">
                        <svg ref={barcodeRef} className="pan-doc-barcode-svg"></svg>
                        <div className="pan-doc-ack-date-line">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                            <strong>N-</strong>
                            <input
                              type="text"
                              className="pan-doc-inline-input pan-doc-ack-input font-bold"
                              value={receiptData.ackNumber}
                              onChange={(e) => handleFieldChange('ackNumber', e.target.value)}
                              title="Click to edit Acknowledgement Number (barcode updates automatically)"
                            />
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                            <strong>Date- </strong>
                            <input
                              type="text"
                              className="pan-doc-inline-input pan-doc-date-input"
                              value={receiptData.receiptDate}
                              onChange={(e) => handleFieldChange('receiptDate', e.target.value)}
                              title="Click to edit receipt date"
                            />
                          </span>
                        </div>
                      </div>
                    </td>
                  </tr>

                  {/* Row 3: PAN */}
                  <tr>
                    <td colSpan="2" className="pan-doc-label-cell">PAN</td>
                    <td colSpan="5" className="pan-doc-value-cell">
                      <input
                        type="text"
                        className="pan-doc-inline-input font-bold"
                        value={receiptData.panType}
                        onChange={(e) => handleFieldChange('panType', e.target.value)}
                        title="Click to edit PAN type (e.g. NEW PAN / CORRECTION PAN)"
                      />
                    </td>
                  </tr>

                  {/* Row 4: Category */}
                  <tr>
                    <td colSpan="2" className="pan-doc-label-cell">Category</td>
                    <td colSpan="5" className="pan-doc-value-cell">
                      <input
                        type="text"
                        className="pan-doc-inline-input font-bold"
                        value={receiptData.category}
                        onChange={(e) => handleFieldChange('category', e.target.value)}
                        title="Click to edit Category"
                      />
                    </td>
                  </tr>

                  {/* Row 5: Applicant’s Name */}
                  <tr>
                    <td colSpan="2" className="pan-doc-label-cell">Applicant’s Name</td>
                    <td colSpan="5" className="pan-doc-value-cell">
                      <input
                        type="text"
                        className="pan-doc-inline-input font-bold"
                        value={receiptData.applicantName}
                        onChange={(e) => handleFieldChange('applicantName', e.target.value)}
                        title="Click to edit Applicant's Name"
                      />
                    </td>
                  </tr>

                  {/* Row 6: Name on Card */}
                  <tr>
                    <td colSpan="2" className="pan-doc-label-cell">Name on Card</td>
                    <td colSpan="5" className="pan-doc-value-cell">
                      <input
                        type="text"
                        className="pan-doc-inline-input font-bold"
                        value={receiptData.nameOnCard}
                        onChange={(e) => handleFieldChange('nameOnCard', e.target.value)}
                        title="Click to edit Name on Card"
                      />
                    </td>
                  </tr>

                  {/* Row 7: Father’s Name */}
                  <tr>
                    <td colSpan="2" className="pan-doc-label-cell">Father’s Name</td>
                    <td colSpan="5" className="pan-doc-value-cell">
                      <input
                        type="text"
                        className="pan-doc-inline-input font-bold"
                        value={receiptData.fatherName}
                        onChange={(e) => handleFieldChange('fatherName', e.target.value)}
                        title="Click to edit Father's Name"
                      />
                    </td>
                  </tr>

                  {/* Row 8: Mother’s Name */}
                  <tr>
                    <td colSpan="2" className="pan-doc-label-cell">Mother’s Name</td>
                    <td colSpan="5" className="pan-doc-value-cell">
                      <input
                        type="text"
                        className="pan-doc-inline-input"
                        value={receiptData.motherName}
                        onChange={(e) => handleFieldChange('motherName', e.target.value)}
                        title="Click to edit Mother's Name"
                      />
                    </td>
                  </tr>

                  {/* Row 9: Date Of Birth & Communication Address State */}
                  <tr>
                    <td colSpan="1" className="pan-doc-label-cell" style={{ width: '16%' }}>Date Of Birth</td>
                    <td colSpan="1" className="pan-doc-value-cell" style={{ width: '18%' }}>
                      <input
                        type="text"
                        className="pan-doc-inline-input font-bold"
                        value={receiptData.dob}
                        onChange={(e) => handleFieldChange('dob', e.target.value)}
                        title="Click to edit Date Of Birth"
                      />
                    </td>
                    <td colSpan="3" className="pan-doc-label-cell" style={{ width: '38%' }}>Communication Address State</td>
                    <td colSpan="2" className="pan-doc-value-cell" style={{ width: '28%' }}>
                      <input
                        type="text"
                        className="pan-doc-inline-input font-bold"
                        value={receiptData.state}
                        onChange={(e) => handleFieldChange('state', e.target.value)}
                        title="Click to edit Communication Address State"
                      />
                    </td>
                  </tr>

                  {/* Row 10: Telephone/ Mobile & E-mail-ID */}
                  <tr>
                    <td colSpan="1" className="pan-doc-label-cell">Telephone/ Mobile</td>
                    <td colSpan="1" className="pan-doc-value-cell">
                      <input
                        type="text"
                        className="pan-doc-inline-input font-bold"
                        value={receiptData.mobile}
                        onChange={(e) => handleFieldChange('mobile', e.target.value)}
                        title="Click to edit Telephone / Mobile"
                      />
                    </td>
                    <td colSpan="2" className="pan-doc-label-cell">E-mail-ID</td>
                    <td colSpan="3" className="pan-doc-value-cell">
                      <input
                        type="text"
                        className="pan-doc-inline-input"
                        value={receiptData.email}
                        onChange={(e) => handleFieldChange('email', e.target.value)}
                        title="Click to edit Email Address"
                      />
                    </td>
                  </tr>

                  {/* Rows 11-14: Left brand cell (rowspan 4) & Fee breakdown */}
                  <tr>
                    <td colSpan="3" rowSpan="4" className="pan-doc-brand-cell">
                      <input
                        type="text"
                        className="pan-doc-inline-input text-center font-bold"
                        value={receiptData.companyBrandName}
                        onChange={(e) => handleFieldChange('companyBrandName', e.target.value)}
                        title="Click to edit company name"
                      />
                      <input
                        type="text"
                        className="pan-doc-inline-input text-center"
                        style={{ fontSize: '9.5px', marginTop: '1px', color: '#334155' }}
                        value={receiptData.companyBrandSub}
                        onChange={(e) => handleFieldChange('companyBrandSub', e.target.value)}
                        title="Click to edit brand subtext"
                      />
                    </td>
                    <td colSpan="3" className="pan-doc-fee-label">
                      <input
                        type="text"
                        className="pan-doc-inline-input text-center"
                        value={receiptData.feeLabelPan}
                        onChange={(e) => handleFieldChange('feeLabelPan', e.target.value)}
                        title="Click to edit Fee Label"
                      />
                    </td>
                    <td colSpan="1" className="pan-doc-fee-val">
                      <input
                        type="text"
                        className="pan-doc-inline-input text-center font-bold"
                        value={receiptData.feePan}
                        onChange={(e) => handleFieldChange('feePan', e.target.value)}
                        title="Click to edit PAN application fee (Total will update automatically)"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td colSpan="3" className="pan-doc-fee-label">
                      <input
                        type="text"
                        className="pan-doc-inline-input text-center"
                        value={receiptData.feeLabelSgst}
                        onChange={(e) => handleFieldChange('feeLabelSgst', e.target.value)}
                        title="Click to edit SGST Label"
                      />
                    </td>
                    <td colSpan="1" className="pan-doc-fee-val">
                      <input
                        type="text"
                        className="pan-doc-inline-input text-center"
                        value={receiptData.feeSgst}
                        onChange={(e) => handleFieldChange('feeSgst', e.target.value)}
                        title="Click to edit SGST (Total will update automatically)"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td colSpan="3" className="pan-doc-fee-label">
                      <input
                        type="text"
                        className="pan-doc-inline-input text-center"
                        value={receiptData.feeLabelOthers}
                        onChange={(e) => handleFieldChange('feeLabelOthers', e.target.value)}
                        title="Click to edit Others / Service Fee Label"
                      />
                    </td>
                    <td colSpan="1" className="pan-doc-fee-val">
                      <input
                        type="text"
                        className="pan-doc-inline-input text-center"
                        value={receiptData.feeOthers}
                        onChange={(e) => handleFieldChange('feeOthers', e.target.value)}
                        title="Click to edit Others / Service Fee (Total will update automatically)"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td colSpan="3" className="pan-doc-fee-label" style={{ fontWeight: '800' }}>
                      <input
                        type="text"
                        className="pan-doc-inline-input text-center font-bold"
                        style={{ fontWeight: '800' }}
                        value={receiptData.feeLabelTotal}
                        onChange={(e) => handleFieldChange('feeLabelTotal', e.target.value)}
                        title="Click to edit Total Label"
                      />
                    </td>
                    <td colSpan="1" className="pan-doc-fee-val" style={{ fontWeight: '800' }}>
                      <input
                        type="text"
                        className="pan-doc-inline-input text-center font-bold"
                        style={{ fontWeight: '800', color: '#0f172a' }}
                        value={receiptData.feeTotal}
                        onChange={(e) => handleFieldChange('feeTotal', e.target.value)}
                        title="Total fee (updates automatically from fees above, or edit directly)"
                      />
                    </td>
                  </tr>

                  {/* Row 15: Computer generated disclaimer */}
                  <tr>
                    <td colSpan="7" className="pan-doc-footer-row">
                      <input
                        type="text"
                        className="pan-doc-inline-input text-center pan-doc-footer-input"
                        value={receiptData.footerDisclaimer}
                        onChange={(e) => handleFieldChange('footerDisclaimer', e.target.value)}
                        title="Click to edit disclaimer"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

        </div>

        {/* Modal Bottom Actions Bar */}
        <div className="pan-receipt-modal-actions no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="pan-receipt-action-btn pan-receipt-btn-outline"
              onClick={() => setActiveTab(activeTab === 'shop_info' ? 'receipt' : 'shop_info')}
            >
              <span>{activeTab === 'shop_info' ? '📄 View Receipt' : '✏️ Edit Shop Header'}</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="pan-receipt-action-btn pan-receipt-btn-secondary"
              onClick={handleDownloadPdf}
              disabled={isDownloading}
            >
              <span>{isDownloading ? '⏳ Generating PDF...' : '📥 Download PDF'}</span>
            </button>

            <button
              type="button"
              className="pan-receipt-action-btn pan-receipt-btn-primary"
              onClick={handlePrintReceipt}
            >
              <span>🖨️ Print Receipt</span>
            </button>

            <button
              type="button"
              className="pan-receipt-action-btn pan-receipt-btn-outline"
              onClick={onClose}
            >
              <span>Done</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
