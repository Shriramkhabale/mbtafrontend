import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  RESUME_TEMPLATES,
  SAMPLE_RESUME_DATA,
  EMPTY_RESUME_DATA,
  SUMMARY_SUGGESTIONS,
  DEFAULT_DESIGN_SETTINGS
} from './resumeData';
import ResumePreviewRenderer from './ResumePreviewRenderer';

const EDITOR_TABS = [
  { id: 'personal', label: 'Personal' },
  { id: 'summary', label: 'Summary' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'additional', label: 'Additional' },
  { id: 'design', label: 'Design' }
];

const ADDITIONAL_KEYS = [
  { key: 'internships', label: 'Internships' },
  { key: 'achievements', label: 'Achievements' },
  { key: 'awards', label: 'Awards' },
  { key: 'languages', label: 'Languages' },
  { key: 'hobbies', label: 'Hobbies' },
  { key: 'volunteer', label: 'Volunteer Experience' },
  { key: 'publications', label: 'Publications' },
  { key: 'references', label: 'References' }
];

const ResumeMaker = ({ onClose, theme }) => {
  const isDark = theme === 'dark';

  const [view, setView] = useState('templates'); // 'templates' | 'editor'
  const [selectedTemplateId, setSelectedTemplateId] = useState('classic');
  const [previewModalTemplate, setPreviewModalTemplate] = useState(null);
  const [activeTab, setActiveTab] = useState('personal');
  const [mobileShowPreview, setMobileShowPreview] = useState(false);

  const [resumeData, setResumeData] = useState(EMPTY_RESUME_DATA);
  const [design, setDesign] = useState(DEFAULT_DESIGN_SETTINGS);
  const [isDownloading, setIsDownloading] = useState(false);
  const [additionalInputs, setAdditionalInputs] = useState({});

  const previewRef = useRef(null);

  const selectTemplate = (tpl) => {
    setSelectedTemplateId(tpl.id);
    setDesign((prev) => ({
      ...prev,
      accentColor: tpl.defaultAccent,
      fontFamily: tpl.fontFamily
    }));
    setView('editor');
  };

  const updatePersonal = (field, value) => {
    setResumeData((prev) => ({
      ...prev,
      personal: { ...prev.personal, [field]: value }
    }));
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => updatePersonal('photo', reader.result);
    reader.readAsDataURL(file);
  };

  const addItem = (section, emptyObj) => {
    setResumeData((prev) => ({
      ...prev,
      [section]: [...prev[section], emptyObj]
    }));
  };

  const updateItem = (section, idx, field, value) => {
    setResumeData((prev) => ({
      ...prev,
      [section]: prev[section].map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    }));
  };

  const removeItem = (section, idx) => {
    if (!window.confirm('Remove this entry?')) return;
    setResumeData((prev) => ({
      ...prev,
      [section]: prev[section].filter((_, i) => i !== idx)
    }));
  };

  const addAdditionalItem = (key) => {
    const val = (additionalInputs[key] || '').trim();
    if (!val) return;
    setResumeData((prev) => ({
      ...prev,
      additional: {
        ...prev.additional,
        [key]: [...(prev.additional[key] || []), val]
      }
    }));
    setAdditionalInputs((prev) => ({ ...prev, [key]: '' }));
  };

  const removeAdditionalItem = (key, idx) => {
    setResumeData((prev) => ({
      ...prev,
      additional: {
        ...prev.additional,
        [key]: prev.additional[key].filter((_, i) => i !== idx)
      }
    }));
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

      const fileName = (resumeData.personal.fullName || 'resume')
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
          <title>${resumeData.personal.fullName || 'Resume'} - Print</title>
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

  const brandOrange = '#ea580c';
  const pageBg = isDark ? '#0f172a' : '#fafaf9';
  const cardBg = isDark ? '#1e293b' : '#ffffff';
  const borderCol = isDark ? '#334155' : '#e2e8f0';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#64748b';

  const inputStyle = {
    width: '100%',
    padding: '9px 11px',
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap', marginBottom: '24px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 800, color: textPrimary }}>
              Choose a Resume Template
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: '14px', color: textMuted }}>
              Select a professional design to create your resume. You can switch templates anytime without losing your information.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {resumeData.personal.fullName && (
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

        {/* Responsive compact grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '16px' }}>
          {RESUME_TEMPLATES.map((tpl) => {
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
                {/* Miniature Live Resume Preview */}
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    height: '240px',
                    overflow: 'hidden',
                    background: '#f1f5f9',
                    borderBottom: `1px solid ${borderCol}`
                  }}
                >
                  <div
                    style={{
                      transform: 'scale(0.28)',
                      transformOrigin: 'top left',
                      pointerEvents: 'none',
                      width: '794px'
                    }}
                  >
                    <ResumePreviewRenderer
                      templateId={tpl.id}
                      data={SAMPLE_RESUME_DATA}
                      design={{ ...DEFAULT_DESIGN_SETTINGS, accentColor: tpl.defaultAccent, fontFamily: tpl.fontFamily }}
                      isSample
                    />
                  </div>

                  {/* Eye Icon */}
                  <button
                    type="button"
                    onClick={() => setPreviewModalTemplate(tpl)}
                    title={`Preview ${tpl.name}`}
                    style={{
                      position: 'absolute',
                      top: '10px',
                      right: '10px',
                      width: '34px',
                      height: '34px',
                      borderRadius: '50%',
                      border: `1px solid ${borderCol}`,
                      background: 'rgba(255,255,255,0.95)',
                      color: '#0f172a',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      fontSize: '16px',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.12)'
                    }}
                  >
                    👁️
                  </button>
                </div>

                {/* Card Details */}
                <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: textPrimary }}>{tpl.name}</h3>
                    <span style={{ padding: '3px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 700, background: '#dcfce7', color: '#166534' }}>
                      {tpl.pricing}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 14px', fontSize: '12.5px', color: textMuted, lineHeight: 1.45, flex: 1 }}>
                    {tpl.description}
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTemplate(tpl)}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: brandOrange,
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '13.5px',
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

        {/* Enlarged Template Preview Modal (Portal to document.body for exact viewport centering) */}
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
                  <ResumePreviewRenderer
                    templateId={previewModalTemplate.id}
                    data={SAMPLE_RESUME_DATA}
                    design={{ ...DEFAULT_DESIGN_SETTINGS, accentColor: previewModalTemplate.defaultAccent, fontFamily: previewModalTemplate.fontFamily }}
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

  /* ==================== RESUME EDITOR VIEW ==================== */
  return (
    <div style={{ background: pageBg, borderRadius: '16px', padding: '20px', maxWidth: '1360px', margin: '0 auto', border: `1px solid ${borderCol}` }}>
      {/* Top Action Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px', paddingBottom: '14px', borderBottom: `1px solid ${borderCol}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setView('templates')}
            style={{ padding: '8px 14px', borderRadius: '8px', border: `1px solid ${borderCol}`, background: cardBg, color: textPrimary, fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
          >
            Change Template
          </button>
          <span style={{ fontSize: '13px', fontWeight: 700, color: brandOrange }}>
            Template: {RESUME_TEMPLATES.find((t) => t.id === selectedTemplateId)?.name}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setMobileShowPreview((v) => !v)}
            style={{ padding: '8px 14px', borderRadius: '8px', border: `1px solid ${borderCol}`, background: cardBg, color: textPrimary, fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
          >
            {mobileShowPreview ? 'Edit Resume' : 'Toggle Preview'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            style={{ padding: '8px 14px', borderRadius: '8px', border: `1px solid ${borderCol}`, background: cardBg, color: textPrimary, fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
          >
            Print Resume
          </button>
          <button
            type="button"
            disabled={isDownloading}
            onClick={handleDownloadPdf}
            style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '13.5px', cursor: 'pointer' }}
          >
            {isDownloading ? 'Generating PDF...' : 'Download PDF'}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              style={{ padding: '8px 14px', borderRadius: '8px', border: `1px solid ${borderCol}`, background: cardBg, color: textPrimary, fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
            >
              Exit
            </button>
          )}
        </div>
      </div>

      {/* Two-Panel Editor + Live Preview */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px', alignItems: 'start' }}>
        {/* LEFT PANEL: Editor */}
        <div style={{ background: cardBg, borderRadius: '14px', border: `1px solid ${borderCol}`, padding: '16px', display: mobileShowPreview ? 'none' : 'block' }}>
          {/* Section Tabs */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '16px', paddingBottom: '12px', borderBottom: `1px solid ${borderCol}` }}>
            {EDITOR_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: activeTab === tab.id ? 'none' : `1px solid ${borderCol}`,
                  background: activeTab === tab.id ? brandOrange : cardBg,
                  color: activeTab === tab.id ? '#ffffff' : textPrimary,
                  fontWeight: 600,
                  fontSize: '12.5px',
                  cursor: 'pointer'
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* A. Personal Information */}
          {activeTab === 'personal' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              {[
                ['fullName', 'Full Name'],
                ['jobTitle', 'Professional Job Title'],
                ['mobile', 'Mobile Number'],
                ['email', 'Email Address'],
                ['city', 'Current City'],
                ['state', 'State'],
                ['country', 'Country'],
                ['linkedin', 'LinkedIn Profile'],
                ['github', 'GitHub Profile'],
                ['portfolio', 'Portfolio Website']
              ].map(([field, label]) => (
                <div key={field}>
                  <label style={labelStyle}>{label}</label>
                  <input
                    style={inputStyle}
                    value={resumeData.personal[field]}
                    onChange={(e) => updatePersonal(field, e.target.value)}
                    placeholder={label}
                  />
                </div>
              ))}
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={labelStyle}>Professional Photograph (Optional)</label>
                <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ fontSize: '12.5px' }} />
              </div>
            </div>
          )}

          {/* B. Professional Summary */}
          {activeTab === 'summary' && (
            <div>
              <label style={labelStyle}>Professional Summary ({resumeData.summary.length} characters)</label>
              <textarea
                rows={5}
                style={inputStyle}
                value={resumeData.summary}
                onChange={(e) => setResumeData((prev) => ({ ...prev, summary: e.target.value }))}
                placeholder="Write a concise summary of your experience and strengths..."
              />
              <div style={{ marginTop: '12px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: textMuted, marginBottom: '6px' }}>
                  Quick Suggestions (Click to use):
                </div>
                <div style={{ display: 'grid', gap: '6px' }}>
                  {SUMMARY_SUGGESTIONS.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setResumeData((prev) => ({ ...prev, summary: s }))}
                      style={{ textAlign: 'left', padding: '8px 10px', borderRadius: '6px', border: `1px solid ${borderCol}`, background: pageBg, color: textPrimary, fontSize: '12px', cursor: 'pointer' }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* C. Work Experience */}
          {activeTab === 'experience' && (
            <div>
              {resumeData.experience.length === 0 && (
                <p style={{ fontSize: '13px', color: textMuted }}>No work experience added yet.</p>
              )}
              {resumeData.experience.map((exp, idx) => (
                <div key={idx} style={{ padding: '12px', borderRadius: '10px', border: `1px solid ${borderCol}`, marginBottom: '12px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <input style={inputStyle} placeholder="Company Name" value={exp.company} onChange={(e) => updateItem('experience', idx, 'company', e.target.value)} />
                    <input style={inputStyle} placeholder="Job Title" value={exp.jobTitle} onChange={(e) => updateItem('experience', idx, 'jobTitle', e.target.value)} />
                    <input style={inputStyle} placeholder="Employment Type" value={exp.employmentType} onChange={(e) => updateItem('experience', idx, 'employmentType', e.target.value)} />
                    <input style={inputStyle} placeholder="Location" value={exp.location} onChange={(e) => updateItem('experience', idx, 'location', e.target.value)} />
                    <input style={inputStyle} placeholder="Start Date" value={exp.startDate} onChange={(e) => updateItem('experience', idx, 'startDate', e.target.value)} />
                    <input style={inputStyle} placeholder="End Date" disabled={exp.current} value={exp.current ? 'Present' : exp.endDate} onChange={(e) => updateItem('experience', idx, 'endDate', e.target.value)} />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', margin: '8px 0', color: textPrimary }}>
                    <input type="checkbox" checked={!!exp.current} onChange={(e) => updateItem('experience', idx, 'current', e.target.checked)} />
                    Currently Working Here
                  </label>
                  <textarea rows={2} style={{ ...inputStyle, marginBottom: '8px' }} placeholder="Job Responsibilities" value={exp.responsibilities} onChange={(e) => updateItem('experience', idx, 'responsibilities', e.target.value)} />
                  <input style={inputStyle} placeholder="Key Achievements" value={exp.achievements} onChange={(e) => updateItem('experience', idx, 'achievements', e.target.value)} />
                  <button type="button" onClick={() => removeItem('experience', idx)} style={{ marginTop: '8px', padding: '5px 10px', borderRadius: '6px', border: 'none', background: '#fee2e2', color: '#b91c1c', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
                    Remove Experience
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('experience', { company: '', jobTitle: '', employmentType: '', location: '', startDate: '', endDate: '', current: false, responsibilities: '', achievements: '' })}
                style={{ padding: '9px 14px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
              >
                + Add Experience
              </button>
            </div>
          )}

          {/* D. Education */}
          {activeTab === 'education' && (
            <div>
              {resumeData.education.length === 0 && (
                <p style={{ fontSize: '13px', color: textMuted }}>No education records added yet.</p>
              )}
              {resumeData.education.map((edu, idx) => (
                <div key={idx} style={{ padding: '12px', borderRadius: '10px', border: `1px solid ${borderCol}`, marginBottom: '12px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <input style={inputStyle} placeholder="Institution Name" value={edu.institution} onChange={(e) => updateItem('education', idx, 'institution', e.target.value)} />
                    <input style={inputStyle} placeholder="Degree / Course" value={edu.degree} onChange={(e) => updateItem('education', idx, 'degree', e.target.value)} />
                    <input style={inputStyle} placeholder="Specialization" value={edu.specialization} onChange={(e) => updateItem('education', idx, 'specialization', e.target.value)} />
                    <input style={inputStyle} placeholder="University / Board" value={edu.university} onChange={(e) => updateItem('education', idx, 'university', e.target.value)} />
                    <input style={inputStyle} placeholder="Start Year" value={edu.startYear} onChange={(e) => updateItem('education', idx, 'startYear', e.target.value)} />
                    <input style={inputStyle} placeholder="Passing Year" value={edu.passingYear} onChange={(e) => updateItem('education', idx, 'passingYear', e.target.value)} />
                    <input style={inputStyle} placeholder="Percentage / CGPA" value={edu.score} onChange={(e) => updateItem('education', idx, 'score', e.target.value)} />
                    <input style={inputStyle} placeholder="Location" value={edu.location} onChange={(e) => updateItem('education', idx, 'location', e.target.value)} />
                  </div>
                  <button type="button" onClick={() => removeItem('education', idx)} style={{ marginTop: '8px', padding: '5px 10px', borderRadius: '6px', border: 'none', background: '#fee2e2', color: '#b91c1c', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
                    Remove Education
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('education', { institution: '', degree: '', specialization: '', university: '', startYear: '', passingYear: '', score: '', location: '' })}
                style={{ padding: '9px 14px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
              >
                + Add Education
              </button>
            </div>
          )}

          {/* E. Technical Skills */}
          {activeTab === 'skills' && (
            <div>
              {resumeData.skills.map((sk, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr 0.9fr auto', gap: '8px', marginBottom: '8px', alignItems: 'center' }}>
                  <input style={inputStyle} placeholder="Category" value={sk.category} onChange={(e) => updateItem('skills', idx, 'category', e.target.value)} />
                  <input style={inputStyle} placeholder="Skill Name(s)" value={sk.name} onChange={(e) => updateItem('skills', idx, 'name', e.target.value)} />
                  <select style={inputStyle} value={sk.level} onChange={(e) => updateItem('skills', idx, 'level', e.target.value)}>
                    <option value="">Level</option>
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                    <option value="Expert">Expert</option>
                  </select>
                  <button type="button" onClick={() => removeItem('skills', idx)} style={{ padding: '7px 10px', borderRadius: '6px', border: 'none', background: '#fee2e2', color: '#b91c1c', fontWeight: 700, cursor: 'pointer' }}>
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('skills', { category: '', name: '', level: '' })}
                style={{ padding: '9px 14px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
              >
                + Add Skill
              </button>
            </div>
          )}

          {/* F. Projects */}
          {activeTab === 'projects' && (
            <div>
              {resumeData.projects.map((proj, idx) => (
                <div key={idx} style={{ padding: '12px', borderRadius: '10px', border: `1px solid ${borderCol}`, marginBottom: '12px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '8px' }}>
                    <input style={inputStyle} placeholder="Project Name" value={proj.name} onChange={(e) => updateItem('projects', idx, 'name', e.target.value)} />
                    <input style={inputStyle} placeholder="Technologies Used" value={proj.technologies} onChange={(e) => updateItem('projects', idx, 'technologies', e.target.value)} />
                  </div>
                  <textarea rows={2} style={{ ...inputStyle, marginBottom: '8px' }} placeholder="Project Description" value={proj.description} onChange={(e) => updateItem('projects', idx, 'description', e.target.value)} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <input style={inputStyle} placeholder="Project Link" value={proj.link} onChange={(e) => updateItem('projects', idx, 'link', e.target.value)} />
                    <input style={inputStyle} placeholder="Key Contributions" value={proj.contributions} onChange={(e) => updateItem('projects', idx, 'contributions', e.target.value)} />
                  </div>
                  <button type="button" onClick={() => removeItem('projects', idx)} style={{ marginTop: '8px', padding: '5px 10px', borderRadius: '6px', border: 'none', background: '#fee2e2', color: '#b91c1c', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
                    Remove Project
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('projects', { name: '', technologies: '', description: '', link: '', contributions: '' })}
                style={{ padding: '9px 14px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
              >
                + Add Project
              </button>
            </div>
          )}

          {/* G. Certifications */}
          {activeTab === 'certifications' && (
            <div>
              {resumeData.certifications.map((cert, idx) => (
                <div key={idx} style={{ padding: '12px', borderRadius: '10px', border: `1px solid ${borderCol}`, marginBottom: '10px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <input style={inputStyle} placeholder="Certification Name" value={cert.name} onChange={(e) => updateItem('certifications', idx, 'name', e.target.value)} />
                  <input style={inputStyle} placeholder="Issuing Organization" value={cert.organization} onChange={(e) => updateItem('certifications', idx, 'organization', e.target.value)} />
                  <input style={inputStyle} placeholder="Issue Date" value={cert.date} onChange={(e) => updateItem('certifications', idx, 'date', e.target.value)} />
                  <input style={inputStyle} placeholder="Credential URL (optional)" value={cert.url} onChange={(e) => updateItem('certifications', idx, 'url', e.target.value)} />
                  <button type="button" onClick={() => removeItem('certifications', idx)} style={{ gridColumn: '1 / -1', width: 'fit-content', padding: '5px 10px', borderRadius: '6px', border: 'none', background: '#fee2e2', color: '#b91c1c', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
                    Remove Certification
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('certifications', { name: '', organization: '', date: '', url: '' })}
                style={{ padding: '9px 14px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
              >
                + Add Certification
              </button>
            </div>
          )}

          {/* H. Additional Sections */}
          {activeTab === 'additional' && (
            <div style={{ display: 'grid', gap: '12px' }}>
              {ADDITIONAL_KEYS.map(({ key, label }) => (
                <div key={key} style={{ padding: '10px', borderRadius: '8px', border: `1px solid ${borderCol}` }}>
                  <label style={labelStyle}>{label}</label>
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '6px' }}>
                    <input
                      style={inputStyle}
                      placeholder={`Add ${label.toLowerCase()} item...`}
                      value={additionalInputs[key] || ''}
                      onChange={(e) => setAdditionalInputs((prev) => ({ ...prev, [key]: e.target.value }))}
                      onKeyDown={(e) => e.key === 'Enter' && addAdditionalItem(key)}
                    />
                    <button type="button" onClick={() => addAdditionalItem(key)} style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}>
                      Add
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {(resumeData.additional[key] || []).map((item, idx) => (
                      <span key={idx} style={{ padding: '4px 10px', borderRadius: '999px', background: pageBg, border: `1px solid ${borderCol}`, fontSize: '12px', color: textPrimary, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        {item}
                        <button type="button" onClick={() => removeAdditionalItem(key, idx)} style={{ border: 'none', background: 'transparent', color: '#b91c1c', fontWeight: 700, cursor: 'pointer', padding: 0 }}>
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Design Customization */}
          {activeTab === 'design' && (
            <div style={{ display: 'grid', gap: '14px' }}>
              <div>
                <label style={labelStyle}>Primary Accent Colour</label>
                <input type="color" value={design.accentColor} onChange={(e) => setDesign((prev) => ({ ...prev, accentColor: e.target.value }))} />
              </div>
              <div>
                <label style={labelStyle}>Font Family</label>
                <select style={inputStyle} value={design.fontFamily} onChange={(e) => setDesign((prev) => ({ ...prev, fontFamily: e.target.value }))}>
                  <option value="Inter, system-ui, sans-serif">Modern Sans (Inter)</option>
                  <option value="Georgia, serif">Classic Serif (Georgia)</option>
                  <option value="Arial, Helvetica, sans-serif">Clean ATS (Arial)</option>
                  <option value="Consolas, monospace">Technical Mono (Consolas)</option>
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Font Size</label>
                  <select style={inputStyle} value={design.fontSize} onChange={(e) => setDesign((prev) => ({ ...prev, fontSize: e.target.value }))}>
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Section Spacing</label>
                  <select style={inputStyle} value={design.sectionSpacing} onChange={(e) => setDesign((prev) => ({ ...prev, sectionSpacing: e.target.value }))}>
                    <option value="compact">Compact</option>
                    <option value="normal">Normal</option>
                    <option value="relaxed">Relaxed</option>
                  </select>
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: textPrimary }}>
                <input type="checkbox" checked={design.showPhoto} onChange={(e) => setDesign((prev) => ({ ...prev, showPhoto: e.target.checked }))} />
                Show Photograph (if uploaded)
              </label>
              <div>
                <label style={labelStyle}>Section Order</label>
                <div style={{ display: 'grid', gap: '6px' }}>
                  {design.sectionOrder.map((sec, idx) => (
                    <div key={sec} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 10px', borderRadius: '6px', border: `1px solid ${borderCol}`, fontSize: '12.5px', color: textPrimary, textTransform: 'capitalize' }}>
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

        {/* RIGHT PANEL: Live Resume Preview */}
        <div style={{ overflowX: 'auto', display: 'flex', justifyContent: 'center', padding: '8px', background: '#e2e8f0', borderRadius: '12px' }}>
          <div ref={previewRef}>
            <ResumePreviewRenderer templateId={selectedTemplateId} data={resumeData} design={design} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResumeMaker;
