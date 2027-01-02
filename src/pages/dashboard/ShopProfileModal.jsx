import React, { useEffect, useMemo, useState } from 'react';
import { API_URL } from '../../utils/apiClient';
import { resolveEmployeePhotoUrl } from '../../utils/employeePhoto';

const inputStyle = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #CBD5E1',
  borderRadius: '9px',
  fontSize: '13px',
  boxSizing: 'border-box',
};

const EMPTY_SHOP_PROFILE = {};

const slugPart = (value) => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

export default function ShopProfileModal({ profile, retailerId, onClose, onSaved }) {
  const shop = profile?.shopProfile || EMPTY_SHOP_PROFILE;
  const details = profile?.retailerDetails || {};
  const initialForm = useMemo(() => ({
    shopDisplayName: shop.shopDisplayName || details.agencyName || '',
    businessCategory: shop.businessCategory || '',
    shopAddress: shop.shopAddress || '',
    city: shop.city || '',
    state: shop.state || '',
    pincode: shop.pincode || '',
    shopPhone: shop.shopPhone || '',
    businessDescription: shop.businessDescription || '',
    whatsapp: shop.socialLinks?.whatsapp || '',
    facebook: shop.socialLinks?.facebook || '',
    instagram: shop.socialLinks?.instagram || '',
    publicProfileFields: Array.isArray(shop.publicProfileFields) ? shop.publicProfileFields : [],
  }), [details.agencyName, shop]);
  const [form, setForm] = useState(initialForm);
  const [editing, setEditing] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [previewLogo, setPreviewLogo] = useState('');

  useEffect(() => {
    if (!logoFile) {
      setPreviewLogo('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(logoFile);
    setPreviewLogo(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [logoFile]);

  useEffect(() => {
    setForm(initialForm);
  }, [initialForm]);

  const slug = shop.publicProfileSlug || `${slugPart(form.shopDisplayName || details.agencyName || 'shop').slice(0, 60)}-${slugPart(retailerId)}`;
  const profileUrl = `${window.location.origin}/shop/${slug}`;
  const logoUrl = previewLogo || (!removeLogo ? resolveEmployeePhotoUrl(shop.shopLogo) : '');
  const location = [form.shopAddress || shop.shopAddress, [form.city || shop.city, form.state || shop.state].filter(Boolean).join(', ')]
    .filter(Boolean)
    .join(' · ');
  const socialLinks = [
    ['WhatsApp', form.whatsapp],
    ['Facebook', form.facebook],
    ['Instagram', form.instagram],
  ].filter(([, value]) => value);

  const updateField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const addCustomField = () => {
    setForm((current) => ({
      ...current,
      publicProfileFields: current.publicProfileFields.length < 10
        ? [...current.publicProfileFields, { name: '', value: '' }]
        : current.publicProfileFields,
    }));
  };

  const updateCustomField = (index, key, value) => {
    setForm((current) => ({
      ...current,
      publicProfileFields: current.publicProfileFields.map((field, fieldIndex) => (
        fieldIndex === index ? { ...field, [key]: value } : field
      )),
    }));
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const token = sessionStorage.getItem('sessionToken')
        || localStorage.getItem('sessionToken')
        || localStorage.getItem('token')
        || localStorage.getItem('authToken')
        || '';
      const body = new FormData();
      [
        'shopDisplayName',
        'businessCategory',
        'shopAddress',
        'city',
        'state',
        'pincode',
        'shopPhone',
        'businessDescription',
        'whatsapp',
        'facebook',
        'instagram',
      ].forEach((key) => body.append(key, form[key] || ''));
      body.append('publicProfileFields', JSON.stringify(form.publicProfileFields));
      if (logoFile) body.append('shopLogo', logoFile);
      if (removeLogo) body.append('removeShopLogo', 'true');

      const response = await fetch(`${API_URL}/api/users/profile`, {
        method: 'PUT',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body,
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.shopProfile) {
        throw new Error(data.message || 'Failed to save shop profile.');
      }

      onSaved(data.shopProfile);
      setLogoFile(null);
      setRemoveLogo(false);
      setEditing(false);
      setMessage('Shop profile saved.');
    } catch (saveError) {
      setError(saveError.message || 'Failed to save shop profile.');
    } finally {
      setSaving(false);
    }
  };

  const copyProfileLink = async () => {
    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopied(true);
      setMessage('Shop link copied.');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setError('Unable to copy the shop link. Select and copy the URL below.');
    }
  };

  const shareProfile = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: form.shopDisplayName || 'MB Mitra Shop',
          text: `Visit ${form.shopDisplayName || 'my shop'} on MB Mitra`,
          url: profileUrl,
        });
      } catch (shareError) {
        if (shareError?.name !== 'AbortError') setError('Unable to share the shop profile.');
      }
    } else {
      await copyProfileLink();
    }
  };

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      style={{ position: 'fixed', inset: 0, zIndex: 4000, background: 'rgba(15,23,42,0.68)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-profile-modal-title"
        style={{ width: 'min(860px, 100%)', maxHeight: '92vh', overflowY: 'auto', background: '#FFFFFF', borderRadius: '18px', boxShadow: '0 24px 70px rgba(0,0,0,0.3)' }}
      >
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 22px', borderBottom: '1px solid #E2E8F0', gap: '12px' }}>
          <div>
            <h2 id="shop-profile-modal-title" style={{ margin: 0, fontSize: '19px', color: '#0F172A' }}>Shop Profile</h2>
            <p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '12px' }}>Preview or edit the business information customers can see.</p>
          </div>
          <button type="button" aria-label="Close shop profile" onClick={onClose} style={{ border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFFFFF', padding: '7px 11px', cursor: 'pointer', color: '#334155' }}>Close</button>
        </header>

        <div style={{ padding: '22px' }}>
          {error && <div role="alert" style={{ marginBottom: '14px', padding: '10px 12px', background: '#FEF2F2', color: '#B91C1C', borderRadius: '9px', fontSize: '13px' }}>{error}</div>}
          {message && <div role="status" style={{ marginBottom: '14px', padding: '10px 12px', background: '#F0FDF4', color: '#166534', borderRadius: '9px', fontSize: '13px' }}>{message}</div>}

          {editing ? (
            <form onSubmit={saveProfile}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '18px' }}>
                <div>
                  <label htmlFor="shop-profile-logo" style={{ display: 'block', marginBottom: '6px', fontWeight: 700, fontSize: '12px', color: '#475569' }}>Shop Logo</label>
                  <input id="shop-profile-logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { setLogoFile(event.target.files?.[0] || null); setRemoveLogo(false); }} />
                  {logoUrl && <img src={logoUrl} alt="Shop logo preview" style={{ display: 'block', width: '90px', height: '90px', objectFit: 'cover', borderRadius: '14px', marginTop: '12px' }} />}
                  {shop.shopLogo && !removeLogo && <button type="button" onClick={() => { setRemoveLogo(true); setLogoFile(null); }} style={{ marginTop: '9px', border: 0, background: 'none', color: '#B91C1C', padding: 0, cursor: 'pointer', fontSize: '12px' }}>Remove current logo</button>}
                </div>
                <div style={{ display: 'grid', gap: '11px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>Shop Display Name
                    <input required maxLength={120} value={form.shopDisplayName} onChange={(event) => updateField('shopDisplayName', event.target.value)} style={{ ...inputStyle, marginTop: '5px' }} />
                  </label>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>Business Category
                    <input maxLength={80} value={form.businessCategory} onChange={(event) => updateField('businessCategory', event.target.value)} style={{ ...inputStyle, marginTop: '5px' }} />
                  </label>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>Shop Contact Phone
                    <input inputMode="numeric" maxLength={10} value={form.shopPhone} onChange={(event) => updateField('shopPhone', event.target.value.replace(/\D/g, '').slice(0, 10))} style={{ ...inputStyle, marginTop: '5px' }} />
                  </label>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginTop: '16px' }}>
                {[
                  ['shopAddress', 'Shop Address', 250],
                  ['city', 'City', 80],
                  ['state', 'State', 80],
                  ['pincode', 'Pincode', 6],
                ].map(([key, label, maxLength]) => (
                  <label key={key} style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>{label}
                    <input maxLength={maxLength} value={form[key]} onChange={(event) => updateField(key, event.target.value)} style={{ ...inputStyle, marginTop: '5px' }} />
                  </label>
                ))}
              </div>

              <label style={{ display: 'block', marginTop: '14px', fontSize: '12px', fontWeight: 700, color: '#475569' }}>About the Business
                <textarea maxLength={500} rows={3} value={form.businessDescription} onChange={(event) => updateField('businessDescription', event.target.value)} style={{ ...inputStyle, display: 'block', marginTop: '5px', resize: 'vertical', fontFamily: 'inherit' }} />
              </label>

              <h3 style={{ margin: '20px 0 10px', fontSize: '14px', color: '#0F172A' }}>Social Links</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                {[
                  ['whatsapp', 'WhatsApp number or link', '9876543210 or https://wa.me/...'],
                  ['facebook', 'Facebook URL', 'https://facebook.com/yourpage'],
                  ['instagram', 'Instagram URL', 'https://instagram.com/yourhandle'],
                ].map(([key, label, placeholder]) => (
                  <label key={key} style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>{label}
                    <input value={form[key]} onChange={(event) => updateField(key, event.target.value)} placeholder={placeholder} style={{ ...inputStyle, marginTop: '5px' }} />
                  </label>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px', gap: '12px', flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '14px', color: '#0F172A' }}>Additional Public Details</h3>
                  <p style={{ margin: '4px 0 0', fontSize: '11px', color: '#64748B' }}>Only add information you want visible to anyone with your shop link. Up to 10 fields.</p>
                </div>
                <button type="button" disabled={form.publicProfileFields.length >= 10} onClick={addCustomField} style={{ border: '1px solid #FED7AA', background: '#FFF7ED', color: '#C2410C', borderRadius: '8px', padding: '8px 11px', fontWeight: 700, cursor: 'pointer' }}>+ Add field</button>
              </div>
              <div style={{ display: 'grid', gap: '9px', marginTop: '10px' }}>
                {form.publicProfileFields.map((field, index) => (
                  <div key={`public-field-${index}`} style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr auto', gap: '8px', alignItems: 'center' }}>
                    <input aria-label={`Custom field name ${index + 1}`} maxLength={50} placeholder="Field name" value={field.name} onChange={(event) => updateCustomField(index, 'name', event.target.value)} style={inputStyle} />
                    <input aria-label={`Custom field value ${index + 1}`} maxLength={250} placeholder="Field value" value={field.value} onChange={(event) => updateCustomField(index, 'value', event.target.value)} style={inputStyle} />
                    <button type="button" aria-label={`Remove custom field ${index + 1}`} onClick={() => setForm((current) => ({ ...current, publicProfileFields: current.publicProfileFields.filter((_, fieldIndex) => fieldIndex !== index) }))} style={{ border: 0, color: '#B91C1C', background: 'transparent', cursor: 'pointer', fontSize: '12px' }}>Remove</button>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', marginTop: '22px' }}>
                <button type="button" disabled={saving} onClick={() => { setEditing(false); setForm(initialForm); setLogoFile(null); setRemoveLogo(false); }} style={{ padding: '10px 15px', borderRadius: '9px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#334155', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={saving} style={{ padding: '10px 17px', borderRadius: '9px', border: 0, background: '#EA580C', color: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>{saving ? 'Saving…' : 'Save Shop Profile'}</button>
              </div>
            </form>
          ) : (
            <>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center', paddingBottom: '17px', borderBottom: '1px solid #E2E8F0' }}>
                <div style={{ width: '86px', height: '86px', borderRadius: '15px', overflow: 'hidden', flexShrink: 0, background: '#FFF7ED', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#EA580C', fontWeight: 800, fontSize: '24px' }}>
                  {logoUrl ? <img src={logoUrl} alt={form.shopDisplayName || 'Shop logo'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (form.shopDisplayName || 'S').slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '22px', color: '#0F172A' }}>{form.shopDisplayName || 'Shop name not set'}</h3>
                  {form.businessCategory && <span style={{ display: 'inline-block', marginTop: '7px', padding: '4px 9px', borderRadius: '99px', background: '#FFF7ED', color: '#C2410C', fontSize: '12px', fontWeight: 700 }}>{form.businessCategory}</span>}
                </div>
              </div>

              {form.businessDescription && <p style={{ color: '#334155', lineHeight: 1.6, whiteSpace: 'pre-line' }}>{form.businessDescription}</p>}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '11px', marginTop: '15px' }}>
                {location && <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px' }}><strong style={{ display: 'block', fontSize: '11px', color: '#64748B' }}>ADDRESS</strong><span style={{ fontSize: '13px', color: '#0F172A' }}>{location}{form.pincode || shop.pincode ? ` · ${form.pincode || shop.pincode}` : ''}</span></div>}
                {(form.shopPhone || shop.shopPhone) && <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px' }}><strong style={{ display: 'block', fontSize: '11px', color: '#64748B' }}>SHOP CONTACT</strong><a href={`tel:${form.shopPhone || shop.shopPhone}`} style={{ fontSize: '13px', color: '#0F172A' }}>{form.shopPhone || shop.shopPhone}</a></div>}
                {socialLinks.length > 0 && <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px', gridColumn: '1 / -1' }}><strong style={{ display: 'block', fontSize: '11px', color: '#64748B', marginBottom: '5px' }}>SOCIAL LINKS</strong><div style={{ display: 'grid', gap: '5px', fontSize: '13px' }}>{socialLinks.map(([label, value]) => <div key={label}><strong>{label}: </strong>{/^https:\/\//i.test(value) ? <a href={value} target="_blank" rel="noopener noreferrer" style={{ color: '#0369A1', overflowWrap: 'anywhere' }}>{value}</a> : <span>{value}</span>}</div>)}</div></div>}
              </div>
              {form.publicProfileFields.length > 0 && <div style={{ marginTop: '18px' }}><h4 style={{ margin: '0 0 9px', color: '#0F172A' }}>More Information</h4><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '9px' }}>{form.publicProfileFields.filter((field) => field.name && field.value).map((field, index) => <div key={`${field.name}-${index}`} style={{ padding: '11px', background: '#F8FAFC', borderRadius: '9px' }}><strong style={{ display: 'block', fontSize: '11px', color: '#64748B' }}>{field.name}</strong><span style={{ fontSize: '13px', color: '#0F172A', overflowWrap: 'anywhere' }}>{field.value}</span></div>)}</div></div>}

              <div style={{ marginTop: '20px' }}>
                <label htmlFor="public-shop-link" style={{ display: 'block', marginBottom: '5px', fontSize: '11px', fontWeight: 700, color: '#64748B' }}>SHAREABLE SHOP LINK</label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <input id="public-shop-link" readOnly value={profileUrl} onFocus={(event) => event.target.select()} style={{ ...inputStyle, flex: '1 1 300px', color: '#334155', background: '#F8FAFC' }} />
                  <button type="button" onClick={copyProfileLink} style={{ border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFFFFF', padding: '9px 13px', color: '#0F172A', fontWeight: 700, cursor: 'pointer' }}>{copied ? 'Copied' : 'Copy Link'}</button>
                  <button type="button" onClick={shareProfile} style={{ border: 0, borderRadius: '9px', background: '#0F172A', padding: '9px 13px', color: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>Share</button>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button type="button" onClick={() => { setError(''); setMessage(''); setEditing(true); }} style={{ padding: '10px 16px', borderRadius: '9px', border: 0, background: '#EA580C', color: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>Edit Shop Profile</button>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
