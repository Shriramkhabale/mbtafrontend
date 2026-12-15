import React from 'react';
import { DEFAULT_SECTION_ORDER } from './resumeData';

const FONT_SCALE = { small: 0.9, medium: 1, large: 1.1 };
const SPACING_PX = { compact: 10, normal: 16, relaxed: 22 };

const ResumePreviewRenderer = ({ templateId = 'classic', data, design, isSample = false }) => {
  const p = data?.personal || {};
  const accent = design?.accentColor || '#1d4ed8';
  const fontFamily = design?.fontFamily || 'Inter, system-ui, sans-serif';
  const scale = FONT_SCALE[design?.fontSize || 'medium'] || 1;
  const gap = SPACING_PX[design?.sectionSpacing || 'normal'] || 16;
  const showPhoto = design?.showPhoto !== false && Boolean(p.photo);
  const order = design?.sectionOrder?.length ? design.sectionOrder : DEFAULT_SECTION_ORDER;

  const fullName = p.fullName || (isSample ? 'Aarav Sharma' : 'Your Full Name');
  const jobTitle = p.jobTitle || (isSample ? 'Senior Software Engineer' : 'Professional Title');
  const locationParts = [p.city, p.state, p.country].filter(Boolean).join(', ');
  const contactItems = [
    p.mobile,
    p.email,
    locationParts,
    p.linkedin,
    p.github,
    p.portfolio
  ].filter(Boolean);

  const hasAdditional = Object.values(data?.additional || {}).some((arr) => arr && arr.length > 0);

  const renderSectionContent = (key, headingStyle) => {
    if (key === 'summary' && data?.summary) {
      return (
        <div key="summary" style={{ marginBottom: `${gap}px`, breakInside: 'avoid' }}>
          <div style={headingStyle}>Professional Summary</div>
          <p style={{ margin: 0, fontSize: `${12.5 * scale}px`, lineHeight: 1.55, color: '#334155', whiteSpace: 'pre-line' }}>
            {data.summary}
          </p>
        </div>
      );
    }

    if (key === 'experience' && data?.experience?.length > 0) {
      return (
        <div key="experience" style={{ marginBottom: `${gap}px` }}>
          <div style={headingStyle}>Work Experience</div>
          {data.experience.map((exp, i) => (
            <div key={i} style={{ marginBottom: '10px', breakInside: 'avoid' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                <strong style={{ fontSize: `${13 * scale}px`, color: '#0f172a' }}>
                  {exp.jobTitle || 'Role'}{exp.company ? ` — ${exp.company}` : ''}
                </strong>
                <span style={{ fontSize: `${11 * scale}px`, color: '#64748b', whiteSpace: 'nowrap' }}>
                  {[exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – ')}
                </span>
              </div>
              {(exp.employmentType || exp.location) && (
                <div style={{ fontSize: `${11 * scale}px`, color: '#64748b', marginBottom: '3px' }}>
                  {[exp.employmentType, exp.location].filter(Boolean).join(' • ')}
                </div>
              )}
              {exp.responsibilities && (
                <p style={{ margin: '2px 0', fontSize: `${12 * scale}px`, lineHeight: 1.45, color: '#334155', whiteSpace: 'pre-line' }}>
                  {exp.responsibilities}
                </p>
              )}
              {exp.achievements && (
                <p style={{ margin: '2px 0 0', fontSize: `${11.5 * scale}px`, lineHeight: 1.45, color: '#475569' }}>
                  <strong>Key Achievement:</strong> {exp.achievements}
                </p>
              )}
            </div>
          ))}
        </div>
      );
    }

    if (key === 'education' && data?.education?.length > 0) {
      return (
        <div key="education" style={{ marginBottom: `${gap}px` }}>
          <div style={headingStyle}>Education</div>
          {data.education.map((edu, i) => (
            <div key={i} style={{ marginBottom: '8px', breakInside: 'avoid' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                <strong style={{ fontSize: `${13 * scale}px`, color: '#0f172a' }}>
                  {edu.degree || 'Degree'}{edu.specialization ? ` (${edu.specialization})` : ''}
                </strong>
                <span style={{ fontSize: `${11 * scale}px`, color: '#64748b', whiteSpace: 'nowrap' }}>
                  {[edu.startYear, edu.passingYear].filter(Boolean).join(' – ')}
                </span>
              </div>
              <div style={{ fontSize: `${12 * scale}px`, color: '#334155' }}>
                {[edu.institution, edu.university, edu.location].filter(Boolean).join(', ')}
                {edu.score ? ` • ${edu.score}` : ''}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (key === 'skills' && data?.skills?.length > 0) {
      return (
        <div key="skills" style={{ marginBottom: `${gap}px`, breakInside: 'avoid' }}>
          <div style={headingStyle}>Technical Skills</div>
          <div style={{ display: 'grid', gap: '5px' }}>
            {data.skills.map((sk, i) => (
              <div key={i} style={{ fontSize: `${12 * scale}px`, color: '#334155' }}>
                {sk.category ? <strong style={{ color: '#0f172a' }}>{sk.category}: </strong> : null}
                <span>{sk.name}</span>
                {sk.level ? <span style={{ color: '#64748b', fontSize: `${11 * scale}px` }}> ({sk.level})</span> : null}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (key === 'projects' && data?.projects?.length > 0) {
      return (
        <div key="projects" style={{ marginBottom: `${gap}px` }}>
          <div style={headingStyle}>Projects</div>
          {data.projects.map((proj, i) => (
            <div key={i} style={{ marginBottom: '8px', breakInside: 'avoid' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                <strong style={{ fontSize: `${12.5 * scale}px`, color: '#0f172a' }}>{proj.name || 'Project'}</strong>
                {proj.technologies && (
                  <span style={{ fontSize: `${11 * scale}px`, color: accent, fontWeight: 600 }}>{proj.technologies}</span>
                )}
              </div>
              {proj.description && (
                <p style={{ margin: '2px 0', fontSize: `${12 * scale}px`, lineHeight: 1.45, color: '#334155' }}>
                  {proj.description}
                </p>
              )}
              {proj.contributions && (
                <p style={{ margin: '2px 0', fontSize: `${11.5 * scale}px`, color: '#475569' }}>
                  {proj.contributions}
                </p>
              )}
              {proj.link && (
                <div style={{ fontSize: `${11 * scale}px`, color: accent }}>{proj.link}</div>
              )}
            </div>
          ))}
        </div>
      );
    }

    if (key === 'certifications' && data?.certifications?.length > 0) {
      return (
        <div key="certifications" style={{ marginBottom: `${gap}px`, breakInside: 'avoid' }}>
          <div style={headingStyle}>Certifications</div>
          {data.certifications.map((cert, i) => (
            <div key={i} style={{ fontSize: `${12 * scale}px`, color: '#334155', marginBottom: '4px' }}>
              <strong style={{ color: '#0f172a' }}>{cert.name}</strong>
              {cert.organization ? ` — ${cert.organization}` : ''}
              {cert.date ? ` (${cert.date})` : ''}
            </div>
          ))}
        </div>
      );
    }

    if (key === 'additional' && hasAdditional) {
      const labels = {
        internships: 'Internships',
        achievements: 'Achievements',
        awards: 'Awards',
        languages: 'Languages',
        hobbies: 'Hobbies',
        volunteer: 'Volunteer Experience',
        publications: 'Publications',
        references: 'References'
      };
      return (
        <div key="additional" style={{ marginBottom: `${gap}px`, breakInside: 'avoid' }}>
          <div style={headingStyle}>Additional Information</div>
          <div style={{ display: 'grid', gap: '5px' }}>
            {Object.entries(data.additional).map(([subKey, items]) =>
              items && items.length > 0 ? (
                <div key={subKey} style={{ fontSize: `${12 * scale}px`, color: '#334155' }}>
                  <strong style={{ color: '#0f172a' }}>{labels[subKey] || subKey}: </strong>
                  <span>{items.join(', ')}</span>
                </div>
              ) : null
            )}
          </div>
        </div>
      );
    }

    return null;
  };

  // Layout helpers per template
  const isSidebarLeft = templateId === 'modern' || templateId === 'professional' || templateId === 'creative';
  const isDarkSidebar = templateId === 'creative';
  const isColoredHeader = templateId === 'modern' || templateId === 'technical';
  const isCompact = templateId === 'compact';

  const baseHeading = {
    fontSize: `${13 * scale}px`,
    fontWeight: 800,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: templateId === 'minimal' ? '#111827' : accent,
    borderBottom:
      templateId === 'elegant'
        ? '1px solid #cbd5e1'
        : templateId === 'minimal'
        ? '1px solid #111827'
        : `2px solid ${accent}`,
    paddingBottom: '4px',
    marginBottom: '8px'
  };

  const photoEl = showPhoto ? (
    <img
      src={p.photo}
      alt="Profile"
      style={{
        width: isSidebarLeft ? '92px' : '78px',
        height: isSidebarLeft ? '92px' : '78px',
        borderRadius: templateId === 'creative' || templateId === 'modern' ? '50%' : '8px',
        objectFit: 'cover',
        border: `2px solid ${isDarkSidebar ? '#ffffff' : accent}`,
        flexShrink: 0
      }}
    />
  ) : null;

  // Sidebar content for two-column templates
  const sidebarKeys = ['skills', 'certifications', 'additional'];
  const mainKeys = order.filter((k) => !sidebarKeys.includes(k));

  return (
    <div
      style={{
        width: '794px',
        minHeight: '1123px',
        background: '#ffffff',
        color: '#0f172a',
        fontFamily,
        boxSizing: 'border-box',
        padding: isColoredHeader || isDarkSidebar ? '0' : isCompact ? '24px 28px' : '36px 42px',
        boxShadow: '0 2px 16px rgba(15, 23, 42, 0.08)',
        textAlign: 'left'
      }}
    >
      {/* Header for Colored Header templates (Modern / Technical) */}
      {isColoredHeader && (
        <div
          style={{
            background: templateId === 'technical' ? '#0f172a' : accent,
            color: '#ffffff',
            padding: '28px 38px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '20px'
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: `${26 * scale}px`, fontWeight: 800, letterSpacing: '-0.01em' }}>
              {fullName}
            </h1>
            <div style={{ fontSize: `${14 * scale}px`, opacity: 0.92, marginTop: '4px', fontWeight: 600 }}>
              {jobTitle}
            </div>
            {contactItems.length > 0 && (
              <div style={{ fontSize: `${11.5 * scale}px`, opacity: 0.88, marginTop: '10px', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                {contactItems.map((c, idx) => (
                  <span key={idx}>{c}</span>
                ))}
              </div>
            )}
          </div>
          {photoEl}
        </div>
      )}

      {/* Two-Column Sidebar Layout (Modern / Professional / Creative) */}
      {isSidebarLeft ? (
        <div style={{ display: 'flex', minHeight: isColoredHeader ? '980px' : '1050px' }}>
          <div
            style={{
              width: '32%',
              background: isDarkSidebar ? accent : templateId === 'professional' ? '#f1f5f9' : '#f8fafc',
              color: isDarkSidebar ? '#ffffff' : '#0f172a',
              padding: isColoredHeader ? '24px 20px' : '32px 22px',
              borderRight: isDarkSidebar ? 'none' : '1px solid #e2e8f0',
              boxSizing: 'border-box'
            }}
          >
            {!isColoredHeader && (
              <div style={{ marginBottom: '20px', textAlign: templateId === 'creative' ? 'center' : 'left' }}>
                {photoEl && <div style={{ marginBottom: '12px' }}>{photoEl}</div>}
                <h1 style={{ margin: 0, fontSize: `${21 * scale}px`, fontWeight: 800, color: isDarkSidebar ? '#ffffff' : '#0f172a' }}>
                  {fullName}
                </h1>
                <div style={{ fontSize: `${12.5 * scale}px`, marginTop: '4px', opacity: 0.9, fontWeight: 600 }}>
                  {jobTitle}
                </div>
              </div>
            )}

            {contactItems.length > 0 && (
              <div style={{ marginBottom: `${gap}px` }}>
                <div
                  style={{
                    ...baseHeading,
                    color: isDarkSidebar ? '#ffffff' : accent,
                    borderBottomColor: isDarkSidebar ? 'rgba(255,255,255,0.35)' : accent
                  }}
                >
                  Contact
                </div>
                <div style={{ display: 'grid', gap: '5px', fontSize: `${11.5 * scale}px`, opacity: 0.92, wordBreak: 'break-word' }}>
                  {contactItems.map((c, idx) => (
                    <div key={idx}>{c}</div>
                  ))}
                </div>
              </div>
            )}

            {sidebarKeys.map((k) =>
              renderSectionContent(k, {
                ...baseHeading,
                color: isDarkSidebar ? '#ffffff' : accent,
                borderBottomColor: isDarkSidebar ? 'rgba(255,255,255,0.35)' : accent
              })
            )}
          </div>

          <div style={{ width: '68%', padding: isColoredHeader ? '24px 32px' : '32px 32px', boxSizing: 'border-box' }}>
            {mainKeys.map((k) => renderSectionContent(k, baseHeading))}
          </div>
        </div>
      ) : (
        /* Single-Column & Compact/Fresher/Executive/Elegant/Classic/Minimal Layouts */
        <div style={{ padding: isColoredHeader ? '24px 38px' : '0' }}>
          {!isColoredHeader && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: templateId === 'classic' || templateId === 'elegant' ? 'center' : 'space-between',
                textAlign: templateId === 'classic' || templateId === 'elegant' ? 'center' : 'left',
                gap: '18px',
                borderBottom: templateId === 'executive' ? `3px solid ${accent}` : '1px solid #cbd5e1',
                paddingBottom: '14px',
                marginBottom: `${gap}px`
              }}
            >
              <div style={{ flex: 1 }}>
                <h1
                  style={{
                    margin: 0,
                    fontSize: `${26 * scale}px`,
                    fontWeight: 800,
                    color: templateId === 'minimal' ? '#111827' : accent
                  }}
                >
                  {fullName}
                </h1>
                <div style={{ fontSize: `${14 * scale}px`, fontWeight: 600, color: '#334155', marginTop: '3px' }}>
                  {jobTitle}
                </div>
                {contactItems.length > 0 && (
                  <div
                    style={{
                      fontSize: `${11.5 * scale}px`,
                      color: '#475569',
                      marginTop: '8px',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: templateId === 'classic' || templateId === 'elegant' ? 'center' : 'flex-start',
                      gap: '10px'
                    }}
                  >
                    {contactItems.map((c, idx) => (
                      <span key={idx}>{c}</span>
                    ))}
                  </div>
                )}
              </div>
              {photoEl}
            </div>
          )}

          {isCompact ? (
            <div style={{ display: 'grid', gridTemplateColumns: '60% 37%', gap: '3%' }}>
              <div>{order.filter((k) => ['summary', 'experience', 'projects'].includes(k)).map((k) => renderSectionContent(k, baseHeading))}</div>
              <div>{order.filter((k) => ['education', 'skills', 'certifications', 'additional'].includes(k)).map((k) => renderSectionContent(k, baseHeading))}</div>
            </div>
          ) : (
            order.map((k) => renderSectionContent(k, baseHeading))
          )}
        </div>
      )}
    </div>
  );
};

export default ResumePreviewRenderer;
