import React from 'react';

export default function WebPassDocCard() {
  const items = [
    ['Website Logins', 'Not Available'],
    ['Documents', 'Not Available'],
    ['Security', 'Private & Encrypted'],
    ['Access Mode', 'OTP Verified • View Only'],
  ];

  return (
    <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', padding: '20px 22px', boxShadow: '0 2px 10px rgba(15,23,42,0.04)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
        <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: '#0F172A' }}>📄 WebPassDoc</h3>
        <span style={{ background: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0', padding: '3px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 700 }}>🔒 Private &amp; Encrypted</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
        {items.map(([label, value]) => (
          <div key={label}>
            <div style={{ color: '#64748B', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>{label}</div>
            <div style={{ color: '#0F172A', fontSize: '12px', fontWeight: 600 }}>{value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
