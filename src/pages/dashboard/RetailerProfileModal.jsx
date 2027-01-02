import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import WebPassDocCard from './WebPassDocCard';
import OfficeStockModal from './OfficeStockModal';
import EmployeeManagementView from '../crm/EmployeeManagementView';
import ShopProfileModal from './ShopProfileModal';
import { API_URL, apiFetch } from '../../utils/apiClient';
import { resolveEmployeePhotoUrl } from '../../utils/employeePhoto';

export default function RetailerProfileModal({ userId, onClose }) {
  const navigate = useNavigate();
  const [step, setStep] = useState('password'); // 'password' | 'reset' | 'profile'
  const [hasProfilePassword, setHasProfilePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [maskedMobile, setMaskedMobile] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetMsg, setResetMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    shopDisplayName: '',
    businessCategory: '',
    shopAddress: '',
    city: '',
    state: '',
    pincode: '',
    shopPhone: '',
  });
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [removeLogo, setRemoveLogo] = useState(false);
  const [retailerImageFile, setRetailerImageFile] = useState(null);
  const [retailerImagePreview, setRetailerImagePreview] = useState('');
  const [removeRetailerImage, setRemoveRetailerImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveErr, setSaveErr] = useState('');
  const [showIdCard, setShowIdCard] = useState(false);
  const [idCardFormat, setIdCardFormat] = useState('classic');
  const [showOfficeStock, setShowOfficeStock] = useState(false);
  const [showShopPreview, setShowShopPreview] = useState(false);
  const [showMyStaff, setShowMyStaff] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [employeesError, setEmployeesError] = useState('');
  const [selectedEmployeeUid, setSelectedEmployeeUid] = useState('');
  const [showCertificate, setShowCertificate] = useState(false);
  const [certificateFormat, setCertificateFormat] = useState('classic');
  const [sharingForm, setSharingForm] = useState({
    businessDescription: '',
    whatsapp: '',
    facebook: '',
    instagram: '',
  });
  const [sharingSaving, setSharingSaving] = useState(false);
  const [sharingMsg, setSharingMsg] = useState('');
  const [sharingErr, setSharingErr] = useState('');
  const [sharingCopied, setSharingCopied] = useState(false);
  const [openSections, setOpenSections] = useState({
    retailer: true,
    business: true,
    kyc: true,
    bank: true,
    options: true,
  });

  useEffect(() => {
    if (!userId) return;
    fetch(`${API_URL}/api/users/profile/password-status/${encodeURIComponent(userId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d && typeof d.hasProfilePassword === 'boolean') {
          setHasProfilePassword(d.hasProfilePassword);
        }
      })
      .catch(() => { });
  }, [userId]);

  useEffect(() => {
    if (profile?.shopProfile) {
      setSharingForm({
        businessDescription: profile.shopProfile.businessDescription || '',
        whatsapp: profile.shopProfile.socialLinks?.whatsapp || '',
        facebook: profile.shopProfile.socialLinks?.facebook || '',
        instagram: profile.shopProfile.socialLinks?.instagram || '',
      });
    }
  }, [profile]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if ((!showIdCard && !showCertificate) || !userId) return undefined;
    let active = true;
    setEmployeesLoading(true);
    setEmployeesError('');
    apiFetch(`/api/crm/employees?retailerId=${encodeURIComponent(userId)}&status=ALL&limit=500`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.success || !Array.isArray(data.employees)) {
          throw new Error(data.message || 'Could not load employee list.');
        }
        if (active) setEmployees(data.employees);
      })
      .catch((loadError) => {
        if (active) {
          setEmployees([]);
          setEmployeesError(loadError.message || 'Could not load employee list.');
        }
      })
      .finally(() => {
        if (active) setEmployeesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showIdCard, showCertificate, userId]);

  const sendResetOtp = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError('');
    setResetMsg('');
    try {
      const res = await fetch(`${API_URL}/api/users/profile/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (data.success) {
        setMaskedMobile(data.maskedMobile || '****');
        setCooldown(60);
        if (data.developmentOtp) {
          setResetMsg(`Development OTP: ${data.developmentOtp} (SMS was not sent).`);
        }
      } else {
        setError(data.message || 'Failed to send OTP.');
      }
    } catch {
      setError('Network error while sending OTP.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!password) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/users/profile/verify-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, password }),
      });
      const data = await res.json();
      if (data.success && data.profile) {
        setProfile(data.profile);
        setStep('profile');
      } else {
        setError(data.message || 'Incorrect profile password.');
      }
    } catch {
      setError('Network error while verifying password.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetOtp.trim()) {
      setError('Please enter the OTP.');
      return;
    }
    if (!newPassword || newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setLoading(true);
    setError('');
    setResetMsg('');
    try {
      const res = await fetch(`${API_URL}/api/users/profile/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, otp: resetOtp.trim(), newPassword }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setHasProfilePassword(true);
        setResetMsg('Profile password saved successfully. Please sign in with your new password.');
        setResetOtp('');
        setNewPassword('');
        setConfirmPassword('');
        setPassword('');
        setStep('password');
      } else {
        setError(data.message || 'Failed to save password.');
      }
    } catch {
      setError('Network error while saving password.');
    } finally {
      setLoading(false);
    }
  };

  const toggleSection = (key) => setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const formatPermissions = (perms) => {
    if (!perms) return 'Standard Access';
    if (Array.isArray(perms)) return perms.length ? `${perms.length} Services Enabled` : 'Standard Access';
    const keys = Object.entries(perms).filter(([, v]) => Boolean(v)).map(([k]) => k);
    if (keys.length === 0) return 'Standard Access';
    if (keys.every((k) => /^\d+$/.test(k))) return `${keys.length} Services Enabled`;
    return keys.join(', ');
  };

  const initials = (profile?.retailerDetails?.fullName || profile?.retailerDetails?.agencyName || userId || 'MB')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  if (step === 'profile' && profile) {
    const rd = profile.retailerDetails || {};
    const bg = profile.businessGst || {};
    const kyc = profile.kycVerification || {};
    const bk = profile.bankDetails || {};
    const po = profile.profileOptions || {};
    const sp = profile.shopProfile || {};
    const shopLogoUrl = resolveEmployeePhotoUrl(sp.shopLogo);
    const retailerProfileImageUrl = resolveEmployeePhotoUrl(rd.profileImage || rd.profilePhoto || rd.photo);
    const publicProfileSlug = sp.publicProfileSlug
      || `${(sp.shopDisplayName || rd.agencyName || 'shop').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)}-${String(userId || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const publicProfileUrl = `${window.location.origin}/shop/${publicProfileSlug}`;
    const regDate = rd.registrationDate ? new Date(rd.registrationDate).toLocaleDateString('en-GB') : 'Not Available';
    const selectedEmployee = employees.find((employee) => employee.employeeUid === selectedEmployeeUid) || null;
    const cardName = selectedEmployee?.fullName || rd.fullName || 'Not Available';
    const cardId = selectedEmployee?.employeeUid || rd.retailerId || userId;
    const cardDesignation = selectedEmployee
      ? (selectedEmployee.designation || selectedEmployee.department || 'STAFF').toUpperCase()
      : (sp.businessCategory || rd.agentCategory || 'RETAILER').toUpperCase();
    const cardDob = selectedEmployee?.dob || rd.dob || 'Not Available';
    const cardJoiningDate = selectedEmployee?.joiningDate
      ? new Date(selectedEmployee.joiningDate).toLocaleDateString('en-GB')
      : regDate;
    const cardMobile = selectedEmployee?.mobileNumber || rd.registeredMobile || 'Not Available';
    const cardPhoto = selectedEmployee
      ? (selectedEmployee.photo || selectedEmployee.profilePhoto)
      : (sp.shopLogo || rd.profileImage || rd.profilePhoto || rd.photo);
    const cardPhotoUrl = resolveEmployeePhotoUrl(cardPhoto);
    const cardInitials = cardName.split(' ').filter(Boolean).slice(0, 2).map((word) => word[0].toUpperCase()).join('');
    const certificateAddress = selectedEmployee
      ? [
        selectedEmployee.address,
        [selectedEmployee.city, selectedEmployee.state].filter(Boolean).join(', '),
        selectedEmployee.pinCode,
      ].filter(Boolean).join(', ') || 'Not Available'
      : sp.shopAddress || bg.shopAddress || rd.registeredAddress || 'Not Available';
    const certificateCity = selectedEmployee ? (selectedEmployee.city || sp.city || 'Not Available') : (sp.city || 'Not Available');
    const certificateDate = selectedEmployee ? cardJoiningDate : regDate;
    const certificateOrganization = sp.shopDisplayName || rd.agencyName || bg.companyName || 'MBTA Business Pvt Ltd';
    const walletStr = `₹${Number(po.walletBalance || 0).toFixed(2)}`;
    const servicesStr = formatPermissions(po.permissions);

    const startEditing = () => {
      setEditForm({
        shopDisplayName: sp.shopDisplayName || rd.agencyName || '',
        businessCategory: sp.businessCategory || '',
        shopAddress: sp.shopAddress || bg.shopAddress || rd.registeredAddress || '',
        city: sp.city || '',
        state: sp.state || '',
        pincode: sp.pincode || '',
        shopPhone: sp.shopPhone || '',
      });
      setLogoFile(null);
      setLogoPreview(shopLogoUrl);
      setRemoveLogo(false);
      setRetailerImageFile(null);
      setRetailerImagePreview(retailerProfileImageUrl);
      setRemoveRetailerImage(false);
      setSaveMsg('');
      setSaveErr('');
      setIsEditing(true);
    };

    const handleSaveProfile = async (e) => {
      e.preventDefault();
      setSaveErr('');
      setSaveMsg('');
      if (editForm.pincode && !/^\d{6}$/.test(editForm.pincode.trim())) {
        setSaveErr('Pincode must be a valid 6-digit number.');
        return;
      }
      setSaving(true);
      try {
        const token = sessionStorage.getItem('sessionToken') || localStorage.getItem('sessionToken') || localStorage.getItem('token') || localStorage.getItem('authToken') || '';
        const fd = new FormData();
        fd.append('shopDisplayName', editForm.shopDisplayName.trim());
        fd.append('businessCategory', editForm.businessCategory.trim());
        fd.append('shopAddress', editForm.shopAddress.trim());
        fd.append('city', editForm.city.trim());
        fd.append('state', editForm.state.trim());
        fd.append('pincode', editForm.pincode.trim());
        fd.append('shopPhone', (editForm.shopPhone || '').trim());
        if (logoFile) fd.append('shopLogo', logoFile);
        else if (removeLogo) fd.append('removeShopLogo', 'true');
        if (retailerImageFile) fd.append('retailerProfileImage', retailerImageFile);
        else if (removeRetailerImage) fd.append('removeRetailerProfileImage', 'true');

        const res = await fetch(`${API_URL}/api/users/profile`, {
          method: 'PUT',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: fd,
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setSaveErr(data.message || 'Failed to update profile.');
          return;
        }
        setProfile((prev) => ({
          ...prev,
          retailerDetails: {
            ...(prev?.retailerDetails || {}),
            profileImage: data.retailerProfileImage || '',
          },
          shopProfile: data.shopProfile,
        }));
        setIsEditing(false);
        setSaveMsg('Profile updated successfully.');
      } catch {
        setSaveErr('Network error while saving profile.');
      } finally {
        setSaving(false);
      }
    };

    const quickActions = [
      { label: 'Add Product', icon: '📦', bg: '#FFF7ED', border: '#FED7AA', color: '#C2410C', route: '/marketplace' },
      { label: 'Office Stock', icon: '📦', bg: '#FFF7ED', border: '#FED7AA', color: '#C2410C', action: () => setShowOfficeStock(true) },
      { label: 'WebPassDoc', icon: '📄', bg: '#F5F3FF', border: '#DDD6FE', color: '#6D28D9' },
      { label: 'Upload Document', icon: '📤', bg: '#F0FDF4', border: '#BBF7D0', color: '#15803D' },
      { label: 'Download ID Card', icon: '🪪', bg: '#FEFCE8', border: '#FEF08A', color: '#A16207', action: () => { setSelectedEmployeeUid(''); setShowIdCard(true); } },
      { label: 'View Certificate', icon: '📜', bg: '#FDF2F8', border: '#FBCFE8', color: '#BE185D', action: () => { setSelectedEmployeeUid(''); setShowCertificate(true); } },
      { label: 'My Staff', icon: '👥', bg: '#F1F5F9', border: '#CBD5E1', color: '#334155', action: () => setShowMyStaff(true) },
    ];

    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 2000, background: '#F8FAFC', overflowY: 'auto', color: '#0F172A', textAlign: 'left' }}>
        <div style={{ width: '96%', maxWidth: '100%', margin: '0 auto', padding: '18px 20px 40px', boxSizing: 'border-box', display: 'grid', gap: '20px' }}>
          {/* Top Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '8px 15px', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#FFFFFF', color: '#0F172A', fontSize: '13px', fontWeight: 700, cursor: 'pointer', boxShadow: '0 1px 3px rgba(15,23,42,0.06)' }}
            >
              ← Back to Dashboard
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={isEditing ? () => setIsEditing(false) : startEditing}
                style={{ padding: '8px 16px', borderRadius: '10px', border: 'none', background: isEditing ? '#E2E8F0' : 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)', color: isEditing ? '#0F172A' : '#FFFFFF', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
              >
                {isEditing ? 'Cancel Edit' : '✏️ Edit Profile'}
              </button>
              <span style={{ background: '#FFF7ED', color: '#EA580C', border: '1px solid #FED7AA', padding: '4px 12px', borderRadius: '999px', fontSize: '11.5px', fontWeight: 700 }}>
                OTP Verified
              </span>
            </div>
          </div>

          {saveMsg && (
            <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#F0FDF4', border: '1px solid #BBF7D0', color: '#15803D', fontSize: '13px', fontWeight: 700 }}>
              ✓ {saveMsg}
            </div>
          )}

          {isEditing && (
            <form onSubmit={handleSaveProfile} style={{ background: '#FFFFFF', borderRadius: '18px', border: '1.5px solid #FED7AA', padding: '22px 24px', boxShadow: '0 4px 20px rgba(234,88,12,0.08)', display: 'grid', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0F172A' }}>✏️ Edit Shop &amp; Business Profile</h3>
                <span style={{ fontSize: '12px', color: '#64748B' }}>Identity, KYC, Bank &amp; Wallet fields remain read-only</span>
              </div>
              {saveErr && (
                <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#FEF2F2', color: '#991B1B', fontSize: '13px', fontWeight: 600 }}>{saveErr}</div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <div style={{ width: '64px', height: '64px', borderRadius: '50%', overflow: 'hidden', background: '#FFF7ED', border: '1.5px solid #FED7AA', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#EA580C', fontSize: '20px' }}>
                  {retailerImagePreview && !removeRetailerImage
                    ? <img src={resolveEmployeePhotoUrl(retailerImagePreview)} alt="Retailer Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : initials}
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <label style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}>
                    📷 Upload Retailer Profile Photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setRetailerImageFile(file);
                        setRetailerImagePreview(URL.createObjectURL(file));
                        setRemoveRetailerImage(false);
                      }}
                    />
                  </label>
                  {retailerImagePreview && !removeRetailerImage && (
                    <button
                      type="button"
                      onClick={() => { setRetailerImageFile(null); setRetailerImagePreview(''); setRemoveRetailerImage(true); }}
                      style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #FECACA', background: '#FEF2F2', color: '#B91C1C', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Remove Profile Photo
                    </button>
                  )}
                </div>
                <div style={{ width: '64px', height: '64px', borderRadius: '12px', overflow: 'hidden', background: '#FFF7ED', border: '1.5px solid #FED7AA', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#EA580C', fontSize: '20px' }}>
                  {logoPreview && !removeLogo ? <img src={resolveEmployeePhotoUrl(logoPreview)} alt="Shop Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials}
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <label style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}>
                    📷 Upload Shop Logo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setLogoFile(f);
                        setLogoPreview(URL.createObjectURL(f));
                        setRemoveLogo(false);
                      }}
                    />
                  </label>
                  {(logoPreview && !removeLogo) && (
                    <button
                      type="button"
                      onClick={() => { setLogoFile(null); setLogoPreview(''); setRemoveLogo(true); }}
                      style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #FECACA', background: '#FEF2F2', color: '#B91C1C', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Remove Logo
                    </button>
                  )}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Shop Display Name</label>
                  <input type="text" value={editForm.shopDisplayName} onChange={(e) => setEditForm({ ...editForm, shopDisplayName: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Business Category</label>
                  <input type="text" value={editForm.businessCategory} onChange={(e) => setEditForm({ ...editForm, businessCategory: e.target.value })} placeholder="e.g. CSC Center, Travels" style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Shop Address</label>
                  <input type="text" value={editForm.shopAddress} onChange={(e) => setEditForm({ ...editForm, shopAddress: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>City</label>
                  <input type="text" value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>State</label>
                  <input type="text" value={editForm.state} onChange={(e) => setEditForm({ ...editForm, state: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Pincode</label>
                  <input type="text" maxLength={6} value={editForm.pincode} onChange={(e) => setEditForm({ ...editForm, pincode: e.target.value.replace(/\D/g, '') })} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Shop Contact Phone</label>
                  <input type="text" maxLength={10} placeholder="10-digit shop phone" value={editForm.shopPhone || ''} onChange={(e) => setEditForm({ ...editForm, shopPhone: e.target.value.replace(/\D/g, '') })} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13.5px', boxSizing: 'border-box' }} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setIsEditing(false)} style={{ padding: '9px 18px', borderRadius: '9px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={saving} style={{ padding: '9px 22px', borderRadius: '9px', border: 'none', background: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)', color: '#FFFFFF', fontSize: '13px', fontWeight: 800, cursor: saving ? 'not-allowed' : 'pointer' }}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}

          {/* ROW 1: Business Profile Header */}
          <div style={{ background: '#FFFFFF', borderRadius: '18px', border: '1px solid #E2E8F0', padding: '24px 28px', boxShadow: '0 4px 20px rgba(15,23,42,0.05)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
              <div style={{ width: '76px', height: '76px', borderRadius: '50%', overflow: 'hidden', background: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '26px', fontWeight: 800, boxShadow: '0 8px 22px rgba(234,88,12,0.28)', flexShrink: 0 }}>
                {retailerProfileImageUrl ? <img src={retailerProfileImageUrl} alt="Retailer Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#0F172A' }}>{sp.shopDisplayName || rd.agencyName || rd.fullName || 'Retailer Profile'}</h2>
                  {rd.accountStatus === 'Approved' && (
                    <span style={{ background: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0', padding: '2px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 700 }}>✓ Verified</span>
                  )}
                  <span style={{ background: '#FFF7ED', color: '#C2410C', border: '1px solid #FED7AA', padding: '2px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 700 }}>{rd.agentCategory || 'Retailer'}</span>
                </div>
                <div style={{ fontSize: '12.5px', color: '#475569', marginTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                  <span>Agent Code: <strong style={{ color: '#0F172A' }}>{rd.retailerId || userId}</strong></span>
                  <span>📍 {rd.registeredAddress || 'Not Available'}</span>
                  <span>✉️ {rd.email || 'Not Available'}</span>
                  <span>📱 {rd.registeredMobile || 'Not Available'}</span>
                </div>
              </div>
            </div>

            <div style={{ borderLeft: '1px solid #E2E8F0', paddingLeft: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '12px' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Account Status</div>
                <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#15803D', marginTop: '2px' }}>{rd.accountStatus || 'Not Available'}</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>KYC Status</div>
                <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#1D4ED8', marginTop: '2px' }}>{kyc.paySprintOnboarded || 'Not Available'}</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Wallet Balance</div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#EA580C', marginTop: '2px' }}>{walletStr}</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Member Since</div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A', marginTop: '2px' }}>{regDate}</div>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div>
            <h3 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 800, color: '#0F172A' }}>Quick Actions</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
              {quickActions.map((qa) => (
                <button
                  key={qa.label}
                  type="button"
                  disabled={!qa.route && !qa.action}
                  onClick={() => {
                    if (qa.action) {
                      qa.action();
                    } else if (qa.route) {
                      onClose();
                      navigate(qa.route);
                    }
                  }}
                  title={qa.route || qa.action ? `Open ${qa.label}` : 'View-only profile'}
                  style={{ background: qa.bg, border: `1.5px solid ${qa.border}`, borderRadius: '14px', padding: '16px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '9px', cursor: (qa.route || qa.action) ? 'pointer' : 'default', textAlign: 'center', boxShadow: '0 2px 8px rgba(15,23,42,0.03)' }}
                >
                  <span style={{ fontSize: '26px' }}>{qa.icon}</span>
                  <span style={{ fontSize: '12.5px', fontWeight: 800, color: qa.color }}>{qa.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ROW 4: 3 Equal-Width Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
            <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', padding: '18px 20px', boxShadow: '0 2px 10px rgba(15,23,42,0.04)' }}>
              <h3 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: 800, color: '#0F172A' }}>🏢 Business Information</h3>
              <InfoGrid items={[
                ['Agency Name', bg.companyName || rd.agencyName],
                ['Business Type', sp.businessCategory || rd.agentCategory],
                ['GST Number', 'Not Available'],
                ['PAN Number (Masked)', bg.panNumber],
                ['Shop Address', sp.shopAddress || bg.shopAddress || rd.registeredAddress],
                ['City + State', [sp.city, sp.state].filter(Boolean).join(', ') || 'Not Available'],
                ['Pincode', sp.pincode || 'Not Available'],
              ]} />
            </div>

            <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', padding: '18px 20px', boxShadow: '0 2px 10px rgba(15,23,42,0.04)' }}>
              <h3 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: 800, color: '#0F172A' }}>🛡️ KYC &amp; Verification</h3>
              <InfoGrid items={[
                ['Account Status', kyc.accountStatus],
                ['PaySprint Onboarding', kyc.paySprintOnboarded],
                ['Aadhaar Card', 'Not Available'],
                ['PAN Card', bg.panNumber ? 'Submitted (Masked)' : 'Not Available'],
                ['Residence Proof', 'Not Available'],
                ['Office Address Proof', 'Not Available'],
                ['Video KYC', 'Not Available'],
              ]} />
            </div>

            <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', padding: '18px 20px', boxShadow: '0 2px 10px rgba(15,23,42,0.04)' }}>
              <h3 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: 800, color: '#0F172A' }}>🏦 Bank Details</h3>
              <InfoGrid items={[
                ['Account Holder Name', bk.accountHolderName],
                ['Bank Name', bk.bankName],
                ['Account Number (Masked)', bk.accountNumber],
                ['IFSC Code', bk.ifsc],
                ['Account Type', 'Not Available'],
                ['Branch', 'Not Available'],
                ['Validation Status', 'Not Available'],
              ]} />
            </div>
          </div>

          {/* ROW 5: 2 Bottom Cards (My Shop & WebPassDoc) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' }}>
            <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', padding: '20px 22px', boxShadow: '0 2px 10px rgba(15,23,42,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: '#0F172A' }}>🏪 My Shop</h3>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => { onClose(); navigate('/marketplace'); }}
                    style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #FED7AA', background: '#FFF7ED', color: '#C2410C', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Manage Shop
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowShopPreview(true)}
                    style={{ padding: '6px 12px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)', color: '#FFFFFF', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    View Shop
                  </button>
                </div>
              </div>
              <InfoGrid items={[
                ['Shop Name', sp.shopDisplayName || rd.agencyName || bg.companyName],
                ['Business Category', sp.businessCategory || rd.agentCategory],
                ['Publication Status', rd.accountStatus],
                ['Active Services', servicesStr],
                ['Wallet Balance', walletStr],
                ['Shop Address', sp.shopAddress || bg.shopAddress || rd.registeredAddress],
              ]} />
            </div>

            <WebPassDocCard />
          </div>

          {/* ROW 6: Profile Sharing / Digital Business Card */}
          <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', padding: '20px 22px', boxShadow: '0 2px 10px rgba(15,23,42,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0F172A' }}>🌐 Profile Sharing</h3>
                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                  Share your public digital business card with customers on WhatsApp, Facebook &amp; Instagram
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(publicProfileUrl);
                      setSharingCopied(true);
                      setTimeout(() => setSharingCopied(false), 2000);
                    } catch {
                      setSharingErr('Unable to copy the profile link. Open the shop preview to select the URL.');
                    }
                  }}
                  style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#0F172A', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                >
                  {sharingCopied ? '✅ Copied' : '🔗 Copy Profile Link'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (navigator.share) {
                      try {
                        await navigator.share({
                          title: sp.shopDisplayName || rd.agencyName || 'MB Mitra Business Profile',
                          text: `Check out my business profile on MB Mitra`,
                          url: publicProfileUrl,
                        });
                        return;
                      } catch {
                        // A cancelled share falls through to copying the URL.
                      }
                    }
                    try {
                      await navigator.clipboard.writeText(publicProfileUrl);
                      setSharingCopied(true);
                      setTimeout(() => setSharingCopied(false), 2000);
                    } catch {
                      setSharingErr('Unable to share or copy the profile link. Open the shop preview to select the URL.');
                    }
                  }}
                  style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #BAE6FD', background: '#F0F9FF', color: '#0369A1', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                >
                  📤 Share Profile
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`Check out my MB Mitra business profile: ${publicProfileUrl}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ padding: '7px 12px', borderRadius: '8px', background: '#16A34A', color: '#FFFFFF', textDecoration: 'none', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}
                >
                  💬 Share on WhatsApp
                </a>
                <a
                  href={publicProfileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ padding: '7px 12px', borderRadius: '8px', background: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)', color: '#FFFFFF', textDecoration: 'none', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}
                >
                  👁️ Preview Public Profile
                </a>
              </div>
            </div>

            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '10px 14px', fontSize: '12.5px', color: '#334155', marginBottom: '16px', wordBreak: 'break-all' }}>
              <strong>Public Profile URL:</strong> {publicProfileUrl}
            </div>

            {sharingErr && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#FEF2F2', color: '#991B1B', fontSize: '13px', marginBottom: '12px', fontWeight: 600 }}>
                {sharingErr}
              </div>
            )}
            {sharingMsg && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#ECFDF5', color: '#065F46', fontSize: '13px', marginBottom: '12px', fontWeight: 600 }}>
                {sharingMsg}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSharingErr('');
                setSharingMsg('');
                setSharingSaving(true);
                try {
                  const token = sessionStorage.getItem('sessionToken') || localStorage.getItem('sessionToken') || localStorage.getItem('token') || localStorage.getItem('authToken') || '';
                  const res = await fetch(`${API_URL}/api/users/profile/sharing`, {
                    method: 'PUT',
                    headers: {
                      'Content-Type': 'application/json',
                      ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    },
                    body: JSON.stringify({
                      businessDescription: sharingForm.businessDescription,
                      whatsapp: sharingForm.whatsapp,
                      facebook: sharingForm.facebook,
                      instagram: sharingForm.instagram,
                    }),
                  });
                  const data = await res.json();
                  if (!res.ok || !data.success) {
                    setSharingErr(data.message || 'Failed to save profile sharing settings.');
                    return;
                  }
                  setProfile((prev) => ({
                    ...prev,
                    shopProfile: {
                      ...(prev?.shopProfile || {}),
                      businessDescription: data.sharing.businessDescription,
                      socialLinks: data.sharing.socialLinks,
                      publicProfileSlug: data.sharing.publicProfileSlug,
                      publicProfileFields: data.sharing.publicProfileFields || prev?.shopProfile?.publicProfileFields || [],
                    },
                  }));
                  setSharingMsg('Profile sharing settings saved successfully.');
                } catch {
                  setSharingErr('Network error while saving profile sharing settings.');
                } finally {
                  setSharingSaving(false);
                }
              }}
              style={{ display: 'grid', gap: '14px' }}
            >
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '5px' }}>
                  Business Description
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={sharingForm.businessDescription}
                  onChange={(e) => setSharingForm((prev) => ({ ...prev, businessDescription: e.target.value }))}
                  placeholder="Describe your shop, services, and timings for customers..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', fontFamily: 'inherit', boxSizing: 'border-box', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '5px' }}>
                    WhatsApp Number or Link
                  </label>
                  <input
                    type="text"
                    value={sharingForm.whatsapp}
                    onChange={(e) => setSharingForm((prev) => ({ ...prev, whatsapp: e.target.value }))}
                    placeholder="e.g. 9876543210 or https://wa.me/919876543210"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '5px' }}>
                    Facebook Profile URL
                  </label>
                  <input
                    type="url"
                    value={sharingForm.facebook}
                    onChange={(e) => setSharingForm((prev) => ({ ...prev, facebook: e.target.value }))}
                    placeholder="https://facebook.com/yourpage"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '5px' }}>
                    Instagram Profile URL
                  </label>
                  <input
                    type="url"
                    value={sharingForm.instagram}
                    onChange={(e) => setSharingForm((prev) => ({ ...prev, instagram: e.target.value }))}
                    placeholder="https://instagram.com/yourhandle"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  disabled={sharingSaving}
                  style={{ padding: '10px 20px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)', color: '#FFFFFF', fontSize: '13px', fontWeight: 700, cursor: sharingSaving ? 'not-allowed' : 'pointer', opacity: sharingSaving ? 0.7 : 1 }}
                >
                  {sharingSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {showMyStaff && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(15,23,42,0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', overflowY: 'auto' }}>
            <div style={{ background: '#F8FAFC', borderRadius: '18px', maxWidth: '1150px', width: '100%', maxHeight: '92vh', overflowY: 'auto', padding: '18px', boxShadow: '0 24px 60px rgba(0,0,0,0.35)' }}>
              <EmployeeManagementView onBack={() => setShowMyStaff(false)} />
            </div>
          </div>
        )}
        {showOfficeStock && (
          <OfficeStockModal userId={userId} onClose={() => setShowOfficeStock(false)} />
        )}
        {showShopPreview && (
          <ShopProfileModal
            profile={profile}
            retailerId={userId}
            onClose={() => setShowShopPreview(false)}
            onSaved={(shopProfile) => {
              setProfile((prev) => ({ ...prev, shopProfile: { ...(prev?.shopProfile || {}), ...shopProfile } }));
            }}
          />
        )}
        {showIdCard && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(15,23,42,0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', overflowY: 'auto' }}>
            <style>{`
            @media print {
              body * { visibility: hidden !important; }
              #retailer-id-card-print-area, #retailer-id-card-print-area * { visibility: visible !important; }
              #retailer-id-card-print-area {
                position: fixed !important;
                inset: 0 !important;
                background: #FFFFFF !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 28px !important;
                padding: 20px !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
            }
          `}</style>
          <div style={{ background: '#FFFFFF', borderRadius: '18px', maxWidth: '820px', width: '100%', padding: '22px', boxShadow: '0 24px 60px rgba(0,0,0,0.35)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0F172A' }}>🪪 {selectedEmployee ? 'Employee' : 'Retailer'} ID Card</h3>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#475569', fontSize: '12px', fontWeight: 700 }}>
                Card holder
                <select
                  aria-label="Select ID card holder"
                  value={selectedEmployeeUid}
                  onChange={(event) => setSelectedEmployeeUid(event.target.value)}
                  style={{ maxWidth: '240px', padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '8px', background: '#FFFFFF', color: '#0F172A', fontSize: '12px' }}
                >
                  <option value="">Retailer — {rd.fullName || userId}</option>
                  {employees.map((employee) => (
                    <option key={employee.employeeUid} value={employee.employeeUid}>
                      {employee.fullName} — {employee.employeeUid}{employee.status === 'Inactive' ? ' (Inactive)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <div style={{ display: 'flex', gap: '6px', background: '#F1F5F9', padding: '4px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                {[
                  { id: 'classic', label: 'Classic Maroon' },
                  { id: 'royal', label: 'Royal Navy' },
                  { id: 'emerald', label: 'Emerald Corporate' },
                ].map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setIdCardFormat(fmt.id)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '7px',
                      border: 'none',
                      background: idCardFormat === fmt.id ? '#FFFFFF' : 'transparent',
                      color: idCardFormat === fmt.id ? '#EA580C' : '#475569',
                      boxShadow: idCardFormat === fmt.id ? '0 1px 4px rgba(15,23,42,0.12)' : 'none',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button type="button" onClick={() => window.print()} style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)', color: '#FFFFFF', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                  🖨️ Print / Save PDF
                </button>
                <button type="button" onClick={() => setShowIdCard(false)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#0F172A', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                  Close
                </button>
              </div>
            </div>
            {(employeesLoading || employeesError || employees.length === 0) && (
              <div role={employeesError ? 'alert' : 'status'} style={{ margin: '-6px 0 12px', color: employeesError ? '#B91C1C' : '#64748B', fontSize: '12px' }}>
                {employeesLoading
                  ? 'Loading employees…'
                  : employeesError
                    ? employeesError
                    : 'No employees found. Add employees from My Staff to create their ID cards.'}
              </div>
            )}

            {idCardFormat === 'classic' && (
              <div id="retailer-id-card-print-area" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', justifyItems: 'center' }}>
                {/* FRONT SIDE */}
                <div style={{ width: '280px', height: '460px', borderRadius: '14px', overflow: 'hidden', boxShadow: '0 8px 24px rgba(127,29,29,0.18)', position: 'relative', fontFamily: 'sans-serif' }}>
                  <img src="/id-card-front.jpg" alt="ID Card Front" style={{ width: '100%', height: '100%', objectFit: 'fill', display: 'block' }} />

                  {/* Retailer Photo / Initials inside circular frame */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '29.2%',
                      left: '12.2%',
                      width: '37.2%',
                      aspectRatio: '1 / 1',
                      borderRadius: '50%',
                      overflow: 'hidden',
                      background: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {cardPhotoUrl ? (
                      <img
                        src={cardPhotoUrl}
                        alt="ID card holder"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <span style={{ fontSize: '34px', fontWeight: 800, color: '#991B1B' }}>{cardInitials}</span>
                    )}
                  </div>

                  <div style={{ position: 'absolute', top: '52.5%', left: '8%', width: '84%', textAlign: 'center', fontSize: '11px', fontWeight: 800, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {cardName}
                  </div>

                  {/* Agent Id */}
                  <div style={{ position: 'absolute', top: '57.2%', left: '61%', width: '33%', fontSize: '10px', fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {cardId}
                  </div>

                  {/* Disignetion */}
                  <div style={{ position: 'absolute', top: '61.5%', left: '61%', width: '33%', fontSize: '10px', fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {cardDesignation}
                  </div>

                  {/* Date Of Birth */}
                  <div style={{ position: 'absolute', top: '65.8%', left: '61%', width: '33%', fontSize: '10px', fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {cardDob}
                  </div>

                  {/* Date Of Joining */}
                  <div style={{ position: 'absolute', top: '70.2%', left: '61%', width: '33%', fontSize: '10px', fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {cardJoiningDate}
                  </div>

                  {/* Mobile No */}
                  <div style={{ position: 'absolute', top: '74.5%', left: '61%', width: '33%', fontSize: '10px', fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {cardMobile}
                  </div>
                </div>

                {/* BACK SIDE */}
                <div style={{ width: '280px', height: '460px', borderRadius: '14px', overflow: 'hidden', boxShadow: '0 8px 24px rgba(127,29,29,0.18)', position: 'relative' }}>
                  <img src="/id-card-back.jpg" alt="ID Card Back" style={{ width: '100%', height: '100%', objectFit: 'fill', display: 'block' }} />
                </div>
              </div>
            )}

            {idCardFormat === 'royal' && (
              <div id="retailer-id-card-print-area" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', justifyItems: 'center' }}>
                {/* ROYAL NAVY FRONT */}
                <div style={{ width: '280px', height: '460px', borderRadius: '14px', border: '2px solid #1E3A8A', overflow: 'hidden', background: '#FFFFFF', boxShadow: '0 10px 26px rgba(30,58,138,0.2)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', fontFamily: "Georgia, 'Times New Roman', serif" }}>
                  <div style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 65%, #D97706 100%)', padding: '14px 16px', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ fontSize: '16px', fontWeight: 800, letterSpacing: '0.8px' }}>MB MITRA</div>
                      <div style={{ fontSize: '8.5px', color: '#FDE68A', letterSpacing: '1.5px', fontFamily: 'sans-serif' }}>AUTHORIZED AGENT</div>
                    </div>
                    <img src="/logo.png" alt="MB Mitra" style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'contain', background: '#FFFFFF', padding: '2px', border: '1.5px solid #FDE68A' }} />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 16px 6px' }}>
                    <div style={{ width: '76px', height: '84px', borderRadius: '14px', border: '2.5px solid #D97706', overflow: 'hidden', background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 10px rgba(30,58,138,0.14)' }}>
                      {cardPhotoUrl ? (
                        <img src={cardPhotoUrl} alt="ID card holder" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <span style={{ fontSize: '26px', fontWeight: 800, color: '#1E3A8A', fontFamily: 'sans-serif' }}>{cardInitials}</span>
                      )}
                    </div>
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', lineHeight: 1.2 }}>{cardName}</div>
                      <div style={{ fontSize: '10px', fontWeight: 700, color: '#D97706', fontFamily: 'sans-serif', marginTop: '3px' }}>{cardId}</div>
                      <div style={{ display: 'inline-block', marginTop: '5px', padding: '2px 8px', borderRadius: '999px', background: '#EFF6FF', color: '#1E3A8A', fontSize: '8.5px', fontWeight: 800, fontFamily: 'sans-serif' }}>
                        {cardDesignation}
                      </div>
                    </div>
                  </div>

                  <div style={{ padding: '8px 16px', display: 'grid', gap: '11px', fontSize: '11.5px', textAlign: 'left', color: '#1E293B', fontFamily: 'sans-serif', flex: 1, alignContent: 'center' }}>
                    {[
                      ['Agent Id', cardId],
                      ['Disignetion', cardDesignation],
                      ['Date Of Birth', cardDob],
                      ['Date Of Joining', cardJoiningDate],
                      ['Mobile No', cardMobile],
                    ].map(([k, v]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #CBD5E1', paddingBottom: '3px' }}>
                        <span style={{ color: '#64748B', fontWeight: 600 }}>{k}</span>
                        <strong style={{ color: '#0F172A' }}>{v}</strong>
                      </div>
                    ))}
                  </div>

                  <div style={{ background: '#0F172A', borderTop: '3px solid #D97706', padding: '8px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#FFFFFF', fontFamily: 'sans-serif' }}>
                    <img src={`https://api.qrserver.com/v1/create-qr-code/?size=64x64&data=${encodeURIComponent(cardId)}`} alt="QR" style={{ width: '46px', height: '46px', background: '#FFFFFF', padding: '2px', borderRadius: '4px' }} />
                    <div style={{ textAlign: 'right' }}>
                      <img src="/jafarkhan-signature.png" alt="Signature" style={{ height: '28px', width: 'auto', display: 'block', marginLeft: 'auto', filter: 'brightness(0) invert(1)' }} />
                      <div style={{ fontSize: '8.5px', fontWeight: 700, color: '#FDE68A' }}>Authorized Signature</div>
                      <div style={{ fontSize: '7.5px', color: '#CBD5E1' }}>MBTA Business Pvt Ltd</div>
                    </div>
                  </div>
                </div>

                {/* ROYAL NAVY BACK */}
                <div style={{ width: '280px', height: '460px', borderRadius: '14px', border: '2px solid #1E3A8A', overflow: 'hidden', background: '#FFFFFF', boxShadow: '0 10px 26px rgba(30,58,138,0.2)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', fontFamily: 'sans-serif' }}>
                  <div style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 100%)', padding: '12px 14px', color: '#FFFFFF', textAlign: 'center', borderBottom: '3px solid #D97706' }}>
                    <div style={{ fontSize: '13px', fontWeight: 800, letterSpacing: '0.5px' }}>MBTA BUSINESS PVT LTD</div>
                    <div style={{ fontSize: '9px', color: '#FDE68A', marginTop: '2px', letterSpacing: '1px' }}>TERMS &amp; CONDITIONS</div>
                  </div>

                  <div style={{ padding: '14px 16px', display: 'grid', gap: '9.5px', fontSize: '10.5px', lineHeight: 1.4, color: '#334155', textAlign: 'left', flex: 1, alignContent: 'center' }}>
                    {[
                      'Authorized MB Mitra representative.',
                      'Card is non-transferable.',
                      'Follow company travel & finance policies.',
                      'No personal commitments allowed.',
                      'Use only approved platforms for transactions.',
                      'The ID card is strictly for official use and should not be shared or used for unauthorized purposes.',
                      'Report lost card immediately.',
                      'Card must be returned on exit.',
                    ].map((t) => (
                      <div key={t} style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                        <span style={{ color: '#D97706', fontWeight: 900 }}>★</span>
                        <span>{t}</span>
                      </div>
                    ))}
                  </div>

                  <div style={{ background: '#0F172A', borderTop: '3px solid #D97706', padding: '10px 14px', fontSize: '9.8px', color: '#E2E8F0', textAlign: 'left', display: 'grid', gap: '3px' }}>
                    <div style={{ fontWeight: 800, color: '#FDE68A', marginBottom: '2px' }}>For Queries &amp; Complaints:</div>
                    <div><strong style={{ color: '#FFFFFF' }}>MB MITRA</strong> — Bus Stand Road, Athani, Belgaum, Karnataka - 591304</div>
                    <div>Email: care@mbmitra.com</div>
                    <div>Helpline: 7777 8855 26</div>
                  </div>
                </div>
              </div>
            )}

            {idCardFormat === 'emerald' && (
              <div id="retailer-id-card-print-area" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', justifyItems: 'center' }}>
                {/* EMERALD CORPORATE FRONT */}
                <div style={{ width: '280px', height: '460px', borderRadius: '16px', border: '2px solid #065F46', overflow: 'hidden', background: 'linear-gradient(180deg, #ECFDF5 0%, #FFFFFF 38%)', boxShadow: '0 10px 26px rgba(6,95,70,0.18)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', fontFamily: "'Segoe UI', Roboto, sans-serif", position: 'relative' }}>
                  <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: '8px', background: 'linear-gradient(180deg, #065F46 0%, #10B981 100%)' }} />
                  <div style={{ padding: '12px 16px 6px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #A7F3D0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <img src="/logo.png" alt="MB Mitra" style={{ width: '34px', height: '34px', borderRadius: '50%', objectFit: 'contain' }} />
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontSize: '14px', fontWeight: 900, color: '#065F46' }}>MB MITRA</div>
                        <div style={{ fontSize: '8px', fontWeight: 700, color: '#059669', letterSpacing: '1px' }}>EVERYTHING EASY</div>
                      </div>
                    </div>
                    <span style={{ background: '#065F46', color: '#FFFFFF', fontSize: '8px', fontWeight: 800, padding: '3px 8px', borderRadius: '999px' }}>ID CARD</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '6px 16px 2px 20px' }}>
                    <div style={{ width: '82px', height: '82px', borderRadius: '50%', border: '3px solid #10B981', overflow: 'hidden', background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(6,95,70,0.16)' }}>
                      {cardPhotoUrl ? (
                        <img src={cardPhotoUrl} alt="ID card holder" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <span style={{ fontSize: '28px', fontWeight: 800, color: '#065F46' }}>{cardInitials}</span>
                      )}
                    </div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginTop: '6px' }}>{cardName}</div>
                    <span style={{ marginTop: '2px', padding: '2px 10px', borderRadius: '999px', background: '#D1FAE5', color: '#065F46', fontSize: '9px', fontWeight: 800 }}>VERIFIED PARTNER</span>
                  </div>

                  <div style={{ margin: '6px 14px', padding: '11px 12px', borderRadius: '10px', background: '#F8FAFC', border: '1px solid #D1FAE5', display: 'grid', gap: '9px', fontSize: '11px', textAlign: 'left', color: '#1E293B', flex: 1, alignContent: 'center' }}>
                    {[
                      ['Agent Id', cardId],
                      ['Disignetion', cardDesignation],
                      ['Date Of Birth', cardDob],
                      ['Date Of Joining', cardJoiningDate],
                      ['Mobile No', cardMobile],
                    ].map(([k, v]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748B', fontWeight: 600 }}>{k}</span>
                        <strong style={{ color: '#0F172A' }}>{v}</strong>
                      </div>
                    ))}
                  </div>

                  <div style={{ padding: '6px 14px 10px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #D1FAE5', background: '#ECFDF5' }}>
                    <img src={`https://api.qrserver.com/v1/create-qr-code/?size=64x64&data=${encodeURIComponent(cardId)}`} alt="QR" style={{ width: '44px', height: '44px', background: '#FFFFFF', padding: '2px', borderRadius: '6px', border: '1px solid #A7F3D0' }} />
                    <div style={{ textAlign: 'right' }}>
                      <img src="/jafarkhan-signature.png" alt="Signature" style={{ height: '28px', width: 'auto', display: 'block', marginLeft: 'auto' }} />
                      <div style={{ fontSize: '8.5px', fontWeight: 800, color: '#065F46' }}>Authorized Signature</div>
                      <div style={{ fontSize: '7.5px', color: '#475569' }}>MBTA Business Pvt Ltd</div>
                    </div>
                  </div>
                </div>

                {/* EMERALD CORPORATE BACK */}
                <div style={{ width: '280px', height: '460px', borderRadius: '16px', border: '2px solid #065F46', overflow: 'hidden', background: '#FFFFFF', boxShadow: '0 10px 26px rgba(6,95,70,0.18)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', fontFamily: "'Segoe UI', Roboto, sans-serif", position: 'relative' }}>
                  <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: '8px', background: 'linear-gradient(180deg, #065F46 0%, #10B981 100%)' }} />
                  <div style={{ padding: '12px 14px 10px 20px', background: '#ECFDF5', borderBottom: '1px solid #A7F3D0', textAlign: 'left' }}>
                    <div style={{ fontSize: '13px', fontWeight: 900, color: '#065F46' }}>MBTA BUSINESS PVT LTD</div>
                    <div style={{ fontSize: '9px', fontWeight: 700, color: '#059669', marginTop: '2px' }}>TERMS &amp; CONDITIONS</div>
                  </div>

                  <div style={{ padding: '12px 14px 12px 20px', display: 'grid', gap: '9.5px', fontSize: '10.5px', lineHeight: 1.4, color: '#334155', textAlign: 'left', flex: 1, alignContent: 'center' }}>
                    {[
                      'Authorized MB Mitra representative.',
                      'Card is non-transferable.',
                      'Follow company travel & finance policies.',
                      'No personal commitments allowed.',
                      'Use only approved platforms for transactions.',
                      'The ID card is strictly for official use and should not be shared or used for unauthorized purposes.',
                      'Report lost card immediately.',
                      'Card must be returned on exit.',
                    ].map((t) => (
                      <div key={t} style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                        <span style={{ color: '#059669', fontWeight: 900 }}>✓</span>
                        <span>{t}</span>
                      </div>
                    ))}
                  </div>

                  <div style={{ background: '#065F46', padding: '10px 14px 10px 20px', fontSize: '9.8px', color: '#ECFDF5', textAlign: 'left', display: 'grid', gap: '3px' }}>
                    <div style={{ fontWeight: 800, color: '#A7F3D0', marginBottom: '2px' }}>For Queries &amp; Complaints:</div>
                    <div><strong style={{ color: '#FFFFFF' }}>MB MITRA</strong> — Bus Stand Road, Athani, Belgaum, Karnataka - 591304</div>
                    <div>Email: care@mbmitra.com</div>
                    <div>Helpline: 7777 8855 26</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {showCertificate && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(15,23,42,0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', overflowY: 'auto' }}>
          <style>{`
            @media print {
              body * { visibility: hidden !important; }
              #retailer-certificate-print-area, #retailer-certificate-print-area * { visibility: visible !important; }
              #retailer-certificate-print-area {
                position: fixed !important;
                inset: 0 !important;
                margin: auto !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
            }
          `}</style>
          <div style={{ background: '#FFFFFF', borderRadius: '18px', maxWidth: '880px', width: '100%', padding: '22px', boxShadow: '0 24px 60px rgba(0,0,0,0.35)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0F172A' }}>📜 {selectedEmployee ? 'Employee' : 'Retailer'} Certificate of Authorization</h3>
              <div style={{ display: 'flex', gap: '6px', background: '#F1F5F9', padding: '4px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                {[
                  { id: 'classic', label: 'Classic Gold' },
                  { id: 'royal', label: 'Royal Navy' },
                  { id: 'emerald', label: 'Emerald Corporate' },
                ].map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setCertificateFormat(fmt.id)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '7px',
                      border: 'none',
                      background: certificateFormat === fmt.id ? '#FFFFFF' : 'transparent',
                      color: certificateFormat === fmt.id ? '#EA580C' : '#475569',
                      boxShadow: certificateFormat === fmt.id ? '0 1px 4px rgba(15,23,42,0.12)' : 'none',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button type="button" onClick={() => window.print()} style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)', color: '#FFFFFF', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                  🖨️ Print / Save PDF
                </button>
                <button type="button" onClick={() => setShowCertificate(false)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#0F172A', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                  Close
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '14px', padding: '10px 12px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px' }}>
              <label htmlFor="certificate-holder" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#334155', fontSize: '12px', fontWeight: 700 }}>
                Certificate holder
                <select
                  id="certificate-holder"
                  aria-label="Select certificate holder"
                  value={selectedEmployeeUid}
                  onChange={(event) => setSelectedEmployeeUid(event.target.value)}
                  style={{ maxWidth: '260px', padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '8px', background: '#FFFFFF', color: '#0F172A', fontSize: '12px' }}
                >
                  <option value="">Retailer — {rd.fullName || userId}</option>
                  {employees.map((employee) => (
                    <option key={employee.employeeUid} value={employee.employeeUid}>
                      {employee.fullName} — {employee.employeeUid}{employee.status === 'Inactive' ? ' (Inactive)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              {(employeesLoading || employeesError || employees.length === 0) && (
                <span role={employeesError ? 'alert' : 'status'} style={{ color: employeesError ? '#B91C1C' : '#64748B', fontSize: '12px' }}>
                  {employeesLoading
                    ? 'Loading employees…'
                    : employeesError
                      ? employeesError
                      : 'No employees found'}
                </span>
              )}
            </div>

            {certificateFormat === 'classic' && (
              <div
                id="retailer-certificate-print-area"
                style={{
                  width: '760px',
                  maxWidth: '100%',
                  margin: '0 auto',
                  position: 'relative',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  boxShadow: '0 8px 24px rgba(127,29,29,0.18)',
                  fontFamily: "Georgia, 'Times New Roman', serif",
                  color: '#2B1810',
                }}
              >
                <img src="/certificate-template-landscape.jpg" alt="Certificate of Authorization" style={{ width: '100%', height: 'auto', display: 'block' }} />

                {/* Top-right Square Photo Box */}
                <div
                  style={{
                    position: 'absolute',
                    top: '10.6%',
                    right: '7.5%',
                    width: '11.4%',
                    aspectRatio: '1 / 1.12',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: '#FFFFFF',
                  }}
                >
                  {cardPhotoUrl ? (
                    <img src={cardPhotoUrl} alt={`${cardName} profile`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <span style={{ fontSize: '26px', fontWeight: 800, color: '#EA580C', fontFamily: 'sans-serif' }}>{cardInitials}</span>
                  )}
                </div>

                {selectedEmployee && (
                  <div style={{ position: 'absolute', zIndex: 1, top: '42%', left: '12%', width: '76%', minHeight: '30%', boxSizing: 'border-box', padding: '10px 14px', background: '#FFFCF4', borderTop: '1px solid #D6A445', borderBottom: '1px solid #D6A445', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '5px', textAlign: 'center', color: '#2B1810', fontFamily: "Georgia, 'Times New Roman', serif" }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '1.2px', textTransform: 'uppercase' }}>Employee Authorization Certificate</div>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '18px', flexWrap: 'wrap', fontSize: '12px', fontWeight: 700 }}>
                      <span>Employee: {cardName}</span>
                      <span>Employee ID: {cardId}</span>
                    </div>
                    <div style={{ fontSize: '11.5px' }}>Designation: <strong>{cardDesignation}</strong></div>
                    <div style={{ fontSize: '11.5px', overflowWrap: 'anywhere' }}>Address: {certificateAddress}</div>
                    <div style={{ fontSize: '11.5px' }}>City: {certificateCity}</div>
                    <div style={{ fontSize: '11px', lineHeight: 1.35 }}>
                      {cardName} is an employee of {certificateOrganization} and is authorized to conduct approved business on the company&apos;s behalf.
                    </div>
                  </div>
                )}

                {/* Agent Name */}
                {!selectedEmployee && (
                  <div style={{ position: 'absolute', top: '48.3%', transform: 'translateY(-100%)', left: '33.7%', width: '20.8%', textAlign: 'center', fontSize: '13px', fontWeight: 700, lineHeight: 1.1, fontFamily: "Georgia, 'Times New Roman', serif", color: '#2B1810', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {cardName}
                  </div>
                )}

                {/* Agent Id */}
                {!selectedEmployee && (
                  <div style={{ position: 'absolute', top: '48.3%', transform: 'translateY(-100%)', left: '60%', width: '22%', textAlign: 'center', fontSize: cardId.length > 12 ? '9px' : '12px', fontWeight: 700, lineHeight: 1.1, fontFamily: "Georgia, 'Times New Roman', serif", color: '#2B1810', whiteSpace: 'nowrap', overflow: 'visible' }}>
                    {cardId}
                  </div>
                )}

                {/* Mr. */}
                {!selectedEmployee && (
                  <div style={{ position: 'absolute', top: '53.7%', transform: 'translateY(-100%)', left: '33.2%', width: '32.3%', textAlign: 'center', fontSize: '13px', fontWeight: 700, lineHeight: 1.1, fontFamily: "Georgia, 'Times New Roman', serif", color: '#2B1810', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {cardName}
                  </div>
                )}

                {/* Located at */}
                {!selectedEmployee && (
                  <div style={{ position: 'absolute', top: '53.7%', transform: 'translateY(-100%)', left: '75.5%', width: '11.5%', textAlign: 'center', fontSize: '12px', fontWeight: 700, lineHeight: 1.1, fontFamily: "Georgia, 'Times New Roman', serif", color: '#2B1810', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    City: {certificateCity}
                  </div>
                )}

                {/* Date */}
                <div style={{ position: 'absolute', top: '85.8%', transform: 'translateY(-100%)', left: '15.0%', width: '11.6%', textAlign: 'center', fontSize: '12.5px', fontWeight: 700, fontFamily: "Georgia, 'Times New Roman', serif", color: '#2B1810' }}>
                  {certificateDate}
                </div>
              </div>
            )}

            {certificateFormat === 'royal' && (
              <div
                id="retailer-certificate-print-area"
                style={{
                  width: '760px',
                  maxWidth: '100%',
                  margin: '0 auto',
                  background: 'linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 55%, #EFF6FF 100%)',
                  border: '10px solid #1E3A8A',
                  outline: '3px solid #D97706',
                  outlineOffset: '-16px',
                  borderRadius: '10px',
                  padding: '34px 44px 28px',
                  boxShadow: '0 12px 32px rgba(30,58,138,0.2)',
                  fontFamily: "Georgia, 'Times New Roman', serif",
                  color: '#0F172A',
                  textAlign: 'center',
                  position: 'relative',
                }}
              >
                <img src="/logo.png" alt="MB Mitra Logo" style={{ position: 'absolute', top: '24px', left: '32px', width: '108px', height: '108px', borderRadius: '50%', objectFit: 'contain' }} />
                {selectedEmployee && cardPhotoUrl && (
                  <img src={cardPhotoUrl} alt={`${cardName} profile`} style={{ position: 'absolute', top: '24px', right: '32px', width: '68px', height: '68px', borderRadius: '50%', objectFit: 'cover', border: '3px solid #D97706', background: '#FFFFFF' }} />
                )}
                <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '3.5px', color: '#D97706', textTransform: 'uppercase', marginBottom: '4px' }}>
                  MBTA BUSINESS PVT LTD
                </div>
                <div style={{ fontSize: '30px', fontWeight: 800, color: '#1E3A8A', letterSpacing: '1.5px' }}>
                  MB MITRA
                </div>
                <div style={{ fontSize: '11px', letterSpacing: '3px', color: '#64748B', marginBottom: '14px' }}>
                  EVERYTHING EASY
                </div>
                <div style={{ height: '2px', background: 'linear-gradient(90deg, transparent, #D97706, transparent)', margin: '0 auto 16px', width: '72%' }} />
                <h2 style={{ margin: '0 0 4px', fontSize: '27px', color: '#1E3A8A', fontWeight: 700 }}>Certificate of Authorization</h2>
                <p style={{ margin: '0 0 18px', fontSize: '13px', fontStyle: 'italic', color: '#475569' }}>
                  {selectedEmployee ? 'Employee Certificate' : 'This certificate of Business Correspondent Distributor'}
                </p>
                <div style={{ display: 'flex', justifyContent: 'space-between', maxWidth: '560px', margin: '0 auto 18px', fontSize: '13.5px', borderBottom: '1px solid #CBD5E1', paddingBottom: '10px' }}>
                  <div><strong>{selectedEmployee ? 'Employee Name:' : 'Agent Name:'}</strong> {cardName}</div>
                  <div><strong>{selectedEmployee ? 'Employee ID:' : 'Agent Id:'}</strong> {cardId}</div>
                </div>
                <p style={{ fontSize: '14.5px', lineHeight: 1.75, color: '#1E293B', maxWidth: '610px', margin: '0 auto 18px' }}>
                  {selectedEmployee
                    ? <>This is to certify that <strong>{cardName}</strong> is an employee of <strong>{certificateOrganization}</strong>, serving as <strong>{cardDesignation}</strong> and residing at <strong>{certificateAddress}</strong>. They are authorized to conduct approved business on the company&apos;s behalf with effect from the date of issuance.</>
                    : <>This is to certify that Mr. <strong>{cardName}</strong>, located at <strong>{certificateAddress}</strong>, is an authorized business associate of <strong style={{ color: '#1E3A8A' }}>&ldquo;MBTA Business Pvt Ltd&rdquo;</strong> and is authorized to conduct business on its behalf with effect from the date of issuance.</>}
                </p>
                <div style={{ display: 'inline-block', background: '#1E3A8A', color: '#FFFFFF', padding: '4px 16px', borderRadius: '999px', fontSize: '11px', fontWeight: 700, marginBottom: '6px' }}>
                  Head Office
                </div>
                <div style={{ fontSize: '12px', color: '#475569', marginBottom: '18px' }}>
                  MB Travels Bus Stand Road, Athani, Dist Belgaum, Karnataka - 591304
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: '6px', marginBottom: '16px' }}>
                  <div style={{ textAlign: 'center', minWidth: '145px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, borderBottom: '1px solid #94A3B8', paddingBottom: '4px', marginBottom: '4px' }}>{certificateDate}</div>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>Date</div>
                  </div>
                  <div style={{ width: '68px', height: '68px', borderRadius: '50%', background: 'radial-gradient(circle, #FEF08A 0%, #D97706 75%, #92400E 100%)', border: '3px solid #92400E', boxShadow: '0 4px 12px rgba(217,119,6,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10.5px', fontWeight: 800, color: '#78350F', lineHeight: 1.2 }}>
                    MB<br />MITRA
                  </div>
                  <div style={{ textAlign: 'center', minWidth: '160px' }}>
                    <img src="/jafarkhan-signature.png" alt="Authorized Signature" style={{ height: '64px', width: 'auto', display: 'block', margin: '0 auto 2px' }} />
                    <div style={{ fontSize: '13px', fontWeight: 700, borderBottom: '1px solid #94A3B8', paddingBottom: '4px', marginBottom: '4px' }}>Jafarkhan</div>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>Managing Director</div>
                  </div>
                </div>
                <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '10px', fontSize: '11.5px', color: '#475569', display: 'flex', justifyContent: 'center', gap: '20px', flexWrap: 'wrap' }}>
                  <span><strong>Email:</strong> care@mbmitra.com</span>
                  <span><strong>Helpline:</strong> 7777 8855 26</span>
                </div>
              </div>
            )}

            {certificateFormat === 'emerald' && (
              <div
                id="retailer-certificate-print-area"
                style={{
                  width: '760px',
                  maxWidth: '100%',
                  margin: '0 auto',
                  background: 'linear-gradient(180deg, #ECFDF5 0%, #FFFFFF 22%, #FFFFFF 78%, #ECFDF5 100%)',
                  border: '8px solid #065F46',
                  outline: '2px solid #10B981',
                  outlineOffset: '-14px',
                  borderRadius: '14px',
                  padding: '34px 42px 26px',
                  boxShadow: '0 12px 32px rgba(6,95,70,0.18)',
                  fontFamily: "'Segoe UI', Roboto, sans-serif",
                  color: '#0F172A',
                  textAlign: 'center',
                  position: 'relative',
                }}
              >
                <img src="/logo.png" alt="MB Mitra Logo" style={{ position: 'absolute', top: '24px', left: '32px', width: '108px', height: '108px', borderRadius: '50%', objectFit: 'contain' }} />
                {selectedEmployee && cardPhotoUrl && (
                  <img src={cardPhotoUrl} alt={`${cardName} profile`} style={{ position: 'absolute', top: '24px', right: '32px', width: '68px', height: '68px', borderRadius: '50%', objectFit: 'cover', border: '3px solid #065F46', background: '#FFFFFF' }} />
                )}
                <div style={{ display: 'inline-block', padding: '5px 16px', borderRadius: '999px', background: '#D1FAE5', color: '#065F46', fontSize: '11px', fontWeight: 800, letterSpacing: '1.5px', marginBottom: '8px' }}>
                  {selectedEmployee ? 'MBTA BUSINESS PVT LTD • EMPLOYEE CERTIFICATE' : 'MBTA BUSINESS PVT LTD • OFFICIAL AUTHORIZATION'}
                </div>
                <div style={{ fontSize: '30px', fontWeight: 900, color: '#065F46', letterSpacing: '0.8px' }}>MB MITRA</div>
                <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '2.5px', color: '#059669', marginBottom: '14px' }}>EVERYTHING EASY</div>
                <h2 style={{ margin: '0 0 4px', fontSize: '25px', fontWeight: 800, color: '#0F172A' }}>Certificate of Authorization</h2>
                <p style={{ margin: '0 0 18px', fontSize: '13px', color: '#475569' }}>
                  {selectedEmployee ? 'Employee Authorization Certificate' : 'Business Correspondent & Authorized Retailer Certificate'}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', maxWidth: '540px', margin: '0 auto 18px', background: '#F8FAFC', border: '1px solid #A7F3D0', borderRadius: '10px', padding: '12px 16px', fontSize: '13.5px' }}>
                  <div><span style={{ color: '#64748B' }}>{selectedEmployee ? 'Employee Name:' : 'Agent Name:'}</span> <strong>{cardName}</strong></div>
                  <div><span style={{ color: '#64748B' }}>{selectedEmployee ? 'Employee ID:' : 'Agent Id:'}</span> <strong>{cardId}</strong></div>
                </div>
                <p style={{ fontSize: '14px', lineHeight: 1.75, color: '#334155', maxWidth: '600px', margin: '0 auto 18px' }}>
                  {selectedEmployee
                    ? <>This is to certify that <strong>{cardName}</strong> is an employee of <strong>{certificateOrganization}</strong>, serving as <strong>{cardDesignation}</strong> and residing at <strong>{certificateAddress}</strong>. They are authorized to conduct approved business on the company&apos;s behalf with effect from the date of issuance.</>
                    : <>This is to certify that Mr. <strong>{cardName}</strong>, located at <strong>{certificateAddress}</strong>, is an authorized business associate of <strong style={{ color: '#065F46' }}>MBTA Business Pvt Ltd</strong> and is authorized to conduct business on its behalf with effect from the date of issuance.</>}
                </p>
                <div style={{ fontSize: '12px', color: '#475569', marginBottom: '18px' }}>
                  <strong>Head Office:</strong> MB Travels Bus Stand Road, Athani, Dist Belgaum, Karnataka - 591304
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: '1px solid #A7F3D0', paddingTop: '14px', marginBottom: '12px' }}>
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>{certificateDate}</div>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>Date of Issuance</div>
                  </div>
                  <div style={{ padding: '7px 16px', borderRadius: '8px', background: 'linear-gradient(135deg, #065F46 0%, #059669 100%)', color: '#FFFFFF', fontSize: '11px', fontWeight: 800, letterSpacing: '1px', boxShadow: '0 4px 10px rgba(6,95,70,0.25)' }}>
                    VERIFIED PARTNER
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <img src="/jafarkhan-signature.png" alt="Authorized Signature" style={{ height: '64px', width: 'auto', display: 'block', marginLeft: 'auto', marginBottom: '2px' }} />
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>Jafarkhan</div>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>Managing Director</div>
                  </div>
                </div>
                <div style={{ borderTop: '1px dashed #A7F3D0', paddingTop: '10px', fontSize: '11.5px', color: '#065F46', display: 'flex', justifyContent: 'center', gap: '20px', flexWrap: 'wrap' }}>
                  <span><strong>Email:</strong> care@mbmitra.com</span>
                  <span><strong>Helpline:</strong> 7777 8855 26</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '16px' }}>
      <div style={{ background: '#F8FAFC', borderRadius: '20px', maxWidth: step === 'profile' ? '960px' : '440px', width: '100%', maxHeight: '90vh', overflowY: 'auto', color: '#0F172A', boxShadow: '0 24px 60px rgba(15,23,42,0.28)', border: '1px solid rgba(255,255,255,0.4)' }}>
        <div style={{ background: 'linear-gradient(135deg, #EA580C 0%, #F97316 60%, #FB923C 100%)', padding: '18px 24px', color: '#FFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(255,255,255,0.22)', border: '1.5px solid rgba(255,255,255,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '16px', letterSpacing: '0.5px' }}>
              {step !== 'profile' ? '🔐' : initials}
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#FFF', letterSpacing: '-0.2px' }}>
                {step === 'otp' ? 'Verify Profile Access' : (profile?.retailerDetails?.agencyName || profile?.retailerDetails?.fullName || 'Retailer Profile')}
              </h3>
              <div style={{ fontSize: '12px', opacity: 0.92, marginTop: '2px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span>Agent ID: <strong>{userId}</strong></span>
                {step === 'profile' && <span style={{ background: 'rgba(255,255,255,0.22)', padding: '2px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 700 }}>View Only</span>}
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ border: 'none', background: 'rgba(255,255,255,0.22)', color: '#FFF', width: '34px', height: '34px', borderRadius: '10px', fontSize: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>×</button>
        </div>

        <div style={{ padding: '22px' }}>
          {error && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#FEF2F2', color: '#991B1B', fontSize: '13px', marginBottom: '14px', fontWeight: 600 }}>
              {error}
            </div>
          )}

          {resetMsg && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#ECFDF5', color: '#065F46', fontSize: '13px', marginBottom: '14px', fontWeight: 600 }}>
              {resetMsg}
            </div>
          )}

          {step === 'password' ? (
            <form onSubmit={handleVerify} style={{ textAlign: 'center', padding: '6px 4px' }}>
              <div style={{ width: '64px', height: '64px', margin: '0 auto 14px', borderRadius: '18px', background: 'linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%)', border: '1.5px solid #FED7AA', boxShadow: '0 8px 20px rgba(234,88,12,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px' }}>
                🔐
              </div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A', marginBottom: '6px', letterSpacing: '-0.2px' }}>
                Profile Security Check
              </div>
              <p style={{ margin: '0 0 18px', fontSize: '13px', color: '#64748B', lineHeight: 1.5 }}>
                {hasProfilePassword
                  ? 'Enter your profile password to unlock your KYC & agency details'
                  : 'Set a separate profile password to protect your KYC & agency details'}
              </p>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your profile password"
                required
                style={{ width: '100%', padding: '13px 16px', borderRadius: '12px', border: '1.5px solid #CBD5E1', background: '#FFFFFF', fontSize: '15px', textAlign: 'center', fontWeight: 600, color: '#0F172A', boxSizing: 'border-box', marginBottom: '18px', boxShadow: '0 2px 6px rgba(15,23,42,0.04)', outline: 'none' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => { setError(''); setResetMsg(''); setResetOtp(''); setStep('reset'); sendResetOtp(); }}
                  style={{ padding: '11px 16px', borderRadius: '12px', border: '1px solid #FED7AA', background: '#FFF7ED', color: '#EA580C', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
                >
                  {hasProfilePassword ? 'Reset Password?' : 'Set Password'}
                </button>
                <button
                  type="submit"
                  disabled={loading || !password}
                  style={{ flex: 1, padding: '12px 22px', borderRadius: '12px', border: 'none', background: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)', color: '#FFF', fontSize: '13.5px', fontWeight: 800, cursor: loading || !password ? 'not-allowed' : 'pointer', opacity: loading || !password ? 0.65 : 1, boxShadow: '0 8px 18px rgba(234,88,12,0.28)' }}
                >
                  {loading ? 'Verifying...' : 'Verify & Open Profile'}
                </button>
              </div>
            </form>
          ) : step === 'reset' ? (
            <form onSubmit={handleResetPassword} style={{ textAlign: 'center', padding: '6px 4px' }}>
              <div style={{ width: '64px', height: '64px', margin: '0 auto 14px', borderRadius: '18px', background: 'linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%)', border: '1.5px solid #FED7AA', boxShadow: '0 8px 20px rgba(234,88,12,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px' }}>
                🔑
              </div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A', marginBottom: '6px' }}>
                {hasProfilePassword ? 'Reset Profile Password' : 'Set Profile Password'}
              </div>
              <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#64748B', lineHeight: 1.5 }}>
                Enter the 6-digit OTP sent to <strong>{maskedMobile || 'your registered mobile'}</strong>
              </p>
              <input
                type="text"
                maxLength={6}
                value={resetOtp}
                onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                required
                style={{ width: '100%', padding: '11px 14px', borderRadius: '12px', border: '1.5px solid #CBD5E1', background: '#FFFFFF', fontSize: '16px', letterSpacing: '4px', textAlign: 'center', fontWeight: 700, color: '#0F172A', boxSizing: 'border-box', marginBottom: '10px', outline: 'none' }}
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New profile password"
                required
                style={{ width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1.5px solid #CBD5E1', background: '#FFFFFF', fontSize: '14px', color: '#0F172A', boxSizing: 'border-box', marginBottom: '10px', outline: 'none' }}
              />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                required
                style={{ width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1.5px solid #CBD5E1', background: '#FFFFFF', fontSize: '14px', color: '#0F172A', boxSizing: 'border-box', marginBottom: '16px', outline: 'none' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => { setError(''); setStep('password'); }}
                  style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#FFFFFF', color: '#334155', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || loading}
                  onClick={sendResetOtp}
                  style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid #FED7AA', background: '#FFF7ED', color: cooldown > 0 ? '#94A3B8' : '#EA580C', fontSize: '12px', fontWeight: 700, cursor: cooldown > 0 ? 'not-allowed' : 'pointer' }}
                >
                  {cooldown > 0 ? `${cooldown}s` : 'Resend OTP'}
                </button>
                <button
                  type="submit"
                  disabled={loading || resetOtp.length < 4 || !newPassword || !confirmPassword}
                  style={{ flex: 1, padding: '11px 18px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #EA580C 0%, #F97316 100%)', color: '#FFF', fontSize: '13.5px', fontWeight: 800, cursor: loading || resetOtp.length < 4 ? 'not-allowed' : 'pointer', opacity: loading || resetOtp.length < 4 ? 0.65 : 1, boxShadow: '0 6px 16px rgba(234,88,12,0.28)' }}
                >
                  {loading ? 'Saving...' : (hasProfilePassword ? 'Verify & Reset' : 'Verify & Set')}
                </button>
              </div>
            </form>
          ) : profile && (
            <div style={{ display: 'grid', gap: '16px', textAlign: 'left' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                <SummaryCard label="Wallet Balance" value={`₹${Number(profile.profileOptions.walletBalance || 0).toFixed(2)}`} accent="#EA580C" bg="#FFF7ED" />
                <SummaryCard label="Account Status" value={profile.retailerDetails.accountStatus || 'Approved'} accent="#15803D" bg="#F0FDF4" />
                <SummaryCard label="PaySprint KYC" value={profile.kycVerification.paySprintOnboarded || 'Pending'} accent="#1D4ED8" bg="#EFF6FF" />
                <SummaryCard label="Active Services" value={formatPermissions(profile.profileOptions.permissions)} accent="#7C3AED" bg="#F5F3FF" />
              </div>

              <ProfileSection icon="🏢" title="A. Retailer & Agency Details" open={openSections.retailer} onToggle={() => toggleSection('retailer')}>
                <InfoGrid items={[
                  ['Agent Category', profile.retailerDetails.agentCategory],
                  ['Agency / Agent Name', profile.retailerDetails.agencyName],
                  ['Agency Code / Retailer ID', profile.retailerDetails.retailerId],
                  ['Full Name', profile.retailerDetails.fullName],
                  ['Registered Mobile', profile.retailerDetails.registeredMobile],
                  ['Email ID', profile.retailerDetails.email],
                  ['Registered Address', profile.retailerDetails.registeredAddress],
                  ['Registration Date', profile.retailerDetails.registrationDate ? new Date(profile.retailerDetails.registrationDate).toLocaleDateString('en-GB') : 'Not Available'],
                  ['Account Status', profile.retailerDetails.accountStatus],
                ]} />
              </ProfileSection>

              <ProfileSection icon="📄" title="B. Business & GST Details" open={openSections.business} onToggle={() => toggleSection('business')}>
                <InfoGrid items={[
                  ['Company / Agency Name', profile.businessGst.companyName],
                  ['PAN Number (Masked)', profile.businessGst.panNumber],
                  ['Shop Address', profile.businessGst.shopAddress],
                  ['GST Number', 'Not Available'],
                ]} />
              </ProfileSection>

              <ProfileSection icon="🛡️" title="C. KYC & Verification" open={openSections.kyc} onToggle={() => toggleSection('kyc')}>
                <InfoGrid items={[
                  ['Account Status', profile.kycVerification.accountStatus],
                  ['PaySprint Onboarding', profile.kycVerification.paySprintOnboarded],
                ]} />
              </ProfileSection>

              <ProfileSection icon="🏦" title="D. Bank & Settlement Details" open={openSections.bank} onToggle={() => toggleSection('bank')}>
                <InfoGrid items={[
                  ['Account Holder Name', profile.bankDetails.accountHolderName],
                  ['Bank Name', profile.bankDetails.bankName],
                  ['Account Number (Masked)', profile.bankDetails.accountNumber],
                  ['IFSC Code', profile.bankDetails.ifsc],
                ]} />
              </ProfileSection>

              <ProfileSection icon="⚙️" title="E. Profile Options & Account Summary" open={openSections.options} onToggle={() => toggleSection('options')}>
                <InfoGrid items={[
                  ['Wallet Balance', `₹${Number(profile.profileOptions.walletBalance || 0).toFixed(2)}`],
                  ['Active Services', formatPermissions(profile.profileOptions.permissions)],
                ]} />
              </ProfileSection>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, accent, bg }) {
  return (
    <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '14px 16px', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(15,23,42,0.04)', display: 'flex', flexDirection: 'column', gap: '4px', textAlign: 'left' }}>
      <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.4px' }}>{label}</span>
      <span style={{ fontSize: '15px', fontWeight: 800, color: accent, background: bg, padding: '3px 9px', borderRadius: '8px', alignSelf: 'flex-start', marginTop: '2px' }}>{value}</span>
    </div>
  );
}

function ProfileSection({ icon, title, open, onToggle, children }) {
  return (
    <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', overflow: 'hidden', boxShadow: '0 2px 10px rgba(15,23,42,0.04)' }}>
      <button type="button" onClick={onToggle} style={{ width: '100%', padding: '14px 18px', background: open ? '#FFF7ED' : '#FFFFFF', border: 'none', borderBottom: open ? '1px solid #FED7AA' : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', fontWeight: 800, fontSize: '14px', color: '#0F172A', textAlign: 'left' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span>{icon}</span>
          <span>{title}</span>
        </span>
        <span style={{ fontSize: '12px', color: '#EA580C', fontWeight: 700 }}>{open ? '▲' : '▼'}</span>
      </button>
      {open && <div style={{ padding: '16px 18px', background: '#FFFFFF' }}>{children}</div>}
    </div>
  );
}

function InfoGrid({ items }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', textAlign: 'left' }}>
      {items.map(([label, val]) => (
        <div key={label} style={{ background: '#F8FAFC', padding: '11px 14px', borderRadius: '10px', border: '1px solid #E2E8F0', textAlign: 'left' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.3px' }}>{label}</div>
          <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#0F172A', marginTop: '4px', wordBreak: 'break-word' }}>{val || 'Not Available'}</div>
        </div>
      ))}
    </div>
  );
}
