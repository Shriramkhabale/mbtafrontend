import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { parseVideoSource } from './videoUtils';

const API_URL = process.env.REACT_APP_API_URL || '';

const VideoTrainingView = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('videos'); // 'overview' | 'videos' | 'upcoming' | 'history'
  const [videos, setVideos] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);

  // Video filters & in-page player
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priceFilter, setPriceFilter] = useState('All'); // All | Free | Paid
  const [playingVideo, setPlayingVideo] = useState(null);

  // Booking & history modals
  const [bookingSession, setBookingSession] = useState(null);
  const [isBooking, setIsBooking] = useState(false);
  const [detailBooking, setDetailBooking] = useState(null);

  const userObj = JSON.parse(localStorage.getItem('user') || '{}');
  const currentUserId = localStorage.getItem('currentUser') || userObj?.userId || '';
  const token =
    localStorage.getItem('sessionToken') ||
    localStorage.getItem('token') ||
    localStorage.getItem('authToken') ||
    userObj?.sessionToken ||
    '';

  const getHeaders = useCallback(
    () => ({
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(currentUserId ? { 'x-user-id': currentUserId } : {})
    }),
    [token, currentUserId]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [vRes, sRes, bRes] = await Promise.all([
        fetch(`${API_URL}/api/training/videos`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/training/sessions`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/training/my-bookings`, { headers: getHeaders() })
      ]);
      const [vData, sData, bData] = await Promise.all([vRes.json(), sRes.json(), bRes.json()]);
      if (Array.isArray(vData)) setVideos(vData);
      if (Array.isArray(sData)) setSessions(sData);
      if (Array.isArray(bData)) setBookings(bData);
    } catch (err) {
      console.error('Failed to load training data:', err);
    } finally {
      setLoading(false);
    }
  }, [getHeaders]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmBooking = async () => {
    if (!bookingSession) return;
    setIsBooking(true);
    try {
      const res = await fetch(`${API_URL}/api/training/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ sessionId: bookingSession._id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Booking failed.');
      setBookingSession(null);
      await loadData();
      setActiveTab('history');
      Swal.fire('Booking Confirmed!', `Booking ID: ${data.booking.bookingId}`, 'success');
    } catch (err) {
      Swal.fire('Booking Failed', err.message, 'error');
    } finally {
      setIsBooking(false);
    }
  };

  const handlePlayClick = async (v) => {
    if (!v.isFree && Number(v.price || 0) > 0) {
      const result = await Swal.fire({
        title: 'Paid Video',
        text: `₹${v.price} will be deducted from your wallet to watch "${v.title}". Continue?`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#ea580c',
        confirmButtonText: `Pay ₹${v.price} & Watch`,
      });
      if (!result.isConfirmed) return;

      try {
        const res = await fetch(`${API_URL}/api/training/videos/${v._id}/unlock`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getHeaders() },
        });
        const data = await res.json();
        if (!res.ok) {
          Swal.fire('Payment Failed', data.message || 'Unable to unlock video.', 'error');
          return;
        }
        setPlayingVideo(v);
      } catch (err) {
        Swal.fire('Error', err.message || 'Network error.', 'error');
      }
      return;
    }
    setPlayingVideo(v);
  };

  const categories = ['All', ...Array.from(new Set(videos.map((v) => v.category).filter(Boolean)))];
  const filteredVideos = videos.filter((v) => {
    const matchCat = categoryFilter === 'All' || v.category === categoryFilter;
    const matchPrice = priceFilter === 'All' || (priceFilter === 'Free' ? v.isFree : !v.isFree);
    const q = searchQuery.trim().toLowerCase();
    const matchQ = !q || (v.title || '').toLowerCase().includes(q) || (v.category || '').toLowerCase().includes(q);
    return matchCat && matchPrice && matchQ;
  });

  const brandOrange = '#ea580c';

  return (
    <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto', padding: '20px 28px', boxSizing: 'border-box', textAlign: 'left', maxHeight: 'calc(100vh - 135px)', overflowY: 'auto' }}>
      {/* Orange Gradient Banner Header */}
      <div
        style={{
          background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 60%, #dc2626 100%)',
          borderRadius: '14px',
          padding: '18px 22px',
          marginBottom: '14px',
          color: '#ffffff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px',
          boxShadow: '0 6px 20px rgba(234, 88, 12, 0.25)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              border: '2px solid rgba(255,255,255,0.85)',
              background: 'rgba(255,255,255,0.14)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '22px',
              flexShrink: 0
            }}
          >
            ▶
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#ffffff' }}>Video & Training</h2>
            <p style={{ margin: '2px 0 0', fontSize: '13.5px', color: 'rgba(255,255,255,0.92)' }}>
              Watch free videos or join paid online training.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              setActiveTab('history');
              setPlayingVideo(null);
            }}
            style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.6)', background: 'rgba(255,255,255,0.16)', color: '#ffffff', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}
          >
            📜 My Training History ({bookings.length})
          </button>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#ffffff', color: brandOrange, fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}
          >
            ← Back
          </button>
        </div>
      </div>

      {/* Two Prominent Action Buttons */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', marginBottom: '16px' }}>
        <button
          type="button"
          onClick={() => {
            setActiveTab('videos');
            setPlayingVideo(null);
          }}
          style={{
            padding: '14px 18px',
            borderRadius: '12px',
            border: activeTab === 'videos' || activeTab === 'overview' ? 'none' : '1px solid #e2e8f0',
            background:
              activeTab === 'videos' || activeTab === 'overview'
                ? 'linear-gradient(135deg, #f97316, #dc2626)'
                : '#ffffff',
            color: activeTab === 'videos' || activeTab === 'overview' ? '#ffffff' : '#0f172a',
            fontWeight: 800,
            fontSize: '15px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(15,23,42,0.06)'
          }}
        >
          <span style={{ background: '#ffffff', color: '#dc2626', borderRadius: '6px', padding: '2px 7px', fontSize: '12px' }}>▶</span>
          Video Library (YouTube)
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('upcoming');
            setPlayingVideo(null);
          }}
          style={{
            padding: '14px 18px',
            borderRadius: '12px',
            border: activeTab === 'upcoming' ? `2px solid ${brandOrange}` : '1px solid #e2e8f0',
            background: activeTab === 'upcoming' ? '#fff7ed' : '#ffffff',
            color: '#0f172a',
            fontWeight: 800,
            fontSize: '15px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(15,23,42,0.06)'
          }}
        >
          <span style={{ fontSize: '18px' }}>📅</span>
          Online Training (Live)
        </button>
      </div>

      {/* IN-PAGE VIDEO PLAYER (Always renders inside MBTA) */}
      {playingVideo && (
        <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '20px', marginBottom: '18px', boxShadow: '0 4px 18px rgba(15,23,42,0.06)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>{playingVideo.title}</h3>
              <span style={{ fontSize: '12px', color: '#64748b' }}>{playingVideo.category}</span>
            </div>
            <button
              type="button"
              onClick={() => setPlayingVideo(null)}
              style={{ padding: '7px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
            >
              ← Close Player
            </button>
          </div>
          {(() => {
            const parsed = parseVideoSource(playingVideo.videoUrl);
            if (!parsed.supported) {
              return <div style={{ padding: '20px', borderRadius: '10px', background: '#fef2f2', color: '#b91c1c', fontWeight: 600 }}>{parsed.error}</div>;
            }
            if (parsed.type === 'direct') {
              return <video controls autoPlay style={{ width: '100%', maxHeight: '480px', borderRadius: '10px', background: '#000' }} src={parsed.embedUrl} />;
            }
            return (
              <div style={{ maxWidth: '960px', margin: '0 auto' }}>
                <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, overflow: 'hidden', borderRadius: '10px', background: '#000' }}>
                  <iframe
                    src={parsed.embedUrl}
                    title={playingVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0 }}
                  />
                </div>
              </div>
            );
          })()}
          {playingVideo.description && <p style={{ marginTop: '12px', fontSize: '13.5px', color: '#334155' }}>{playingVideo.description}</p>}
        </div>
      )}

      {/* ==================== OVERVIEW (TWO-COLUMN SPLIT MATCHING REFERENCE) ==================== */}
      {activeTab === 'overview' && !playingVideo && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px', alignItems: 'start' }}>
          {/* Left Card: Video Library (Free) */}
          <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '16px', boxShadow: '0 4px 14px rgba(15,23,42,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '15px', color: '#0f172a' }}>
                <span style={{ background: brandOrange, color: '#fff', borderRadius: '6px', padding: '2px 7px', fontSize: '11px' }}>▶</span>
                Video Library (Free)
              </div>
              <button type="button" onClick={() => setActiveTab('videos')} style={{ border: 'none', background: 'transparent', color: brandOrange, fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}>
                View All →
              </button>
            </div>

            {loading ? (
              <p style={{ color: '#64748b', fontSize: '13px' }}>Loading...</p>
            ) : videos.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: '13px' }}>No videos added yet.</p>
            ) : (
              <div style={{ display: 'grid', gap: '10px' }}>
                {videos.slice(0, 3).map((v) => {
                  const parsed = parseVideoSource(v.videoUrl);
                  const thumb = v.thumbnail || parsed.thumbnail;
                  return (
                    <div
                      key={v._id}
                      onClick={() => handlePlayClick(v)}
                      style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '6px', borderRadius: '10px', cursor: 'pointer', border: '1px solid #f1f5f9' }}
                    >
                      <div style={{ position: 'relative', width: '116px', height: '66px', borderRadius: '8px', overflow: 'hidden', background: '#0f172a', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {thumb ? <img src={thumb} alt={v.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ color: '#fff' }}>▶</span>}
                        {v.duration && (
                          <span style={{ position: 'absolute', bottom: '4px', right: '4px', background: 'rgba(0,0,0,0.75)', color: '#fff', fontSize: '10px', fontWeight: 700, padding: '1px 5px', borderRadius: '4px' }}>
                            {v.duration}
                          </span>
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a', lineHeight: 1.35 }}>{v.title}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{v.category}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Card: Upcoming Training (Paid) */}
          <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '16px', boxShadow: '0 4px 14px rgba(15,23,42,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '15px', color: '#0f172a' }}>
                <span>👥</span>
                Upcoming Training (Paid)
              </div>
              <button type="button" onClick={() => setActiveTab('upcoming')} style={{ border: 'none', background: 'transparent', color: brandOrange, fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}>
                View All →
              </button>
            </div>

            {loading ? (
              <p style={{ color: '#64748b', fontSize: '13px' }}>Loading...</p>
            ) : sessions.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: '13px' }}>No upcoming training scheduled.</p>
            ) : (
              <div style={{ display: 'grid', gap: '12px' }}>
                {sessions.slice(0, 2).map((s) => (
                  <div key={s._id} style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '12px', borderRadius: '12px', border: '1px solid #f1f5f9', background: '#ffffff', boxShadow: '0 2px 10px rgba(15,23,42,0.04)' }}>
                    <div style={{ width: '92px', height: '92px', borderRadius: '10px', background: '#fef9c3', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, position: 'relative', overflow: 'hidden' }}>
                      <span style={{ position: 'absolute', top: '6px', left: '6px', background: '#ef4444', color: '#fff', fontSize: '9.5px', fontWeight: 800, padding: '2px 6px', borderRadius: '4px', letterSpacing: '0.04em' }}>LIVE</span>
                      <svg width="74" height="74" viewBox="0 0 80 80" style={{ marginTop: '8px' }}>
                        <circle cx="40" cy="40" r="34" fill="#fde68a" />
                        <path d="M22 64c0-11 8-17 18-17s18 6 18 17" fill="#3b82f6" />
                        <path d="M36 47l4 8 4-8" fill="#ffffff" />
                        <path d="M39 50l1 9 1-9" fill="#1e3a8a" />
                        <circle cx="40" cy="31" r="10.5" fill="#fed7aa" />
                        <path d="M29.5 29c0-7 5-11 10.5-11s10.5 4 10.5 11c-2-3-6-4-10.5-4s-8.5 1-10.5 4z" fill="#1e293b" />
                        <path d="M28 31c0-8 5.5-13 12-13s12 5 12 13" stroke="#1e40af" strokeWidth="2.5" fill="none" />
                        <rect x="25" y="29" width="4" height="7" rx="2" fill="#1e40af" />
                        <rect x="51" y="29" width="4" height="7" rx="2" fill="#1e40af" />
                        <path d="M52 36c0 4-4 6-8 6" stroke="#1e40af" strokeWidth="1.6" fill="none" />
                        <rect x="23" y="52" width="34" height="20" rx="3" fill="#1d4ed8" />
                        <circle cx="40" cy="62" r="2.5" fill="#ffffff" />
                      </svg>
                    </div>
                    <div style={{ flex: 1, minWidth: '180px' }}>
                      <div style={{ fontWeight: 800, fontSize: '15px', color: '#0f172a', marginBottom: '5px' }}>{s.title}</div>
                      <div style={{ fontSize: '12.5px', color: '#334155', marginBottom: '10px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        <span>📅 {s.date}</span>
                        <span>🕒 {s.startTime}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <span style={{ padding: '6px 12px', borderRadius: '8px', background: '#fef3c7', color: '#0f172a', fontWeight: 800, fontSize: '13.5px' }}>
                          ₹{Number(s.trainingFee).toLocaleString('en-IN')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setBookingSession(s)}
                          style={{ padding: '7px 16px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #f97316, #ea580c)', color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer', boxShadow: '0 2px 8px rgba(234,88,12,0.28)' }}
                        >
                          Book Training
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== FULL VIDEO LIBRARY TAB ==================== */}
      {activeTab === 'videos' && !playingVideo && (
        <div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
            <input
              type="text"
              placeholder="Search videos..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ flex: '1 1 220px', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', background: '#ffffff' }}
            />
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', background: '#ffffff' }}>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={priceFilter} onChange={(e) => setPriceFilter(e.target.value)} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', background: '#ffffff' }}>
              <option value="All">All Videos</option>
              <option value="Free">Free Videos</option>
              <option value="Paid">Paid Videos</option>
            </select>
          </div>

          {filteredVideos.length === 0 ? (
            <div style={{ background: '#ffffff', padding: '32px', borderRadius: '14px', textAlign: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
              No videos available.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
              {filteredVideos.map((v) => {
                const parsed = parseVideoSource(v.videoUrl);
                const thumb = v.thumbnail || parsed.thumbnail;
                return (
                  <div key={v._id} style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 14px rgba(15,23,42,0.05)', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ position: 'relative', height: '150px', background: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {thumb ? <img src={thumb} alt={v.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: '36px' }}>🎬</span>}
                      <span style={{ position: 'absolute', top: '10px', right: '10px', padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: v.isFree ? '#dcfce7' : '#fef3c7', color: v.isFree ? '#166534' : '#b45309' }}>
                        {v.isFree ? 'FREE' : 'PAID'}
                      </span>
                    </div>
                    <div style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                      <div style={{ fontSize: '11.5px', color: brandOrange, fontWeight: 700, marginBottom: '4px' }}>
                        {v.category}{v.duration ? ` • ${v.duration}` : ''}
                      </div>
                      <h4 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#0f172a', flex: 1 }}>{v.title}</h4>
                      <button type="button" onClick={() => handlePlayClick(v)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#ffffff', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>
                        ▶ Watch Video
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== FULL UPCOMING TRAINING TAB ==================== */}
      {activeTab === 'upcoming' && !playingVideo && (
        sessions.length === 0 ? (
          <div style={{ background: '#ffffff', padding: '32px', borderRadius: '14px', textAlign: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
            No upcoming training sessions scheduled.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
            {sessions.map((s) => (
              <div key={s._id} style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '18px', boxShadow: '0 4px 14px rgba(15,23,42,0.05)', display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 700, color: brandOrange, background: '#fff7ed', padding: '3px 8px', borderRadius: '6px' }}>{s.trainingType}</span>
                  <strong style={{ fontSize: '16px', color: '#0f172a' }}>₹{Number(s.trainingFee).toLocaleString('en-IN')}</strong>
                </div>
                <h4 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{s.title}</h4>
                {s.topic && <div style={{ fontSize: '12.5px', color: '#475569', marginBottom: '8px' }}>Topic: {s.topic}</div>}
                <div style={{ fontSize: '12.5px', color: '#64748b', marginBottom: '12px', flex: 1 }}>
                  📅 {s.date} • ⏰ {s.startTime}{s.duration ? ` (${s.duration})` : ''}
                  {s.description && <p style={{ margin: '6px 0 0', color: '#334155' }}>{s.description}</p>}
                </div>
                <button type="button" onClick={() => setBookingSession(s)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#ffffff', fontWeight: 700, fontSize: '13.5px', cursor: 'pointer' }}>
                  Book Training (₹{Number(s.trainingFee).toLocaleString('en-IN')})
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {/* ==================== MY TRAINING HISTORY TAB ==================== */}
      {activeTab === 'history' && !playingVideo && (
        <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '20px', overflowX: 'auto' }}>
          {bookings.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#64748b', padding: '24px 0' }}>No training bookings yet.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', color: '#0f172a' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '10px' }}>Booking ID</th>
                  <th style={{ padding: '10px' }}>Training</th>
                  <th style={{ padding: '10px' }}>Date & Time</th>
                  <th style={{ padding: '10px' }}>Paid</th>
                  <th style={{ padding: '10px' }}>Booking Status</th>
                  <th style={{ padding: '10px' }}>Refund Status</th>
                  <th style={{ padding: '10px' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b._id} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'left' }}>
                    <td style={{ padding: '10px', fontWeight: 700, whiteSpace: 'nowrap' }}>{b.bookingId}</td>
                    <td style={{ padding: '10px', fontWeight: 600 }}>{b.trainingTitle}</td>
                    <td style={{ padding: '10px', whiteSpace: 'nowrap' }}>{b.trainingDate} {b.trainingTime}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>₹{b.amountPaid}</td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{b.bookingStatus}</td>
                    <td style={{ padding: '10px' }}>{b.refundStatus !== 'None' ? `${b.refundStatus} (₹${b.approvedRefundAmount})` : '—'}</td>
                    <td style={{ padding: '10px' }}>
                      <button type="button" onClick={() => setDetailBooking(b)} style={{ padding: '5px 12px', borderRadius: '6px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Full-Payment Booking Confirmation Modal */}
      {bookingSession &&
        createPortal(
          <div onClick={() => setBookingSession(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.7)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: '#ffffff', borderRadius: '14px', maxWidth: '460px', width: '100%', padding: '22px' }}>
              <h3 style={{ margin: '0 0 12px', fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>Confirm Training Booking</h3>
              <div style={{ display: 'grid', gap: '8px', fontSize: '13.5px', color: '#334155', marginBottom: '18px', background: '#f8fafc', padding: '14px', borderRadius: '10px' }}>
                <div><strong>Training:</strong> {bookingSession.title}</div>
                <div><strong>Date & Time:</strong> {bookingSession.date} • {bookingSession.startTime}</div>
                <div><strong>Full Amount Payable:</strong> <strong style={{ color: brandOrange }}>₹{Number(bookingSession.trainingFee).toLocaleString('en-IN')}</strong></div>
                <div><strong>Payment Method:</strong> MB Mitra Wallet (Full Payment)</div>
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setBookingSession(null)} style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
                <button type="button" disabled={isBooking} onClick={handleConfirmBooking} style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: brandOrange, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                  {isBooking ? 'Processing...' : `Pay ₹${bookingSession.trainingFee} & Book`}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Booking Details Modal */}
      {detailBooking &&
        createPortal(
          <div onClick={() => setDetailBooking(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.7)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
            <div onClick={(e) => e.stopPropagation()} style={{ background: '#ffffff', borderRadius: '14px', maxWidth: '520px', width: '100%', padding: '22px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>{detailBooking.bookingId}</h3>
                <button type="button" onClick={() => setDetailBooking(null)} style={{ border: 'none', background: 'transparent', fontSize: '18px', cursor: 'pointer' }}>×</button>
              </div>
              <div style={{ display: 'grid', gap: '8px', fontSize: '13.5px', color: '#334155' }}>
                <div><strong>Training:</strong> {detailBooking.trainingTitle}</div>
                <div><strong>Date & Time:</strong> {detailBooking.trainingDate} {detailBooking.trainingTime}</div>
                <div><strong>Original Amount Paid:</strong> ₹{detailBooking.amountPaid} ({detailBooking.paymentStatus})</div>
                <div><strong>Payment Reference:</strong> {detailBooking.paymentReference}</div>
                <div><strong>Booking Status:</strong> {detailBooking.bookingStatus}</div>
                {detailBooking.meetingLink && (
                  <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#dcfce7', color: '#166534' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <div style={{ wordBreak: 'break-all', flex: 1 }}>
                        <strong>Meeting Link:</strong>{' '}
                        <a
                          href={detailBooking.meetingLink.startsWith('http') ? detailBooking.meetingLink : `https://${detailBooking.meetingLink}`}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: '#15803d', fontWeight: 700, textDecoration: 'underline' }}
                        >
                          {detailBooking.meetingLink}
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(detailBooking.meetingLink);
                          Swal.fire('Copied!', 'Meeting link copied to clipboard.', 'success');
                        }}
                        style={{ padding: '4px 10px', borderRadius: '6px', border: 'none', background: '#15803d', color: '#ffffff', fontWeight: 700, fontSize: '12px', cursor: 'pointer', flexShrink: 0 }}
                      >
                        Copy Link
                      </button>
                    </div>
                    {detailBooking.contactDetails && <div style={{ marginTop: '4px' }}>Contact: {detailBooking.contactDetails}</div>}
                  </div>
                )}
                {detailBooking.refundDecision !== 'None' && (
                  <div style={{ padding: '10px', borderRadius: '8px', background: '#fff7ed', border: '1px solid #fed7aa' }}>
                    <div><strong>Refund Decision:</strong> {detailBooking.refundDecision}</div>
                    <div><strong>Refund Amount:</strong> ₹{detailBooking.approvedRefundAmount} | <strong>Retained:</strong> ₹{detailBooking.retainedAmount}</div>
                    <div><strong>Refund Status:</strong> {detailBooking.refundStatus}</div>
                    {detailBooking.adminRemarks && <div><strong>Admin Remarks:</strong> {detailBooking.adminRemarks}</div>}
                  </div>
                )}
                {detailBooking.certificateUrl && (
                  <div>
                    <strong>Certificate:</strong>{' '}
                    <a href={detailBooking.certificateUrl} target="_blank" rel="noreferrer" style={{ color: brandOrange, fontWeight: 700 }}>Download Certificate</a>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default VideoTrainingView;
