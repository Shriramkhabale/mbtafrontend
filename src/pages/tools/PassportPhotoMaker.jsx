import React, { useState, useRef, useEffect } from 'react';
import { jsPDF } from 'jspdf';

const API_URL = process.env.REACT_APP_API_URL || '';

const BG_PRESETS = [
  { name: 'White', color: '#ffffff' },
  { name: 'Light Blue', color: '#bae6fd' },
  { name: 'Blue', color: '#2563eb' },
  { name: 'Light Grey', color: '#e2e8f0' },
  { name: 'Grey', color: '#94a3b8' },
  { name: 'Red', color: '#dc2626' },
  { name: 'Black', color: '#0f172a' }
];

const PRESETS = {
  print: {
    id: 'print',
    label: 'Standard Print Photo',
    subtitle: '35 × 45 mm • 300 DPI (413 × 531 px)',
    width: 413,
    height: 531,
    dpi: 300
  },
  digital: {
    id: 'digital',
    label: 'Digital Passport Photo',
    subtitle: 'ICAO Compliant • 630 × 810 px (JPG)',
    width: 630,
    height: 810,
    dpi: 300
  }
};

const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
};

const embed300DpiJpeg = async (blob) => {
  const buf = new Uint8Array(await blob.arrayBuffer());
  // JFIF APP0 marker: FF E0 <lenH> <lenL> 'J' 'F' 'I' 'F' 00 <verH> <verL> <units> <xH> <xL> <yH> <yL>
  if (buf.length > 18 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff && buf[3] === 0xe0) {
    buf[13] = 1; // units = dots per inch
    buf[14] = (300 >> 8) & 0xff;
    buf[15] = 300 & 0xff;
    buf[16] = (300 >> 8) & 0xff;
    buf[17] = 300 & 0xff;
  }
  return new Blob([buf], { type: 'image/jpeg' });
};

const PassportPhotoMaker = ({ onClose, theme = 'light' }) => {
  const isDark = theme === 'dark';
  const [step, setStep] = useState(1);
  const [presetId, setPresetId] = useState('print');
  const [imageFile, setImageFile] = useState(null);
  const [imageUrl, setImageUrl] = useState('');
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });

  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [grayscale, setGrayscale] = useState(false);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [cutoutUrl, setCutoutUrl] = useState('');
  const [isRemovingBg, setIsRemovingBg] = useState(false);

  const [error, setError] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [output, setOutput] = useState(null);
  const [showPrintSheet, setShowPrintSheet] = useState(false);
  const [sheetCopies, setSheetCopies] = useState(8);
  const [copies4x6, setCopies4x6] = useState(8);

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      if (cutoutUrl) URL.revokeObjectURL(cutoutUrl);
      if (output?.jpgUrl) URL.revokeObjectURL(output.jpgUrl);
      if (output?.pngUrl) URL.revokeObjectURL(output.pngUrl);
    };
  }, [imageUrl, output]);

  const handleFileChange = (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const ext = file.name.toLowerCase().split('.').pop();
    if (!validTypes.includes(file.type) && !['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
      setError('Unsupported file format. Please upload JPG, JPEG, PNG, or WEBP.');
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      if (cutoutUrl) URL.revokeObjectURL(cutoutUrl);
      setImageFile(file);
      setImageUrl(url);
      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setOutput(null);
      setStep(1);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError('Invalid or corrupted image file.');
    };
    img.src = url;
  };

  const resetCrop = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const PREVIEW_W = 280;
  const PREVIEW_H = 360;
  const baseScale = naturalSize.width && naturalSize.height
    ? Math.max(PREVIEW_W / naturalSize.width, PREVIEW_H / naturalSize.height)
    : 1;
  const dispW = naturalSize.width * baseScale * zoom;
  const dispH = naturalSize.height * baseScale * zoom;
  const clampOffset = (nx, ny, w = dispW, h = dispH) => {
    const maxX = Math.max(0, (w - PREVIEW_W) / 2);
    const maxY = Math.max(0, (h - PREVIEW_H) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny))
    };
  };

  const handlePointerDown = (e) => {
    if (!imageUrl) return;
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y
    };
  };

  const handlePointerMove = (e) => {
    if (!isDragging) return;
    const nextX = dragStartRef.current.origX + (e.clientX - dragStartRef.current.x);
    const nextY = dragStartRef.current.origY + (e.clientY - dragStartRef.current.y);
    setOffset(clampOffset(nextX, nextY));
  };

  const handlePointerUp = () => setIsDragging(false);

  const handleSelectBgColor = async (color) => {
    setBgColor(color);
    if (cutoutUrl || !imageFile || isRemovingBg) return;
    setIsRemovingBg(true);
    setError('');
    try {
      const userObj = JSON.parse(localStorage.getItem('user') || '{}');
      const currentUserId = localStorage.getItem('currentUser') || userObj?.userId || '';
      const token =
        localStorage.getItem('sessionToken') ||
        localStorage.getItem('token') ||
        localStorage.getItem('authToken') ||
        userObj?.sessionToken ||
        '';
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(imageFile);
      });
      const res = await fetch(`${API_URL}/api/tools/passport-bg-remove`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(currentUserId ? { 'x-user-id': currentUserId } : {})
        },
        body: JSON.stringify({ fileData: dataUrl, bgColor: 'transparent' })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Background separation failed.');
      const resultSrc =
        json.data?.result_url ||
        json.data?.image_url ||
        json.data?.url ||
        json.data?.outputUrl ||
        json.data?.downloadUrl ||
        json.data?.processedImage ||
        json.data?.fileUrl ||
        json.data?.output_url ||
        json.data?.image ||
        json.result_url ||
        json.outputUrl ||
        json.downloadUrl ||
        (typeof json.data === 'string' ? json.data : '');
      if (!resultSrc) throw new Error('No cutout image returned.');
      setCutoutUrl(resultSrc.startsWith('http') || resultSrc.startsWith('data:') ? resultSrc : `${API_URL}${resultSrc}`);
    } catch (err) {
      setError(err.message || 'Could not separate background.');
    } finally {
      setIsRemovingBg(false);
    }
  };

  const handleDownload4x6Sheet = async (fmt) => {
    if (!output?.jpgUrl) return;
    const sheetW = 1800; // 6 inches * 300 DPI
    const sheetH = 1200; // 4 inches * 300 DPI
    const photoW = 413;  // 35 mm * 300 DPI / 25.4
    const photoH = 531;  // 45 mm * 300 DPI / 25.4
    const cols = 4;
    const rows = 2;
    const gapX = Math.floor((sheetW - cols * photoW) / (cols + 1));
    const gapY = Math.floor((sheetH - rows * photoH) / (rows + 1));

    const totalCopies = Math.max(1, Number(copies4x6) || 8);
    const perPage = cols * rows; // 8 per 4x6 sheet
    const totalPages = Math.ceil(totalCopies / perPage);

    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = output.jpgUrl;
    });

    const renderPageCanvas = (countOnPage) => {
      const cnv = document.createElement('canvas');
      cnv.width = sheetW;
      cnv.height = sheetH;
      const c = cnv.getContext('2d');
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, sheetW, sheetH);
      let drawn = 0;
      for (let r = 0; r < rows && drawn < countOnPage; r++) {
        for (let col = 0; col < cols && drawn < countOnPage; col++) {
          const x = gapX + col * (photoW + gapX);
          const y = gapY + r * (photoH + gapY);
          c.drawImage(img, x, y, photoW, photoH);
          c.strokeStyle = '#cbd5e1';
          c.lineWidth = 1;
          c.strokeRect(x, y, photoW, photoH);
          drawn++;
        }
      }
      return cnv;
    };

    if (fmt === 'PDF') {
      const pdf = new jsPDF('l', 'in', [6, 4]);
      for (let p = 0; p < totalPages; p++) {
        if (p > 0) pdf.addPage([6, 4], 'l');
        const countOnPage = Math.min(perPage, totalCopies - p * perPage);
        const pageCanvas = renderPageCanvas(countOnPage);
        pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.96), 'JPEG', 0, 0, 6, 4);
      }
      pdf.save('passport-4x6-print-sheet.pdf');
    } else {
      const canvas = document.createElement('canvas');
      canvas.width = sheetW;
      canvas.height = sheetH * totalPages;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (let p = 0; p < totalPages; p++) {
        const countOnPage = Math.min(perPage, totalCopies - p * perPage);
        const pageCanvas = renderPageCanvas(countOnPage);
        ctx.drawImage(pageCanvas, 0, p * sheetH);
      }
      const rawBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.96));
      const dpiBlob = await embed300DpiJpeg(rawBlob);
      const dpiUrl = URL.createObjectURL(dpiBlob);
      const a = document.createElement('a');
      a.href = dpiUrl;
      a.download = 'passport-4x6-print-sheet-300dpi.jpg';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(dpiUrl), 5000);
    }
  };

  const handleGenerate = async () => {
    setError('');
    if (!imageUrl || !naturalSize.width) {
      setError('Please upload a valid photograph first.');
      return;
    }
    const preset = PRESETS[presetId];
    setIsGenerating(true);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to load image for processing.'));
        el.src = cutoutUrl || imageUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = preset.width;
      canvas.height = preset.height;
      const ctx = canvas.getContext('2d');

      // Selected background color
      ctx.fillStyle = bgColor || '#ffffff';
      ctx.fillRect(0, 0, preset.width, preset.height);

      // Apply adjustments (Digital preset keeps natural colour without grayscale)
      const useGrayscale = presetId === 'print' && grayscale;
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) ${useGrayscale ? 'grayscale(100%)' : ''}`.trim();

      const previewW = 280;
      const previewH = 360;
      const baseScale = Math.max(previewW / img.naturalWidth, previewH / img.naturalHeight);
      const scaleToOutput = preset.width / previewW;
      const drawW = img.naturalWidth * baseScale * zoom * scaleToOutput;
      const drawH = img.naturalHeight * baseScale * zoom * scaleToOutput;
      const drawX = (preset.width - drawW) / 2 + offset.x * scaleToOutput;
      const drawY = (preset.height - drawH) / 2 + offset.y * scaleToOutput;

      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      const rawJpgBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95));
      const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!rawJpgBlob || !pngBlob) {
        throw new Error('Image generation failed.');
      }
      const jpgBlob = await embed300DpiJpeg(rawJpgBlob);

      if (output?.jpgUrl) URL.revokeObjectURL(output.jpgUrl);
      if (output?.pngUrl) URL.revokeObjectURL(output.pngUrl);

      setOutput({
        jpgUrl: URL.createObjectURL(jpgBlob),
        pngUrl: URL.createObjectURL(pngBlob),
        jpgSize: jpgBlob.size,
        pngSize: pngBlob.size,
        width: preset.width,
        height: preset.height,
        presetLabel: preset.label,
        dpi: preset.dpi
      });
      setStep(2);
    } catch (err) {
      setError(err.message || 'Failed to generate passport photo.');
    } finally {
      setIsGenerating(false);
    }
  };

  const cardBg = isDark ? '#1e293b' : '#ffffff';
  const textColor = isDark ? '#f8fafc' : '#0f172a';
  const subTextColor = isDark ? '#94a3b8' : '#475569';
  const borderColor = isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0';

  return (
    <div style={{ padding: '20px', maxWidth: '960px', margin: '0 auto', color: textColor }}>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .passport-a4-print-sheet, .passport-a4-print-sheet * { visibility: visible !important; }
          .passport-a4-print-sheet {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 210mm !important;
            min-height: 297mm !important;
            margin: 0 !important;
            padding: 12mm !important;
            background: #ffffff !important;
            box-shadow: none !important;
          }
          @page { size: A4; margin: 0; }
        }
      `}</style>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '21px', fontWeight: 800 }}>Passport Size Photo Maker</h2>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: subTextColor }}>
            Official Indian Passport Seva Specifications (35×45 mm Print &amp; 630×810 px Digital)
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{ padding: '8px 16px', borderRadius: '8px', border: `1px solid ${borderColor}`, background: cardBg, color: textColor, fontWeight: 600, cursor: 'pointer' }}
        >
          ← Back to Tools
        </button>
      </div>

      {step === 1 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
          <div style={{ background: cardBg, border: `1px solid ${borderColor}`, borderRadius: '14px', padding: '18px' }}>
            <div style={{ marginBottom: '14px', padding: '14px', borderRadius: '10px', border: '1.5px dashed #fb923c', background: isDark ? 'rgba(249,115,22,0.06)' : '#fff7ed', textAlign: 'center' }}>
              <label style={{ display: 'block', fontWeight: 700, fontSize: '13.5px', color: '#ea580c', marginBottom: '8px' }}>
                Upload Photo (JPG, JPEG, PNG, WEBP)
              </label>
              <input type="file" accept="image/jpeg,image/jpg,image/png,image/webp" onChange={handleFileChange} />
              {imageFile && (
                <div style={{ marginTop: '8px', fontSize: '12px', color: subTextColor }}>
                  {imageFile.name} • {formatBytes(imageFile.size)} ({naturalSize.width}×{naturalSize.height} px)
                </div>
              )}
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '8px' }}>Output Preset</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {Object.values(PRESETS).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPresetId(p.id)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: presetId === p.id ? '2px solid #ea580c' : `1px solid ${borderColor}`,
                      background: presetId === p.id ? (isDark ? 'rgba(234,88,12,0.16)' : '#fff7ed') : cardBg,
                      color: textColor,
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '13.5px' }}>{p.label}</div>
                    <div style={{ fontSize: '12px', color: subTextColor }}>{p.subtitle}</div>
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600 }}>Zoom ({zoom.toFixed(2)}x)</label>
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => {
                    const nextZoom = Number(e.target.value);
                    setZoom(nextZoom);
                    setOffset((prev) => clampOffset(prev.x, prev.y, naturalSize.width * baseScale * nextZoom, naturalSize.height * baseScale * nextZoom));
                  }}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600 }}>Brightness ({brightness}%)</label>
                <input type="range" min="60" max="140" value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600 }}>Contrast ({contrast}%)</label>
                <input type="range" min="60" max="140" value={contrast} onChange={(e) => setContrast(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600 }}>Saturation ({saturation}%)</label>
                <input type="range" min="50" max="150" value={saturation} onChange={(e) => setSaturation(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
              {presetId === 'print' && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
                  <input type="checkbox" checked={grayscale} onChange={(e) => setGrayscale(e.target.checked)} />
                  Grayscale Preview
                </label>
              )}
            </div>

            {error && (
              <div style={{ color: '#dc2626', fontSize: '13px', fontWeight: 600, marginBottom: '12px', padding: '8px 12px', background: '#fef2f2', borderRadius: '8px' }}>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={resetCrop}
                style={{ padding: '10px 14px', borderRadius: '8px', border: `1px solid ${borderColor}`, background: cardBg, color: textColor, fontWeight: 600, cursor: 'pointer' }}
              >
                Reset Crop
              </button>
              {/* Background Settings */}
              <div style={{ marginTop: '14px', padding: '12px', borderRadius: '10px', border: `1px solid ${borderColor}`, background: isDark ? '#0f172a' : '#f8fafc' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '13px', color: textColor }}>Background Settings</strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {isRemovingBg && <span style={{ fontSize: '11.5px', color: '#ea580c', fontWeight: 600 }}>Removing background...</span>}
                    {cutoutUrl ? (
                      <button
                        type="button"
                        onClick={() => { URL.revokeObjectURL(cutoutUrl); setCutoutUrl(''); }}
                        style={{ padding: '4px 10px', borderRadius: '6px', border: `1px solid ${borderColor}`, background: '#ffffff', color: '#0f172a', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Restore Original
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isRemovingBg}
                        onClick={() => handleSelectBgColor(bgColor)}
                        style={{ padding: '4px 10px', borderRadius: '6px', border: 'none', background: '#ea580c', color: '#ffffff', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        {isRemovingBg ? 'Removing...' : 'Remove Background'}
                      </button>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {BG_PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      title={p.name}
                      onClick={() => handleSelectBgColor(p.color)}
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        background: p.color,
                        border: bgColor === p.color ? '3px solid #ea580c' : '1px solid #cbd5e1',
                        cursor: 'pointer',
                        boxShadow: bgColor === p.color ? '0 0 0 2px #fff inset' : 'none'
                      }}
                    />
                  ))}
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 600, color: textColor, cursor: 'pointer', marginLeft: '4px' }}>
                    <span>Custom:</span>
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => handleSelectBgColor(e.target.value)}
                      style={{ width: '28px', height: '28px', border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}
                    />
                  </label>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={!imageUrl || isGenerating}
                style={{ flex: 1, padding: '10px 18px', borderRadius: '8px', border: 'none', background: '#ea580c', color: '#ffffff', fontWeight: 700, cursor: imageUrl ? 'pointer' : 'not-allowed', opacity: imageUrl ? 1 : 0.6 }}
              >
                {isGenerating ? 'Generating...' : 'Generate Output →'}
              </button>
            </div>
          </div>

          <div style={{ background: cardBg, border: `1px solid ${borderColor}`, borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '10px' }}>7:9 Crop Workspace (Drag to Reposition)</div>
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              style={{
                width: '280px',
                height: '360px',
                background: bgColor,
                border: '2px solid #ea580c',
                borderRadius: '6px',
                overflow: 'hidden',
                position: 'relative',
                cursor: imageUrl ? (isDragging ? 'grabbing' : 'grab') : 'default',
                userSelect: 'none',
                touchAction: 'none'
              }}
            >
              {imageUrl ? (
                <img
                  src={cutoutUrl || imageUrl}
                  alt="Crop preview"
                  draggable={false}
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: `${dispW}px`,
                    height: `${dispH}px`,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                    filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) ${presetId === 'print' && grayscale ? 'grayscale(100%)' : ''}`
                  }}
                />
              ) : (
                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '13px', padding: '20px', textAlign: 'center' }}>
                  Upload a photo to position inside the 7:9 passport frame
                </div>
              )}
              <div style={{ position: 'absolute', inset: '12% 16%', border: '1px dashed rgba(234,88,12,0.55)', borderRadius: '50% 50% 40% 40%', pointerEvents: 'none' }} />
            </div>
            <p style={{ fontSize: '11.5px', color: subTextColor, marginTop: '12px', textAlign: 'center', maxWidth: '300px' }}>
              White background recommended. Applicants must follow applicable Passport Seva / Indian Mission photo instructions.
            </p>
          </div>
        </div>
      ) : (
        <div style={{ background: cardBg, border: `1px solid ${borderColor}`, borderRadius: '14px', padding: '22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>{output?.presetLabel}</h3>
              <div style={{ fontSize: '13px', color: subTextColor }}>
                {output?.width} × {output?.height} px • {output?.dpi} DPI • JPG: {formatBytes(output?.jpgSize)} | PNG: {formatBytes(output?.pngSize)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => { setStep(1); setShowPrintSheet(false); }}
              style={{ padding: '8px 14px', borderRadius: '8px', border: `1px solid ${borderColor}`, background: cardBg, color: textColor, fontWeight: 600, cursor: 'pointer' }}
            >
              ← Back to Editor
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
            <img
              src={output?.jpgUrl}
              alt="Generated passport output"
              style={{ maxWidth: '260px', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#ffffff' }}
            />

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
              {presetId === 'print' && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowPrintSheet((v) => !v)}
                    style={{ padding: '10px 18px', borderRadius: '8px', border: '1px solid #2563eb', background: '#2563eb', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}
                  >
                    🖨️ {showPrintSheet ? 'Hide A4 Print Sheet' : 'A4 Print Sheet (35×45 mm)'}
                  </button>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 700, color: '#0f172a', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '6px 10px' }}>
                    4×6 Copies:
                    <input
                      type="number"
                      min="1"
                      max="200"
                      value={copies4x6}
                      onChange={(e) => setCopies4x6(Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
                      style={{ width: '56px', padding: '3px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: 700, textAlign: 'center' }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleDownload4x6Sheet('JPG')}
                    style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
                  >
                    🖼️ 4×6 Sheet (JPG)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload4x6Sheet('PDF')}
                    style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
                  >
                    📄 4×6 Sheet (PDF)
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await fetch(output?.pngUrl);
                    const blob = await res.blob();
                    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
                    alert('Photo copied to clipboard!');
                  } catch {
                    alert('Copy failed. Please use Download instead.');
                  }
                }}
                style={{ padding: '10px 16px', borderRadius: '8px', border: '1px solid #0f172a', background: '#0f172a', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}
              >
                📋 Copy Photo
              </button>
              <a
                href={output?.jpgUrl}
                download={`passport_${output?.width}x${output?.height}.jpg`}
                style={{ padding: '10px 18px', borderRadius: '8px', background: '#ea580c', color: '#ffffff', fontWeight: 700, textDecoration: 'none' }}
              >
                ⬇ Download JPG ({output?.width}×{output?.height})
              </a>
              <a
                href={output?.pngUrl}
                download={`passport_${output?.width}x${output?.height}.png`}
                style={{ padding: '10px 18px', borderRadius: '8px', background: '#16a34a', color: '#ffffff', fontWeight: 700, textDecoration: 'none' }}
              >
                ⬇ Download PNG
              </a>
            </div>

            {showPrintSheet && presetId === 'print' && (
              <div style={{ width: '100%', marginTop: '12px', borderTop: `1px solid ${borderColor}`, paddingTop: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginBottom: '12px', flexWrap: 'wrap' }}>
                  <label style={{ fontSize: '13px', fontWeight: 600 }}>
                    Copies:
                    <select value={sheetCopies} onChange={(e) => setSheetCopies(Number(e.target.value))} style={{ marginLeft: '8px', padding: '5px 10px', borderRadius: '6px' }}>
                      <option value={4}>4</option>
                      <option value={8}>8</option>
                      <option value={12}>12</option>
                      <option value={16}>16</option>
                      <option value={20}>20</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#0f172a', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Print A4 Sheet (100% Scale)
                  </button>
                </div>
                <div
                  className="passport-a4-print-sheet"
                  style={{
                    width: '210mm',
                    maxWidth: '100%',
                    margin: '0 auto',
                    padding: '10mm',
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 35mm)',
                    gap: '6mm',
                    justifyContent: 'center'
                  }}
                >
                  {Array.from({ length: sheetCopies }).map((_, i) => (
                    <img
                      key={i}
                      src={output?.pngUrl || output?.jpgUrl}
                      alt={`Passport copy ${i + 1}`}
                      style={{ width: '35mm', height: '45mm', objectFit: 'cover', border: '0.2mm solid #cbd5e1', display: 'block' }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PassportPhotoMaker;
