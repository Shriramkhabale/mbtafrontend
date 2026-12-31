import React, { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import { apiFetch, getSessionAuthHeaders } from '../../utils/apiClient';
import { mergePanServiceCards, PAN_SERVICE_CARDS } from '../../utils/panServiceCards';

const readResponse = async response => {
  const data = await response.json();
  if (!response.ok || data.success === false) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }
  return data;
};

const PanServiceCardsManager = () => {
  const [cards, setCards] = useState(PAN_SERVICE_CARDS);
  const [files, setFiles] = useState({});
  const [previews, setPreviews] = useState({});
  const [fileInputVersions, setFileInputVersions] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [savingId, setSavingId] = useState('');
  const [resettingId, setResettingId] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch('/api/pancard/service-cards')
      .then(readResponse)
      .then(data => {
        if (active) setCards(mergePanServiceCards(data.cards));
      })
      .catch(error => {
        if (active) setLoadError(error.message || 'Unable to load saved PAN service cards.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const urls = {};
    Object.entries(files).forEach(([cardId, file]) => {
      if (file) urls[cardId] = URL.createObjectURL(file);
    });
    setPreviews(urls);
    return () => Object.values(urls).forEach(URL.revokeObjectURL);
  }, [files]);

  const updateCard = (cardId, updates) => {
    setCards(current => current.map(card => (
      card.cardId === cardId ? { ...card, ...updates } : card
    )));
  };

  const saveCard = async card => {
    const title = card.title.trim();
    if (!title || title.length > 120) {
      await Swal.fire({ icon: 'warning', title: 'Check the title', text: 'Enter a title of 1 to 120 characters.' });
      return;
    }

    setSavingId(card.cardId);
    try {
      const body = new FormData();
      body.append('title', title);
      if (files[card.cardId]) body.append('image', files[card.cardId]);
      const response = await apiFetch(`/api/pancard/service-cards/${encodeURIComponent(card.cardId)}`, {
        method: 'PUT',
        headers: getSessionAuthHeaders(),
        body
      });
      const data = await readResponse(response);
      const savedCard = mergePanServiceCards([data.card]).find(item => item.cardId === card.cardId);
      updateCard(card.cardId, savedCard);
      setFiles(current => {
        const next = { ...current };
        delete next[card.cardId];
        return next;
      });
      setFileInputVersions(current => ({
        ...current,
        [card.cardId]: (current[card.cardId] || 0) + 1
      }));
      await Swal.fire({ icon: 'success', title: 'Saved', text: `${title} was updated.`, timer: 1400, showConfirmButton: false });
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'Could not save card', text: error.message });
    } finally {
      setSavingId('');
    }
  };

  const resetCard = async card => {
    const confirmation = await Swal.fire({
      icon: 'warning',
      title: 'Restore default card?',
      text: `This restores the default title and image for ${card.title}.`,
      showCancelButton: true,
      confirmButtonText: 'Restore default',
      cancelButtonText: 'Cancel'
    });
    if (!confirmation.isConfirmed) return;

    setResettingId(card.cardId);
    try {
      const response = await apiFetch(`/api/pancard/service-cards/${encodeURIComponent(card.cardId)}`, {
        method: 'DELETE',
        headers: getSessionAuthHeaders()
      });
      await readResponse(response);
      setCards(current => mergePanServiceCards(current.filter(item => item.cardId !== card.cardId)));
      setFiles(current => {
        const next = { ...current };
        delete next[card.cardId];
        return next;
      });
      setFileInputVersions(current => ({
        ...current,
        [card.cardId]: (current[card.cardId] || 0) + 1
      }));
      await Swal.fire({ icon: 'success', title: 'Restored', timer: 1200, showConfirmButton: false });
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'Could not restore card', text: error.message });
    } finally {
      setResettingId('');
    }
  };

  return (
    <section style={{ display: 'grid', gap: 18 }}>
      <header style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '18px 20px' }}>
        <h2 style={{ margin: 0, color: '#0f172a', fontSize: 20 }}>PAN Service Cards</h2>
        <p style={{ margin: '6px 0 0', color: '#64748b', fontSize: 13 }}>
          Edit the titles and images shown on the retailer PAN services page. Uploaded images are stored in Cloudflare R2.
        </p>
      </header>

      {loading && <p style={{ color: '#64748b' }}>Loading saved PAN service cards…</p>}
      {loadError && (
        <div role="alert" style={{ color: '#9a3412', background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 8, padding: 12 }}>
          Saved card settings could not be loaded: {loadError}. Default cards are shown; saving may still be unavailable.
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 14 }}>
        {cards.map(card => {
          const busy = savingId === card.cardId || resettingId === card.cardId;
          const preview = previews[card.cardId] || card.imageUrl;
          return (
            <article key={card.cardId} style={{ display: 'grid', gridTemplateColumns: '96px minmax(0, 1fr)', gap: 14, padding: 14, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12 }}>
              <div style={{ width: 96, height: 76, borderRadius: 8, overflow: 'hidden', background: '#f1f5f9', display: 'grid', placeItems: 'center' }}>
                {preview
                  ? <img src={preview} alt={`${card.title} preview`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : <span style={{ color: '#94a3b8', fontSize: 12 }}>No image</span>}
              </div>
              <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
                <label style={{ display: 'grid', gap: 4, color: '#334155', fontSize: 12, fontWeight: 700 }}>
                  Card title
                  <input
                    value={card.title}
                    maxLength={120}
                    onChange={event => updateCard(card.cardId, { title: event.target.value })}
                    style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, fontSize: 13 }}
                  />
                </label>
                <label style={{ display: 'grid', gap: 4, color: '#334155', fontSize: 12, fontWeight: 700 }}>
                  Image (JPG, PNG, WebP; max 5 MB)
                  <input
                    key={`${card.cardId}-${fileInputVersions[card.cardId] || 0}`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={event => setFiles(current => ({ ...current, [card.cardId]: event.target.files?.[0] || null }))}
                    style={{ width: '100%', fontSize: 11 }}
                  />
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" disabled={busy} onClick={() => saveCard(card)} style={{ border: 0, borderRadius: 7, padding: '8px 12px', color: '#fff', background: busy ? '#94a3b8' : '#ea580c', fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}>
                    {savingId === card.cardId ? 'Saving…' : 'Save'}
                  </button>
                  <button type="button" disabled={busy} onClick={() => resetCard(card)} style={{ border: '1px solid #cbd5e1', borderRadius: 7, padding: '8px 12px', color: '#334155', background: '#fff', fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}>
                    {resettingId === card.cardId ? 'Restoring…' : 'Restore default'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

export default PanServiceCardsManager;
