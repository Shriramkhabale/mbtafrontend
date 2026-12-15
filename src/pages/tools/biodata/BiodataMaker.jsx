import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  BIODATA_TYPES,
  BIODATA_TEMPLATES,
  SAMPLE_BIODATA_DATA,
  EMPTY_BIODATA_DATA,
  DEFAULT_BIODATA_DESIGN
} from './biodataData';
import BiodataPreviewRenderer from './BiodataPreviewRenderer';

const calcAgeFromDob = (dobStr) => {
  if (!dobStr) return '';
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age >= 0 ? `${age} Years` : '';
};

const BiodataMaker = ({ onClose, theme }) => {
  const isDark = theme === 'dark';

  const [view, setView] = useState('templates'); // 'templates' | 'editor'
  const [biodataType, setBiodataType] = useState('matrimonial');
  const [selectedTemplateId, setSelectedTemplateId] = useState('classic');
  const [previewModalTemplate, setPreviewModalTemplate] = useState(null);
  const [activeTab, setActiveTab] = useState('personal');
  const [mobileShowPreview, setMobileShowPreview] = useState(false);

  const [data, setData] = useState(EMPTY_BIODATA_DATA);
  const [design, setDesign] = useState(DEFAULT_BIODATA_DESIGN);
  const [isDownloading, setIsDownloading] = useState(false);

  const previewRef = useRef(null);

  const selectTemplate = (tpl) => {
    setSelectedTemplateId(tpl.id);
    setDesign((prev) => ({
      ...prev,
      mainColor: tpl.mainColor,
      headingColor: tpl.headingColor,
      fontFamily: tpl.fontFamily,
      borderStyle: tpl.borderStyle
    }));
    setView('editor');
  };

  const updateGroup = (group, field, value) => {
    setData((prev) => {
      const updated = { ...prev[group], [field]: value };
      if (group === 'personal' && field === 'dob') {
        const autoAge = calcAgeFromDob(value);
        if (autoAge) updated.age = autoAge;
      }
      return { ...prev, [group]: updated };
    });
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => updateGroup('personal', 'photo', reader.result);
    reader.readAsDataURL(file);
  };

  const addEducation = () => {
    setData((prev) => ({
      ...prev,
      education: [
        ...prev.education,
        { qualification: '', degree: '', specialization: '', institution: '', university: '', passingYear: '', score: '' }
      ]
    }));
  };

  const updateEducation = (idx, field, value) => {
    setData((prev) => ({
      ...prev,
      education: prev.education.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    }));
  };

  const removeEducation = (idx) => {
    if (!window.confirm('Remove this education record?')) return;
    setData((prev) => ({
      ...prev,
      education: prev.education.filter((_, i) => i !== idx)
    }));
  };

  const handleResetBiodata = () => {
    if (!window.confirm('Clear all entered biodata information?')) return;
    setData(EMPTY_BIODATA_DATA);
  };

  const moveSectionOrder = (idx, dir) => {
    const next = [...design.sectionOrder];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setDesign((prev) => ({ ...prev, sectionOrder: next }));
  };

  const handleDownloadPdf = async () => {
    if (!previewRef.current) return;
    setIsDownloading(true);
    try {
      const canvas = await html2canvas(previewRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff'
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfW = 210;
      const pdfH = 297;
      const imgH = (canvas.height * pdfW) / canvas.width;

      let heightLeft = imgH;
      let position = 0;
      pdf.addImage(imgData, 'PNG', 0, position, pdfW, imgH);
      heightLeft -= pdfH;

      while (heightLeft > 2) {
        position -= pdfH;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfW, imgH);
        heightLeft -= pdfH;
      }

      const fileName = (data.personal.fullName || 'biodata')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      pdf.save(`${fileName}-${selectedTemplateId}.pdf`);
    } catch (err) {
      alert('Failed to generate PDF: ' + (err.message || 'Unknown error'));
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    if (!previewRef.current) return;
    const printWin = window.open('', '_blank', 'width=900,height=1100');
    if (!printWin) return;
    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${data.personal.fullName || 'Biodata'} - Print</title>
          <style>
            @page { size: A4; margin: 0; }
            body { margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          </style>
        </head>
        <body>${previewRef.current.outerHTML}</body>
      </html>
    `);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      printWin.print();
      printWin.close();
    }, 300);
  };

  const editorTabs = [
    { id: 'personal', label: 'Personal' },
    ...(biodataType !== 'professional' ? [{ id: 'religious', label: 'Religious' }] : []),
    { id: 'education', label: 'Education' },
    { id: 'occupation', label: 'Occupation' },
    { id: 'family', label: 'Family' },
    ...(biodataType === 'matrimonial' ? [{ id: 'partner', label: 'Partner Pref.' }] : []),
    { id: 'contact', label: 'Contact' },
    { id: 'additional', label: 'Additional' },
    { id: 'design', label: 'Design' }
  ];

  const brandOrange = '#ea580c';
  const pageBg = isDark ? '#0f172a' : '#fafaf9';
  const cardBg = isDark ? '#1e293b' : '#ffffff';
  const borderCol = isDark ? '#334155' : '#e2e8f0';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#64748b';

  const inputStyle = {
    width: '100%',
    padding: '8px 10px',
    borderRadius: '8px',
    border: `1px solid ${borderCol}`,
    background: isDark ? '#0f172a' : '#ffffff',
    color: textPrimary,
    fontSize: '13px',
    boxSizing: 'border-box'
  };

  const labelStyle = {
    display: 'block',
    fontSize: '12px',
    fontWeight: 600,
    color: textMuted,
    marginBottom: '4px'
  };

  /* ==================== TEMPLATE SELECTION VIEW ==================== */
  if (view === 'templates') {
    return (
      <div style={{ background: pageBg, borderRadius: '16px', padding: '24px', maxWidth: '1220px', margin: '0 auto', border: `1px solid ${borderCol}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap', marginBottom: '20px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 800, color: textPrimary }}>
              Choose a Biodata Template
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: '14px', color: textMuted }}>
              Choose a design to create a beautiful personal or matrimonial biodata. You can change templates anytime without losing your information.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {data.personal.fullName && (
              <button
                type="button"
                onClick={() => setView('editor')}
                style={{ padding: '9px 16px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
              >
                Return to Editor →
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                style={{ padding: '9px 16px', borderRadius: '8px', border: `1px solid ${borderCol}`, background: cardBg, color: textPrimary, fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
              >
                ← Back to Tools
              </button>
            )}
          </div>
        </div>

        {/* Biodata Type Selector */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '22px' }}>
          {BIODATA_TYPES.map((t) => {
            const active = biodataType === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setBiodataType(t.id)}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: active ? `2px solid ${brandOrange}` : `1px solid ${borderCol}`,
                  background: active ? (isDark ? 'rgba(234,88,12,0.12)' : '#fff7ed') : cardBg,
                  cursor: 'pointer'
                }}
              >
                <div style={{ fontSize: '14px', fontWeight: 700, color: active ? brandOrange : textPrimary }}>{t.label}</div>
                <div style={{ fontSize: '12px', color: textMuted, marginTop: '2px' }}>{t.desc}</div>
              </button>
            );
          })}
        </div>

        {/* Compact Responsive Template Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '16px' }}>
          {BIODATA_TEMPLATES.map((tpl) => {
            const isSelected = selectedTemplateId === tpl.id;
            return (
              <div
                key={tpl.id}
                style={{
                  background: cardBg,
                  border: isSelected ? `2px solid ${brandOrange}` : `1px solid ${borderCol}`,
                  borderRadius: '14px',
                  overflow: 'hidden',
                  boxShadow: '0 4px 16px rgba(15, 23, 42, 0.06)',
                  display: 'flex',
                  flexDirection: 'column'
                }}
              >
                <div style={{ position: 'relative', width: '100%', height: '240px', overflow: 'hidden', background: '#f1f5f9', borderBottom: `1px solid ${borderCol}` }}>
                  <div style={{ transform: 'scale(0.28)', transformOrigin: 'top left', pointerEvents: 'none', width: '794px' }}>
                    <BiodataPreviewRenderer
                      templateId={tpl.id}
                      biodataType={biodataType}
                      data={SAMPLE_BIODATA_DATA}
                      design={{
                        ...DEFAULT_BIODATA_DESIGN,
                        mainColor: tpl.mainColor,
                        headingColor: tpl.headingColor,
                        fontFamily: tpl.fontFamily,
                        borderStyle: tpl.borderStyle
                      }}
                      isSample
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewModalTemplate(tpl)}
                    title={`Preview ${tpl.name}`}
                    style={{
                      position: 'absolute',
                      top: '10px',
                      right: '10px',
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      border: `1px solid ${borderCol}`,
                      background: 'rgba(255,255,255,0.95)',
                      color: '#0f172a',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      fontSize: '15px',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.12)'
                    }}
                  >
                    👁️
                  </button>
                </div>

                <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: textPrimary }}>{tpl.name}</h3>
                    <span style={{ padding: '2px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 700, background: '#dcfce7', color: '#166534' }}>
                      {tpl.pricing}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 12px', fontSize: '12px', color: textMuted, lineHeight: 1.4, flex: 1 }}>
                    {tpl.description}
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTemplate(tpl)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      background: brandOrange,
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '13px',
                      cursor: 'pointer'
                    }}
                  >
                    Use This Template
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Enlarged Template Preview Modal */}
        {previewModalTemplate &&
          createPortal(
            <div
              onClick={() => setPreviewModalTemplate(null)}
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(15, 23, 42, 0.72)',
                zIndex: 99999,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px'
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: cardBg,
                  borderRadius: '14px',
                  maxWidth: '860px',
                  width: '100%',
                  maxHeight: '90vh',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  boxShadow: '0 20px 50px rgba(0,0,0,0.35)'
                }}
              >
                <div style={{ padding: '14px 20px', borderBottom: `1px solid ${borderCol}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '16px', color: textPrimary }}>{previewModalTemplate.name} Template Preview</strong>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const tpl = previewModalTemplate;
                        setPreviewModalTemplate(null);
                        selectTemplate(tpl);
                      }}
                      style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
                    >
                      Use This Template
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewModalTemplate(null)}
                      style={{ padding: '8px 14px', borderRadius: '8px', border: `1px solid ${borderCol}`, background: cardBg, color: textPrimary, fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
                    >
                      Close
                    </button>
                  </div>
                </div>
                <div style={{ overflow: 'auto', padding: '20px', background: '#e2e8f0', display: 'flex', justifyContent: 'center' }}>
                  <BiodataPreviewRenderer
                    templateId={previewModalTemplate.id}
                    biodataType={biodataType}
                    data={SAMPLE_BIODATA_DATA}
                    design={{
                      ...DEFAULT_BIODATA_DESIGN,
                      mainColor: previewModalTemplate.mainColor,
                      headingColor: previewModalTemplate.headingColor,
                      fontFamily: previewModalTemplate.fontFamily,
                      borderStyle: previewModalTemplate.borderStyle
                    }}
                    isSample
                  />
                </div>
              </div>
            </div>,
            document.body
          )}
      </div>
    );
  }

  /* ==================== BIODATA EDITOR VIEW ==================== */
  return (
    <div style={{ background: pageBg, borderRadius: '16px', padding: '20px', maxWidth: '1360px', margin: '0 auto', border: `1px solid ${borderCol}` }}>
      {/* Top Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px', paddingBottom: '14px', borderBottom: `1px solid ${borderCol}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setView('templates')}
            style={{ padding: '8px 14px', borderRadius: '8px', border: `1px solid ${borderCol}`, background: cardBg, color: textPrimary, fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
          >
            Change Template
          </button>
          <select
            value={biodataType}
            onChange={(e) => setBiodataType(e.target.value)}
            style={{ ...inputStyle, width: 'auto', fontWeight: 600 }}
          >
            {BIODATA_TYPES.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
          <span style={{ fontSize: '13px', fontWeight: 700, color: brandOrange }}>
            {BIODATA_TEMPLATES.find((t) => t.id === selectedTemplateId)?.name}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleResetBiodata}
            style={{ padding: '8px 12px', borderRadius: '8px', border: `1px solid ${borderCol}`, background: cardBg, color: '#b91c1c', fontWeight: 600, fontSize: '12.5px', cursor: 'pointer' }}
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => setMobileShowPreview((v) => !v)}
            style={{ padding: '8px 12px', borderRadius: '8px', border: `1px solid ${borderCol}`, background: cardBg, color: textPrimary, fontWeight: 600, fontSize: '12.5px', cursor: 'pointer' }}
          >
            {mobileShowPreview ? 'Edit Biodata' : 'Toggle Preview'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            style={{ padding: '8px 12px', borderRadius: '8px', border: `1px solid ${borderCol}`, background: cardBg, color: textPrimary, fontWeight: 600, fontSize: '12.5px', cursor: 'pointer' }}
          >
            Print
          </button>
          <button
            type="button"
            disabled={isDownloading}
            onClick={handleDownloadPdf}
            style={{ padding: '9px 16px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
          >
            {isDownloading ? 'Generating PDF...' : 'Download PDF'}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              style={{ padding: '8px 12px', borderRadius: '8px', border: `1px solid ${borderCol}`, background: cardBg, color: textPrimary, fontWeight: 600, fontSize: '12.5px', cursor: 'pointer' }}
            >
              Exit
            </button>
          )}
        </div>
      </div>

      {/* Two-Panel Editor + Live Preview */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px', alignItems: 'start' }}>
        {/* LEFT PANEL */}
        <div style={{ background: cardBg, borderRadius: '14px', border: `1px solid ${borderCol}`, padding: '16px', display: mobileShowPreview ? 'none' : 'block' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '16px', paddingBottom: '12px', borderBottom: `1px solid ${borderCol}` }}>
            {editorTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '6px 11px',
                  borderRadius: '6px',
                  border: activeTab === tab.id ? 'none' : `1px solid ${borderCol}`,
                  background: activeTab === tab.id ? brandOrange : cardBg,
                  color: activeTab === tab.id ? '#ffffff' : textPrimary,
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'personal' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
              {[
                ['fullName', 'Full Name', 'text'],
                ['dob', 'Date of Birth', 'date'],
                ['age', 'Age (auto-calculated)', 'text'],
                ['gender', 'Gender', 'text'],
                ['height', 'Height', 'text'],
                ['weight', 'Weight (optional)', 'text'],
                ['bloodGroup', 'Blood Group (optional)', 'text'],
                ['complexion', 'Complexion (optional)', 'text'],
                ['maritalStatus', 'Marital Status', 'text'],
                ['nationality', 'Nationality', 'text'],
                ['motherTongue', 'Mother Tongue', 'text'],
                ['languagesKnown', 'Languages Known', 'text'],
                ['contactNumber', 'Contact Number', 'text'],
                ['email', 'Email Address', 'email']
              ].map(([field, label, type]) => (
                <div key={field}>
                  <label style={labelStyle}>{label}</label>
                  <input
                    type={type}
                    style={inputStyle}
                    value={data.personal[field]}
                    onChange={(e) => updateGroup('personal', field, e.target.value)}
                    placeholder={label}
                  />
                </div>
              ))}
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={labelStyle}>Current Address</label>
                <input style={inputStyle} value={data.personal.currentAddress} onChange={(e) => updateGroup('personal', 'currentAddress', e.target.value)} placeholder="Current Address" />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={labelStyle}>Profile Photograph (Optional)</label>
                <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ fontSize: '12.5px' }} />
              </div>
            </div>
          )}

          {activeTab === 'religious' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {[
                ['religion', 'Religion'],
                ['caste', 'Caste'],
                ['subCaste', 'Sub-caste'],
                ['gotra', 'Gotra'],
                ['rashi', 'Rashi'],
                ['nakshatra', 'Nakshatra'],
                ['manglik', 'Manglik Status'],
                ['horoscope', 'Horoscope Details']
              ].map(([field, label]) => (
                <div key={field}>
                  <label style={labelStyle}>{label} (Optional)</label>
                  <input style={inputStyle} value={data.religious[field]} onChange={(e) => updateGroup('religious', field, e.target.value)} placeholder={label} />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'education' && (
            <div>
              {data.education.map((edu, idx) => (
                <div key={idx} style={{ padding: '12px', borderRadius: '10px', border: `1px solid ${borderCol}`, marginBottom: '10px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <input style={inputStyle} placeholder="Qualification" value={edu.qualification} onChange={(e) => updateEducation(idx, 'qualification', e.target.value)} />
                    <input style={inputStyle} placeholder="Course / Degree" value={edu.degree} onChange={(e) => updateEducation(idx, 'degree', e.target.value)} />
                    <input style={inputStyle} placeholder="Specialization" value={edu.specialization} onChange={(e) => updateEducation(idx, 'specialization', e.target.value)} />
                    <input style={inputStyle} placeholder="College / Institution" value={edu.institution} onChange={(e) => updateEducation(idx, 'institution', e.target.value)} />
                    <input style={inputStyle} placeholder="University" value={edu.university} onChange={(e) => updateEducation(idx, 'university', e.target.value)} />
                    <input style={inputStyle} placeholder="Passing Year" value={edu.passingYear} onChange={(e) => updateEducation(idx, 'passingYear', e.target.value)} />
                    <input style={inputStyle} placeholder="Percentage / CGPA" value={edu.score} onChange={(e) => updateEducation(idx, 'score', e.target.value)} />
                  </div>
                  <button type="button" onClick={() => removeEducation(idx)} style={{ marginTop: '8px', padding: '5px 10px', borderRadius: '6px', border: 'none', background: '#fee2e2', color: '#b91c1c', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
                    Remove Education
                  </button>
                </div>
              ))}
              <button type="button" onClick={addEducation} style={{ padding: '9px 14px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>
                + Add Education
              </button>
            </div>
          )}

          {activeTab === 'occupation' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {[
                ['occupation', 'Occupation'],
                ['designation', 'Job Designation'],
                ['company', 'Company Name'],
                ['employmentType', 'Employment Type'],
                ['workLocation', 'Work Location'],
                ['annualIncome', 'Annual Income'],
                ['businessDetails', 'Business Details (Optional)']
              ].map(([field, label]) => (
                <div key={field} style={field === 'businessDetails' ? { gridColumn: '1 / -1' } : undefined}>
                  <label style={labelStyle}>{label}</label>
                  <input style={inputStyle} value={data.occupation[field]} onChange={(e) => updateGroup('occupation', field, e.target.value)} placeholder={label} />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'family' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {[
                ['fatherName', "Father's Name"],
                ['fatherOccupation', "Father's Occupation"],
                ['motherName', "Mother's Name"],
                ['motherOccupation', "Mother's Occupation"],
                ['brothers', 'Number of Brothers'],
                ['sisters', 'Number of Sisters'],
                ['siblingsMarital', 'Married / Unmarried Siblings'],
                ['familyType', 'Family Type'],
                ['familyValues', 'Family Values'],
                ['nativePlace', 'Native Place'],
                ['familyBackground', 'Family Background']
              ].map(([field, label]) => (
                <div key={field} style={field === 'familyBackground' ? { gridColumn: '1 / -1' } : undefined}>
                  <label style={labelStyle}>{label}</label>
                  <input style={inputStyle} value={data.family[field]} onChange={(e) => updateGroup('family', field, e.target.value)} placeholder={label} />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'partner' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {[
                ['ageRange', 'Preferred Age Range'],
                ['heightRange', 'Preferred Height Range'],
                ['education', 'Preferred Education'],
                ['profession', 'Preferred Profession'],
                ['location', 'Preferred Location'],
                ['familyBackground', 'Preferred Family Background'],
                ['expectations', 'Other Expectations']
              ].map(([field, label]) => (
                <div key={field} style={field === 'expectations' ? { gridColumn: '1 / -1' } : undefined}>
                  <label style={labelStyle}>{label} (Optional)</label>
                  <input style={inputStyle} value={data.partner[field]} onChange={(e) => updateGroup('partner', field, e.target.value)} placeholder={label} />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'contact' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {[
                ['personName', 'Contact Person Name'],
                ['relationship', 'Relationship'],
                ['mobile', 'Mobile Number'],
                ['altMobile', 'Alternate Mobile Number'],
                ['email', 'Email Address'],
                ['address', 'Address']
              ].map(([field, label]) => (
                <div key={field} style={field === 'address' ? { gridColumn: '1 / -1' } : undefined}>
                  <label style={labelStyle}>{label}</label>
                  <input style={inputStyle} value={data.contact[field]} onChange={(e) => updateGroup('contact', field, e.target.value)} placeholder={label} />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'additional' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {[
                ['hobbies', 'Hobbies'],
                ['interests', 'Interests'],
                ['achievements', 'Achievements'],
                ['personality', 'Personality'],
                ['aboutMe', 'About Me'],
                ['lifestyle', 'Lifestyle'],
                ['languages', 'Languages'],
                ['otherInfo', 'Other Information']
              ].map(([field, label]) => (
                <div key={field}>
                  <label style={labelStyle}>{label}</label>
                  <input style={inputStyle} value={data.additional[field]} onChange={(e) => updateGroup('additional', field, e.target.value)} placeholder={label} />
                </div>
              ))}
            </div>
          )}

          {activeTab === 'design' && (
            <div style={{ display: 'grid', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Main Colour</label>
                  <input type="color" value={design.mainColor} onChange={(e) => setDesign((p) => ({ ...p, mainColor: e.target.value }))} />
                </div>
                <div>
                  <label style={labelStyle}>Heading Colour</label>
                  <input type="color" value={design.headingColor} onChange={(e) => setDesign((p) => ({ ...p, headingColor: e.target.value }))} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Font Family</label>
                  <select style={inputStyle} value={design.fontFamily} onChange={(e) => setDesign((p) => ({ ...p, fontFamily: e.target.value }))}>
                    <option value="Georgia, serif">Georgia Serif</option>
                    <option value="Inter, system-ui, sans-serif">Modern Sans</option>
                    <option value="Palatino Linotype, Georgia, serif">Palatino</option>
                    <option value="Arial, Helvetica, sans-serif">Arial</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Font Size</label>
                  <select style={inputStyle} value={design.fontSize} onChange={(e) => setDesign((p) => ({ ...p, fontSize: e.target.value }))}>
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Photo Size</label>
                  <select style={inputStyle} value={design.photoSize} onChange={(e) => setDesign((p) => ({ ...p, photoSize: e.target.value }))}>
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Photo Alignment</label>
                  <select style={inputStyle} value={design.photoAlign} onChange={(e) => setDesign((p) => ({ ...p, photoAlign: e.target.value }))}>
                    <option value="right">Right</option>
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Section Spacing</label>
                  <select style={inputStyle} value={design.sectionSpacing} onChange={(e) => setDesign((p) => ({ ...p, sectionSpacing: e.target.value }))}>
                    <option value="compact">Compact</option>
                    <option value="normal">Normal</option>
                    <option value="relaxed">Relaxed</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Border Style</label>
                  <select style={inputStyle} value={design.borderStyle} onChange={(e) => setDesign((p) => ({ ...p, borderStyle: e.target.value }))}>
                    <option value="none">None</option>
                    <option value="thin">Thin</option>
                    <option value="solid">Solid</option>
                    <option value="double">Double</option>
                  </select>
                </div>
              </div>
              <div>
                <label style={labelStyle}>Section Order</label>
                <div style={{ display: 'grid', gap: '5px' }}>
                  {design.sectionOrder.map((sec, idx) => (
                    <div key={sec} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 10px', borderRadius: '6px', border: `1px solid ${borderCol}`, fontSize: '12px', color: textPrimary, textTransform: 'capitalize' }}>
                      <span>{sec}</span>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button type="button" onClick={() => moveSectionOrder(idx, -1)} style={{ padding: '2px 8px', cursor: 'pointer' }}>↑</button>
                        <button type="button" onClick={() => moveSectionOrder(idx, 1)} style={{ padding: '2px 8px', cursor: 'pointer' }}>↓</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT PANEL: Live Preview */}
        <div style={{ overflowX: 'auto', display: 'flex', justifyContent: 'center', padding: '8px', background: '#e2e8f0', borderRadius: '12px' }}>
          <div ref={previewRef}>
            <BiodataPreviewRenderer templateId={selectedTemplateId} biodataType={biodataType} data={data} design={design} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default BiodataMaker;
