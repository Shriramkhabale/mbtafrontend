import React from 'react';
import { DEFAULT_BIODATA_SECTIONS } from './biodataData';

const FONT_SCALE = { small: 0.9, medium: 1, large: 1.1 };
const SPACING_PX = { compact: 10, normal: 15, relaxed: 22 };
const PHOTO_PX = { small: 86, medium: 112, large: 138 };

const Row = ({ label, value, scale, labelWidth = '165px' }) => {
  if (!value) return null;
  return (
    <div style={{ display: 'flex', fontSize: `${12.5 * scale}px`, lineHeight: 1.5, marginBottom: '4px' }}>
      <span style={{ width: labelWidth, flexShrink: 0, fontWeight: 600, color: '#334155' }}>{label}</span>
      <span style={{ width: '14px', flexShrink: 0, color: '#64748b' }}>:</span>
      <span style={{ flex: 1, color: '#0f172a', wordBreak: 'break-word' }}>{value}</span>
    </div>
  );
};

const BiodataPreviewRenderer = ({
  templateId = 'classic',
  biodataType = 'matrimonial',
  data,
  design,
  isSample = false
}) => {
  const p = data?.personal || {};
  const r = data?.religious || {};
  const occ = data?.occupation || {};
  const fam = data?.family || {};
  const part = data?.partner || {};
  const con = data?.contact || {};
  const add = data?.additional || {};

  const mainColor = design?.mainColor || '#1d4ed8';
  const headingColor = design?.headingColor || mainColor;
  const fontFamily = design?.fontFamily || 'Georgia, serif';
  const scale = FONT_SCALE[design?.fontSize || 'medium'] || 1;
  const gap = SPACING_PX[design?.sectionSpacing || 'normal'] || 15;
  const photoDim = PHOTO_PX[design?.photoSize || 'medium'] || 112;
  const photoAlign = design?.photoAlign || 'right';
  const borderStyle = design?.borderStyle || 'solid';
  const order = design?.sectionOrder?.length ? design.sectionOrder : DEFAULT_BIODATA_SECTIONS;

  const isCream = templateId === 'royal' || templateId === 'floral';
  const isGreenHeader = templateId === 'modern';
  const isTraditional = templateId === 'traditional' || templateId === 'royal' || templateId === 'floral';
  const isCenteredHeading = templateId === 'royal' || templateId === 'traditional' || templateId === 'floral';

  const outerBorder =
    borderStyle === 'double'
      ? `4px double ${mainColor}`
      : borderStyle === 'solid'
      ? `2px solid ${mainColor}`
      : borderStyle === 'thin'
      ? `1px solid #cbd5e1`
      : 'none';

  const headingStyle = {
    fontSize: `${13.5 * scale}px`,
    fontWeight: 800,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: headingColor,
    borderBottom: `1.5px solid ${headingColor}`,
    paddingBottom: '4px',
    marginBottom: '8px',
    textAlign: isCenteredHeading ? 'center' : 'left'
  };

  const fullName = p.fullName || (isSample ? 'Ananya Deshmukh' : 'Your Full Name');
  const titleBadge =
    biodataType === 'matrimonial'
      ? 'BIODATA'
      : biodataType === 'professional'
      ? 'PROFESSIONAL BIODATA'
      : 'PERSONAL BIODATA';

  const photoEl = p.photo ? (
    <img
      src={p.photo}
      alt="Profile"
      style={{
        width: `${photoDim}px`,
        height: `${Math.round(photoDim * 1.18)}px`,
        objectFit: 'cover',
        borderRadius: templateId === 'modern' || templateId === 'floral' ? '12px' : '6px',
        border: `2px solid ${mainColor}`,
        flexShrink: 0
      }}
    />
  ) : null;

  const renderSection = (key) => {
    if (key === 'personal') {
      const hasAny =
        p.dob || p.age || p.gender || p.height || p.weight || p.bloodGroup || p.complexion ||
        p.maritalStatus || p.nationality || p.motherTongue || p.languagesKnown || p.currentAddress;
      if (!hasAny && !isSample) return null;
      return (
        <div key="personal" style={{ marginBottom: `${gap}px`, breakInside: 'avoid' }}>
          <div style={headingStyle}>Personal Details</div>
          <Row label="Date of Birth" value={p.dob} scale={scale} />
          <Row label="Age" value={p.age} scale={scale} />
          <Row label="Gender" value={p.gender} scale={scale} />
          <Row label="Height" value={p.height} scale={scale} />
          <Row label="Weight" value={p.weight} scale={scale} />
          <Row label="Blood Group" value={p.bloodGroup} scale={scale} />
          <Row label="Complexion" value={p.complexion} scale={scale} />
          <Row label="Marital Status" value={p.maritalStatus} scale={scale} />
          <Row label="Nationality" value={p.nationality} scale={scale} />
          <Row label="Mother Tongue" value={p.motherTongue} scale={scale} />
          <Row label="Languages Known" value={p.languagesKnown} scale={scale} />
          <Row label="Current Address" value={p.currentAddress} scale={scale} />
        </div>
      );
    }

    if (key === 'religious' && biodataType !== 'professional') {
      const hasAny = Object.values(r).some(Boolean);
      if (!hasAny) return null;
      return (
        <div key="religious" style={{ marginBottom: `${gap}px`, breakInside: 'avoid' }}>
          <div style={headingStyle}>Religious & Cultural Details</div>
          <Row label="Religion" value={r.religion} scale={scale} />
          <Row label="Caste" value={r.caste} scale={scale} />
          <Row label="Sub-caste" value={r.subCaste} scale={scale} />
          <Row label="Gotra" value={r.gotra} scale={scale} />
          <Row label="Rashi" value={r.rashi} scale={scale} />
          <Row label="Nakshatra" value={r.nakshatra} scale={scale} />
          <Row label="Manglik Status" value={r.manglik} scale={scale} />
          <Row label="Horoscope Details" value={r.horoscope} scale={scale} />
        </div>
      );
    }

    if (key === 'education' && data?.education?.length > 0) {
      return (
        <div key="education" style={{ marginBottom: `${gap}px`, breakInside: 'avoid' }}>
          <div style={headingStyle}>Education Details</div>
          {data.education.map((edu, i) => (
            <div key={i} style={{ marginBottom: '6px', fontSize: `${12.5 * scale}px`, color: '#0f172a' }}>
              <strong>
                {[edu.qualification, edu.degree, edu.specialization].filter(Boolean).join(' – ')}
              </strong>
              <div style={{ color: '#334155', fontSize: `${12 * scale}px` }}>
                {[edu.institution, edu.university, edu.passingYear, edu.score].filter(Boolean).join(' • ')}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (key === 'occupation') {
      const hasAny = Object.values(occ).some(Boolean);
      if (!hasAny) return null;
      return (
        <div key="occupation" style={{ marginBottom: `${gap}px`, breakInside: 'avoid' }}>
          <div style={headingStyle}>Occupation & Career</div>
          <Row label="Occupation" value={occ.occupation} scale={scale} />
          <Row label="Designation" value={occ.designation} scale={scale} />
          <Row label="Company / Org" value={occ.company} scale={scale} />
          <Row label="Employment Type" value={occ.employmentType} scale={scale} />
          <Row label="Work Location" value={occ.workLocation} scale={scale} />
          <Row label="Annual Income" value={occ.annualIncome} scale={scale} />
          <Row label="Business Details" value={occ.businessDetails} scale={scale} />
        </div>
      );
    }

    if (key === 'family') {
      const hasAny = Object.values(fam).some(Boolean);
      if (!hasAny) return null;
      return (
        <div key="family" style={{ marginBottom: `${gap}px`, breakInside: 'avoid' }}>
          <div style={headingStyle}>Family Details</div>
          <Row label="Father's Name" value={fam.fatherName} scale={scale} />
          <Row label="Father's Occupation" value={fam.fatherOccupation} scale={scale} />
          <Row label="Mother's Name" value={fam.motherName} scale={scale} />
          <Row label="Mother's Occupation" value={fam.motherOccupation} scale={scale} />
          <Row label="Brothers" value={fam.brothers} scale={scale} />
          <Row label="Sisters" value={fam.sisters} scale={scale} />
          <Row label="Siblings Status" value={fam.siblingsMarital} scale={scale} />
          <Row label="Family Type" value={fam.familyType} scale={scale} />
          <Row label="Family Values" value={fam.familyValues} scale={scale} />
          <Row label="Family Background" value={fam.familyBackground} scale={scale} />
          <Row label="Native Place" value={fam.nativePlace} scale={scale} />
        </div>
      );
    }

    if (key === 'partner' && biodataType === 'matrimonial') {
      const hasAny = Object.values(part).some(Boolean);
      if (!hasAny) return null;
      return (
        <div key="partner" style={{ marginBottom: `${gap}px`, breakInside: 'avoid' }}>
          <div style={headingStyle}>Partner Preferences</div>
          <Row label="Preferred Age" value={part.ageRange} scale={scale} />
          <Row label="Preferred Height" value={part.heightRange} scale={scale} />
          <Row label="Preferred Education" value={part.education} scale={scale} />
          <Row label="Preferred Profession" value={part.profession} scale={scale} />
          <Row label="Preferred Location" value={part.location} scale={scale} />
          <Row label="Family Background" value={part.familyBackground} scale={scale} />
          <Row label="Expectations" value={part.expectations} scale={scale} />
        </div>
      );
    }

    if (key === 'contact') {
      const hasAny = Object.values(con).some(Boolean) || p.contactNumber || p.email;
      if (!hasAny) return null;
      return (
        <div key="contact" style={{ marginBottom: `${gap}px`, breakInside: 'avoid' }}>
          <div style={headingStyle}>Contact Details</div>
          <Row label="Contact Person" value={con.personName} scale={scale} />
          <Row label="Relationship" value={con.relationship} scale={scale} />
          <Row label="Mobile Number" value={con.mobile || p.contactNumber} scale={scale} />
          <Row label="Alternate Mobile" value={con.altMobile} scale={scale} />
          <Row label="Email Address" value={con.email || p.email} scale={scale} />
          <Row label="Address" value={con.address} scale={scale} />
        </div>
      );
    }

    if (key === 'additional') {
      const hasAny = Object.values(add).some(Boolean);
      if (!hasAny) return null;
      return (
        <div key="additional" style={{ marginBottom: `${gap}px`, breakInside: 'avoid' }}>
          <div style={headingStyle}>Additional Information</div>
          <Row label="About Me" value={add.aboutMe} scale={scale} />
          <Row label="Personality" value={add.personality} scale={scale} />
          <Row label="Hobbies" value={add.hobbies} scale={scale} />
          <Row label="Interests" value={add.interests} scale={scale} />
          <Row label="Achievements" value={add.achievements} scale={scale} />
          <Row label="Lifestyle" value={add.lifestyle} scale={scale} />
          <Row label="Languages" value={add.languages} scale={scale} />
          <Row label="Other Info" value={add.otherInfo} scale={scale} />
        </div>
      );
    }

    return null;
  };

  return (
    <div
      style={{
        width: '794px',
        minHeight: '1123px',
        background: isCream ? '#fdf8f0' : '#ffffff',
        color: '#0f172a',
        fontFamily,
        boxSizing: 'border-box',
        padding: isGreenHeader ? '0' : '28px 36px',
        border: outerBorder,
        boxShadow: '0 2px 16px rgba(15, 23, 42, 0.08)',
        textAlign: 'left'
      }}
    >
      {/* Header */}
      {isGreenHeader ? (
        <div
          style={{
            background: mainColor,
            color: '#ffffff',
            padding: '26px 36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexDirection: photoAlign === 'left' ? 'row-reverse' : 'row',
            gap: '20px',
            marginBottom: `${gap}px`
          }}
        >
          <div>
            <div style={{ fontSize: '11px', letterSpacing: '0.18em', opacity: 0.9, fontWeight: 700, marginBottom: '4px' }}>
              {titleBadge}
            </div>
            <h1 style={{ margin: 0, fontSize: `${26 * scale}px`, fontWeight: 800 }}>{fullName}</h1>
            {(occ.designation || p.contactNumber) && (
              <div style={{ fontSize: `${12.5 * scale}px`, opacity: 0.9, marginTop: '4px' }}>
                {[occ.designation, p.contactNumber].filter(Boolean).join(' • ')}
              </div>
            )}
          </div>
          {photoEl}
        </div>
      ) : (
        <div
          style={{
            textAlign: photoAlign === 'center' ? 'center' : 'left',
            marginBottom: `${gap}px`,
            paddingBottom: '12px',
            borderBottom: `2px solid ${mainColor}`
          }}
        >
          {isTraditional && (
            <div style={{ textAlign: 'center', fontSize: '12px', fontWeight: 700, color: mainColor, letterSpacing: '0.14em', marginBottom: '6px' }}>
              || SHREE GANESHAYA NAMAH ||
            </div>
          )}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: photoAlign === 'center' ? 'center' : 'space-between',
              flexDirection: photoAlign === 'left' ? 'row-reverse' : photoAlign === 'center' ? 'column' : 'row',
              gap: '16px'
            }}
          >
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.16em', color: mainColor, marginBottom: '2px' }}>
                {titleBadge}
              </div>
              <h1 style={{ margin: 0, fontSize: `${25 * scale}px`, fontWeight: 800, color: '#0f172a' }}>
                {fullName}
              </h1>
              {occ.designation && (
                <div style={{ fontSize: `${13 * scale}px`, color: '#475569', marginTop: '2px', fontWeight: 600 }}>
                  {occ.designation}
                </div>
              )}
            </div>
            {photoEl}
          </div>
        </div>
      )}

      {/* Body */}
      <div style={{ padding: isGreenHeader ? '0 36px 28px' : '0' }}>
        {order.map((secKey) => renderSection(secKey))}
      </div>
    </div>
  );
};

export default BiodataPreviewRenderer;
