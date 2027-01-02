import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { API_URL } from '../../utils/apiClient';
import { resolveEmployeePhotoUrl } from '../../utils/employeePhoto';

const isSafeHttpsUrl = (url) => {
  try {
    const parsed = new URL(String(url || '').trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export default function PublicRetailerProfile() {
  const { retailerId, slug } = useParams();
  const profileLookup = slug || retailerId;
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);

    fetch(`${API_URL}/api/users/public-profile/${slug ? `slug/${encodeURIComponent(slug)}` : encodeURIComponent(retailerId || '')}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.success || !data.publicProfile) {
          if (active) setNotFound(true);
          return;
        }
        if (active) setProfile(data.publicProfile);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [profileLookup, slug, retailerId]);

  const publicUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: profile?.shopDisplayName || 'MB Mitra Retailer',
          text: `Connect with ${profile?.shopDisplayName || 'this MB Mitra retailer'} on MB Mitra`,
          url: publicUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    handleCopy();
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', fontFamily: 'Inter, system-ui, -apple-system, sans-serif' }}>
        <div style={{ textAlign: 'center', color: '#475569' }}>
          <div style={{ width: '40px', height: '40px', border: '3px solid #E2E8F0', borderTopColor: '#EA580C', borderRadius: '50%', margin: '0 auto 14px', animation: 'spin 0.8s linear infinite' }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <div style={{ fontSize: '14px', fontWeight: 600 }}>Loading business profile...</div>
        </div>
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div style={{ minHeight: '100vh', background: '#F8FAFC', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', fontFamily: 'Inter, system-ui, -apple-system, sans-serif' }}>
        <div style={{ maxWidth: '420px', width: '100%', background: '#FFFFFF', borderRadius: '20px', padding: '36px 28px', textAlign: 'center', border: '1px solid #E2E8F0', boxShadow: '0 12px 32px rgba(15,23,42,0.06)' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: '#FFF7ED', border: '1px solid #FED7AA', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '26px', margin: '0 auto 16px' }}>
            🏪
          </div>
          <h1 style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: 800, color: '#0F172A' }}>Profile Not Found</h1>
          <p style={{ margin: '0 0 22px', fontSize: '14px', color: '#64748B', lineHeight: 1.55 }}>
            We could not find an MB Mitra business profile for <strong>{profileLookup}</strong>. Please check the link and try again.
          </p>
          <Link to="/login" style={{ display: 'inline-block', padding: '10px 20px', borderRadius: '10px', background: '#0F172A', color: '#FFFFFF', textDecoration: 'none', fontSize: '13.5px', fontWeight: 700 }}>
            Visit MB Mitra
          </Link>
        </div>
      </div>
    );
  }

  const logoUrl = resolveEmployeePhotoUrl(profile.shopLogo);
  const initials = (profile.shopDisplayName || 'MB')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  const locationStr = [profile.city, profile.state].filter(Boolean).join(', ');
  const addressStr = [profile.shopAddress, locationStr, profile.pincode].filter(Boolean).join(', ');
  const publicFields = Array.isArray(profile.publicProfileFields)
    ? profile.publicProfileFields.filter((field) => field?.name && field?.value)
    : [];
  const waUrl = isSafeHttpsUrl(profile.socialLinks?.whatsapp) ? profile.socialLinks.whatsapp : '';
  const fbUrl = isSafeHttpsUrl(profile.socialLinks?.facebook) ? profile.socialLinks.facebook : '';
  const igUrl = isSafeHttpsUrl(profile.socialLinks?.instagram) ? profile.socialLinks.instagram : '';
  const hasAnySocial = Boolean(waUrl || fbUrl || igUrl);

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(180deg, #F8FAFC 0%, #EFF6FF 100%)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '24px 16px', boxSizing: 'border-box', fontFamily: 'Inter, system-ui, -apple-system, sans-serif', color: '#0F172A' }}>
      {/* Top Branding Bar */}
      <header style={{ maxWidth: '520px', width: '100%', margin: '0 auto 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '12px' }}>MB</span>
          <span style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.2px' }}>MB MITRA</span>
        </div>
        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#0369A1', background: '#E0F2FE', padding: '4px 10px', borderRadius: '999px', border: '1px solid #BAE6FD' }}>
          Verified Business Card
        </span>
      </header>

      {/* Main Digital Business Card */}
      <main style={{ maxWidth: '520px', width: '100%', margin: '0 auto' }}>
        <div style={{ background: '#FFFFFF', borderRadius: '24px', overflow: 'hidden', border: '1px solid #E2E8F0', boxShadow: '0 20px 50px rgba(15,23,42,0.08)' }}>
          {/* Accent Header */}
          <div style={{ height: '108px', background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 60%, #EA580C 140%)', position: 'relative' }} />

          <div style={{ padding: '0 26px 28px', marginTop: '-52px', position: 'relative' }}>
            {/* Profile / Business Image */}
            <div style={{ width: '96px', height: '96px', borderRadius: '22px', background: '#FFFFFF', border: '4px solid #FFFFFF', boxShadow: '0 8px 24px rgba(15,23,42,0.12)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '14px' }}>
              {logoUrl ? (
                <img src={logoUrl} alt={profile.shopDisplayName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px', fontWeight: 800, color: '#EA580C' }}>
                  {initials}
                </div>
              )}
            </div>

            {/* Business Name & Meta */}
            <h1 style={{ margin: '0 0 6px', fontSize: '24px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.3px', lineHeight: 1.2 }}>
              {profile.shopDisplayName}
            </h1>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#475569', background: '#F1F5F9', padding: '4px 10px', borderRadius: '8px' }}>
                ID: {profile.retailerId}
              </span>
              {profile.businessCategory && (
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#C2410C', background: '#FFF7ED', padding: '4px 10px', borderRadius: '8px', border: '1px solid #FED7AA' }}>
                  {profile.businessCategory}
                </span>
              )}
              {locationStr && (
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#64748B' }}>
                  📍 {locationStr}
                </span>
              )}
            </div>

            {(addressStr || profile.shopPhone) && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '9px', marginBottom: '18px' }}>
                {addressStr && (
                  <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '11px', padding: '11px 13px' }}>
                    <div style={{ fontSize: '10px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>SHOP ADDRESS</div>
                    <div style={{ fontSize: '13px', color: '#334155', lineHeight: 1.5 }}>{addressStr}</div>
                  </div>
                )}
                {profile.shopPhone && (
                  <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '11px', padding: '11px 13px' }}>
                    <div style={{ fontSize: '10px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>SHOP PHONE</div>
                    <a href={`tel:${profile.shopPhone}`} style={{ fontSize: '13px', color: '#0369A1', fontWeight: 700, textDecoration: 'none' }}>{profile.shopPhone}</a>
                  </div>
                )}
              </div>
            )}

            {/* Business Description */}
            {profile.businessDescription && (
              <div style={{ background: '#F8FAFC', borderRadius: '14px', padding: '14px 16px', border: '1px solid #E2E8F0', marginBottom: '20px' }}>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '6px' }}>
                  About Business
                </div>
                <p style={{ margin: 0, fontSize: '14px', color: '#334155', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                  {profile.businessDescription}
                </p>
              </div>
            )}

            {publicFields.length > 0 && (
              <div style={{ marginBottom: '20px' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '10px' }}>
                  More Information
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '9px' }}>
                  {publicFields.map((field, index) => (
                    <div key={`${field.name}-${index}`} style={{ padding: '11px 13px', borderRadius: '10px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                      <div style={{ fontSize: '10px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>{field.name}</div>
                      <div style={{ fontSize: '13px', color: '#334155', overflowWrap: 'anywhere' }}>{field.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Social Media Connection Section */}
            {hasAnySocial && (
              <div style={{ marginBottom: '22px' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '10px' }}>
                  Connect With Us
                </div>
                <div style={{ display: 'grid', gap: '10px' }}>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '12px 16px', borderRadius: '12px', background: '#16A34A', color: '#FFFFFF', textDecoration: 'none', fontSize: '14px', fontWeight: 700, boxShadow: '0 6px 16px rgba(22,163,74,0.22)' }}
                    >
                      <span>💬</span> Chat on WhatsApp
                    </a>
                  )}
                  {fbUrl && (
                    <a
                      href={fbUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '12px 16px', borderRadius: '12px', background: '#1877F2', color: '#FFFFFF', textDecoration: 'none', fontSize: '14px', fontWeight: 700, boxShadow: '0 6px 16px rgba(24,119,242,0.2)' }}
                    >
                      <span>📘</span> Visit Facebook Page
                    </a>
                  )}
                  {igUrl && (
                    <a
                      href={igUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '12px 16px', borderRadius: '12px', background: 'linear-gradient(135deg, #E1306C 0%, #F77737 100%)', color: '#FFFFFF', textDecoration: 'none', fontSize: '14px', fontWeight: 700, boxShadow: '0 6px 16px rgba(225,48,108,0.22)' }}
                    >
                      <span>📸</span> Follow on Instagram
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Share / Copy Actions */}
            <div style={{ display: 'flex', gap: '10px', paddingTop: '14px', borderTop: '1px solid #E2E8F0' }}>
              <button
                type="button"
                onClick={handleCopy}
                style={{ flex: 1, padding: '10px 14px', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#0F172A', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
              >
                {copied ? '✅ Link Copied' : '🔗 Copy Link'}
              </button>
              <button
                type="button"
                onClick={handleShare}
                style={{ flex: 1, padding: '10px 14px', borderRadius: '10px', border: 'none', background: '#0F172A', color: '#FFFFFF', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
              >
                📤 Share Card
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer style={{ maxWidth: '520px', width: '100%', margin: '20px auto 0', textAlign: 'center', fontSize: '12px', color: '#64748B' }}>
        Powered by <strong style={{ color: '#0F172A' }}>MB Mitra</strong> • Digital Business Card
      </footer>
    </div>
  );
}
