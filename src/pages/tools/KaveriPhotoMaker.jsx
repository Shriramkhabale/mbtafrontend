import React, { useState, useRef, useEffect, useCallback } from 'react';

const TARGET_W = 2673;
const TARGET_H = 1890;
const MAX_BYTES = 2000000; // Strictly below 2,000,000 bytes (< 2 MB)
const PREVIEW_W = 420;
const PREVIEW_H = Math.round((PREVIEW_W * TARGET_H) / TARGET_W); // 297 px (exact B2 landscape ratio)

const formatBytes = (bytes) => {
  if (!bytes && bytes !== 0) return '-';
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB (${bytes.toLocaleString('en-GB')} bytes)`;
  }
  const mb = (bytes / (1024 * 1024)).toFixed(2);
  return `${mb} MB (${bytes.toLocaleString('en-GB')} bytes)`;
};

// Validate PNG binary signature and IHDR width/height
const validatePngBlob = async (blob) => {
  const buf = await blob.slice(0, 24).arrayBuffer();
  const view = new DataView(buf);
  const isPng =
    view.getUint32(0) === 0x89504e47 &&
    view.getUint32(4) === 0x0d0a1a0a &&
    view.getUint32(12) === 0x49484452; // IHDR
  if (!isPng) return { valid: false, width: 0, height: 0 };
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  return { valid: width === TARGET_W && height === TARGET_H, width, height };
};

// CRC32 lookup table for genuine PNG chunk encoding
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (bytes) => {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
};

const makePngChunk = (type, data) => {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
};

const deflateBytes = async (raw) => {
  const cs = new CompressionStream('deflate');
  const writer = cs.writable.getWriter();
  writer.write(raw);
  writer.close();
  const buf = await new Response(cs.readable).arrayBuffer();
  return new Uint8Array(buf);
};

// Encode genuine 8-bit indexed-palette PNG (colorType = 3)
const encodeIndexedPng = async (rgba, width, height, rBits, gBits, bBits) => {
  const rLevels = 1 << rBits;
  const gLevels = 1 << gBits;
  const bLevels = 1 << bBits;
  const paletteSize = rLevels * gLevels * bLevels; // <= 256

  const plte = new Uint8Array(paletteSize * 3);
  let pIdx = 0;
  for (let r = 0; r < rLevels; r++) {
    const rv = Math.round((r * 255) / (rLevels - 1));
    for (let g = 0; g < gLevels; g++) {
      const gv = Math.round((g * 255) / (gLevels - 1));
      for (let b = 0; b < bLevels; b++) {
        const bv = Math.round((b * 255) / (bLevels - 1));
        plte[pIdx++] = rv;
        plte[pIdx++] = gv;
        plte[pIdx++] = bv;
      }
    }
  }

  const rShift = 8 - rBits;
  const gShift = 8 - gBits;
  const bShift = 8 - bBits;
  const gMul = bLevels;
  const rMul = gLevels * bLevels;

  // Build scanlines with filter type 0 (None)
  const stride = width + 1;
  const raw = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const rowOut = y * stride;
    raw[rowOut] = 0; // filter None
    const rowIn = y * width * 4;
    for (let x = 0; x < width; x++) {
      const i = rowIn + x * 4;
      const ri = rgba[i] >> rShift;
      const gi = rgba[i + 1] >> gShift;
      const bi = rgba[i + 2] >> bShift;
      raw[rowOut + 1 + x] = ri * rMul + gi * gMul + bi;
    }
  }

  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width);
  ihdrView.setUint32(4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 3; // color type: indexed
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = await deflateBytes(raw);
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrChunk = makePngChunk('IHDR', ihdr);
  const plteChunk = makePngChunk('PLTE', plte);
  const idatChunk = makePngChunk('IDAT', compressed);
  const iendChunk = makePngChunk('IEND', new Uint8Array(0));

  return new Blob([sig, ihdrChunk, plteChunk, idatChunk, iendChunk], { type: 'image/png' });
};

const canvasToPngBlob = (canvas) =>
  new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));

const KaveriPhotoMaker = ({ onClose, theme }) => {
  const isDark = theme === 'dark';

  const [sourceUrl, setSourceUrl] = useState(null);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [originalFileInfo, setOriginalFileInfo] = useState({ name: '', size: 0 });

  // Crop state (used for both initial auto-fit and optional Adjust Image)
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [draftZoom, setDraftZoom] = useState(1);
  const [draftOffset, setDraftOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  // Processing & output state
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultUrl, setResultUrl] = useState(null);
  const [resultBlob, setResultBlob] = useState(null);
  const [resultSize, setResultSize] = useState(0);
  const [compressionStatus, setCompressionStatus] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef(null);
  const imgRef = useRef(null);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [sourceUrl, resultUrl]);

  const clampOffset = useCallback((nx, ny, dispW, dispH) => {
    const maxX = Math.max(0, (dispW - PREVIEW_W) / 2);
    const maxY = Math.max(0, (dispH - PREVIEW_H) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny))
    };
  }, []);

  const generateKaveriPng = useCallback(async (imgEl, natW, natH, useZoom, useOffset) => {
    setIsProcessing(true);
    setErrorMsg('');

    try {
      const canvas = document.createElement('canvas');
      canvas.width = TARGET_W;
      canvas.height = TARGET_H;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, TARGET_W, TARGET_H);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const baseScale = Math.max(PREVIEW_W / natW, PREVIEW_H / natH);
      const dispW = natW * baseScale * useZoom;
      const dispH = natH * baseScale * useZoom;
      const ratio = TARGET_W / PREVIEW_W;

      const drawW = dispW * ratio;
      const drawH = dispH * ratio;
      const drawX = (TARGET_W - drawW) / 2 + useOffset.x * ratio;
      const drawY = (TARGET_H - drawH) / 2 + useOffset.y * ratio;

      ctx.drawImage(imgEl, drawX, drawY, drawW, drawH);

      let finalBlob = await canvasToPngBlob(canvas);
      let statusText = 'Lossless PNG (Under 2 MB)';

      if (finalBlob && finalBlob.size >= MAX_BYTES) {
        const originalImageData = ctx.getImageData(0, 0, TARGET_W, TARGET_H);
        // Progressive 8-bit indexed palette levels (256 -> 128 -> 64 -> 32 colors)
        const paletteConfigs = [
          [3, 3, 2], // 256 colors
          [3, 2, 2], // 128 colors
          [2, 2, 2], // 64 colors
          [2, 2, 1]  // 32 colors
        ];
        let compressed = false;

        for (const [rB, gB, bB] of paletteConfigs) {
          const candidate = await encodeIndexedPng(originalImageData.data, TARGET_W, TARGET_H, rB, gB, bB);
          if (candidate && candidate.size < MAX_BYTES) {
            finalBlob = candidate;
            statusText = 'Optimized 8-bit PNG (Under 2 MB)';
            compressed = true;
            break;
          }
        }

        if (!compressed) {
          setErrorMsg(
            'Unable to compress this photograph below 2 MB as a 2673 × 1890 PNG without unacceptable quality loss. Please retry or upload a cleaner photograph.'
          );
          setResultBlob(null);
          setResultSize(0);
          setIsProcessing(false);
          return;
        }
      }

      if (!finalBlob) {
        throw new Error('Failed to generate PNG output.');
      }

      const check = await validatePngBlob(finalBlob);
      if (!check.valid || finalBlob.size >= MAX_BYTES) {
        throw new Error('Generated PNG failed dimension or file size validation.');
      }

      const newUrl = URL.createObjectURL(finalBlob);
      setResultUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return newUrl;
      });
      setResultBlob(finalBlob);
      setResultSize(finalBlob.size);
      setCompressionStatus(statusText);
    } catch (err) {
      setErrorMsg(err.message || 'An error occurred while processing the image.');
      setResultBlob(null);
      setResultSize(0);
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const handleFile = (file) => {
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!validTypes.includes(file.type)) {
      setErrorMsg('Unsupported file format. Please upload a JPG, JPEG, or PNG image.');
      return;
    }

    setErrorMsg('');
    setOriginalFileInfo({
      name: file.name,
      size: file.size
    });
    const url = URL.createObjectURL(file);

    const img = new Image();
    img.onload = () => {
      const natW = img.naturalWidth;
      const natH = img.naturalHeight;
      imgRef.current = img;
      setSourceUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setNaturalSize({ width: natW, height: natH });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setIsAdjusting(false);
      generateKaveriPng(img, natW, natH, 1, { x: 0, y: 0 });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setErrorMsg('Could not read the selected image file.');
    };
    img.src = url;
  };

  const handleOpenAdjust = () => {
    setDraftZoom(zoom);
    setDraftOffset(offset);
    setIsAdjusting(true);
  };

  const handleApplyAdjust = () => {
    setZoom(draftZoom);
    setOffset(draftOffset);
    setIsAdjusting(false);
    if (imgRef.current) {
      generateKaveriPng(imgRef.current, naturalSize.width, naturalSize.height, draftZoom, draftOffset);
    }
  };

  const handleCancelAdjust = () => {
    setIsAdjusting(false);
  };

  const handleReset = () => {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setSourceUrl(null);
    setResultUrl(null);
    setResultBlob(null);
    setResultSize(0);
    setOriginalFileInfo({ name: '', size: 0 });
    setErrorMsg('');
    setIsAdjusting(false);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDownload = () => {
    if (!resultUrl || !resultBlob) return;
    const baseName = (originalFileInfo.name || 'kaveri-photo').replace(/\.[^/.]+$/, '');
    const a = document.createElement('a');
    a.href = resultUrl;
    a.download = `${baseName}-kaveri-2673x1890.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const baseScale =
    naturalSize.width && naturalSize.height
      ? Math.max(PREVIEW_W / naturalSize.width, PREVIEW_H / naturalSize.height)
      : 1;
  const dispW = naturalSize.width * baseScale * draftZoom;
  const dispH = naturalSize.height * baseScale * draftZoom;

  const handlePointerDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: draftOffset.x,
      oy: draftOffset.y
    };
  };

  const handlePointerMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setDraftOffset(clampOffset(dragStartRef.current.ox + dx, dragStartRef.current.oy + dy, dispW, dispH));
  };

  const handlePointerUp = () => setIsDragging(false);

  // MB Travels Design Tokens
  const brandOrange = '#ea580c';
  const brandOrangeSoft = isDark ? 'rgba(234, 88, 12, 0.14)' : '#fff7ed';
  const pageBg = isDark ? '#0f172a' : '#fafaf9';
  const cardBg = isDark ? '#1e293b' : '#ffffff';
  const surfaceBg = isDark ? '#0f172a' : '#f8fafc';
  const borderCol = isDark ? '#334155' : '#e2e8f0';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#cbd5e1' : '#334155';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const cardShadow = isDark ? '0 4px 20px rgba(0,0,0,0.35)' : '0 4px 20px rgba(15, 23, 42, 0.06)';

  return (
    <div
      style={{
        background: pageBg,
        borderRadius: '16px',
        padding: '24px',
        maxWidth: '1120px',
        margin: '0 auto',
        border: `1px solid ${borderCol}`
      }}
    >
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
          marginBottom: '20px',
          paddingBottom: '18px',
          borderBottom: `1px solid ${borderCol}`
        }}
      >
        <div style={{ flex: '1 1 420px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <span
              style={{
                width: '10px',
                height: '24px',
                borderRadius: '4px',
                background: brandOrange,
                display: 'inline-block'
              }}
            />
            <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: textPrimary, letterSpacing: '-0.01em' }}>
              Kaveri Size Photo Maker
            </h2>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: '14px', color: textMuted, lineHeight: 1.5 }}>
            Upload your photograph and automatically prepare it for Kaveri marriage certificate applications.
          </p>

          {/* Compact Specification Indicators */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {['B2 Landscape', '2673 × 1890 px', 'PNG', 'Under 2 MB'].map((spec) => (
              <span
                key={spec}
                style={{
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 700,
                  background: brandOrangeSoft,
                  color: brandOrange,
                  border: `1px solid ${isDark ? 'rgba(234,88,12,0.3)' : '#fed7aa'}`
                }}
              >
                {spec}
              </span>
            ))}
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '9px 16px',
              borderRadius: '8px',
              border: `1px solid ${borderCol}`,
              background: cardBg,
              color: textPrimary,
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            ← Back to Tools
          </button>
        )}
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div
          style={{
            padding: '14px 16px',
            borderRadius: '10px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            fontSize: '13.5px',
            fontWeight: 600,
            marginBottom: '18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <span>{errorMsg}</span>
          {sourceUrl && (
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => imgRef.current && generateKaveriPng(imgRef.current, naturalSize.width, naturalSize.height, zoom, offset)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  background: '#b91c1c',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                Retry
              </button>
              <button
                type="button"
                onClick={handleReset}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid #fca5a5',
                  background: '#ffffff',
                  color: '#b91c1c',
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                Upload Another Photo
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEP 1: Upload Area (Before Upload) */}
      {!sourceUrl && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleFile(file);
          }}
          onClick={() => fileInputRef.current?.click()}
          style={{
            background: isDragOver ? brandOrangeSoft : cardBg,
            border: `2px dashed ${isDragOver ? brandOrange : borderCol}`,
            borderRadius: '14px',
            padding: '56px 24px',
            textAlign: 'center',
            cursor: 'pointer',
            boxShadow: cardShadow,
            transition: 'all 0.2s ease'
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png"
            style={{ display: 'none' }}
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <div
            style={{
              width: '56px',
              height: '56px',
              margin: '0 auto 14px',
              borderRadius: '14px',
              background: brandOrangeSoft,
              color: brandOrange,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '26px'
            }}
          >
            📷
          </div>
          <h3 style={{ margin: '0 0 6px', fontSize: '17px', fontWeight: 700, color: textPrimary }}>
            Drag & drop your photograph here
          </h3>
          <p style={{ margin: '0 0 18px', fontSize: '13.5px', color: textMuted }}>
            Your photo will be automatically cropped to B2 landscape (2673 × 1890 px), converted to PNG, and compressed under 2 MB.
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            style={{
              padding: '11px 24px',
              borderRadius: '8px',
              border: 'none',
              background: brandOrange,
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '14px',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(234, 88, 12, 0.28)'
            }}
          >
            Browse Photo
          </button>
          <div style={{ marginTop: '14px', fontSize: '12px', color: textMuted, fontWeight: 500 }}>
            Supported formats: JPG, JPEG, PNG
          </div>
        </div>
      )}

      {/* Processing Indicator */}
      {isProcessing && (
        <div
          style={{
            background: cardBg,
            border: `1px solid ${borderCol}`,
            borderRadius: '14px',
            padding: '48px 24px',
            textAlign: 'center',
            boxShadow: cardShadow
          }}
        >
          <div style={{ fontSize: '17px', fontWeight: 700, color: textPrimary, marginBottom: '6px' }}>
            Preparing your Kaveri B2 photograph...
          </div>
          <div style={{ fontSize: '13.5px', color: textMuted }}>
            Resizing to 2673 × 1890 px, converting to PNG, and optimizing below 2 MB.
          </div>
        </div>
      )}

      {/* Optional Crop Adjustment Workspace */}
      {sourceUrl && isAdjusting && !isProcessing && (
        <div
          style={{
            background: cardBg,
            border: `1px solid ${borderCol}`,
            borderRadius: '14px',
            padding: '24px',
            boxShadow: cardShadow
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '16px' }}>
            <h3 style={{ margin: '0 0 4px', fontSize: '17px', fontWeight: 700, color: textPrimary }}>
              Adjust Image Crop
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: textMuted }}>
              Drag the photograph to reposition within the B2 landscape frame (2673 × 1890 px) or adjust zoom.
            </p>
          </div>

          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            style={{
              width: '100%',
              maxWidth: `${PREVIEW_W}px`,
              aspectRatio: `${PREVIEW_W} / ${PREVIEW_H}`,
              margin: '0 auto 16px',
              position: 'relative',
              overflow: 'hidden',
              borderRadius: '10px',
              border: `2px solid ${brandOrange}`,
              background: '#0f172a',
              cursor: isDragging ? 'grabbing' : 'grab',
              touchAction: 'none',
              userSelect: 'none'
            }}
          >
            <img
              src={sourceUrl}
              alt="Adjust crop"
              draggable={false}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: `${dispW}px`,
                height: `${dispH}px`,
                maxWidth: 'none',
                maxHeight: 'none',
                transform: `translate(calc(-50% + ${draftOffset.x}px), calc(-50% + ${draftOffset.y}px))`,
                pointerEvents: 'none'
              }}
            />
          </div>

          <div style={{ maxWidth: '360px', margin: '0 auto 20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 600, color: textSecondary }}>Zoom</span>
            <input
              type="range"
              min="1"
              max="3"
              step="0.02"
              value={draftZoom}
              onChange={(e) => {
                const nz = parseFloat(e.target.value);
                setDraftZoom(nz);
                const nw = naturalSize.width * baseScale * nz;
                const nh = naturalSize.height * baseScale * nz;
                setDraftOffset((prev) => clampOffset(prev.x, prev.y, nw, nh));
              }}
              style={{ flex: 1, accentColor: brandOrange }}
            />
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: textPrimary, minWidth: '42px', textAlign: 'right' }}>
              {draftZoom.toFixed(2)}×
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleApplyAdjust}
              style={{
                padding: '10px 22px',
                borderRadius: '8px',
                border: 'none',
                background: brandOrange,
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '13.5px',
                cursor: 'pointer'
              }}
            >
              Apply Adjustment
            </button>
            <button
              type="button"
              onClick={handleCancelAdjust}
              style={{
                padding: '10px 22px',
                borderRadius: '8px',
                border: `1px solid ${borderCol}`,
                background: cardBg,
                color: textPrimary,
                fontWeight: 600,
                fontSize: '13.5px',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Output Preview & Download */}
      {sourceUrl && !isAdjusting && !isProcessing && resultUrl && (
        <div
          style={{
            background: cardBg,
            border: `1px solid ${borderCol}`,
            borderRadius: '14px',
            padding: '24px',
            boxShadow: cardShadow
          }}
        >
          {/* Original File Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
              padding: '10px 14px',
              borderRadius: '8px',
              background: surfaceBg,
              border: `1px solid ${borderCol}`,
              marginBottom: '20px',
              fontSize: '12.5px',
              color: textSecondary
            }}
          >
            <span>
              <strong>Original File:</strong> {originalFileInfo.name}
            </span>
            <span>
              <strong>Source:</strong> {naturalSize.width} × {naturalSize.height} px • {formatBytes(originalFileInfo.size)}
            </span>
          </div>

          {/* Balanced Two-Column Layout */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '24px',
              alignItems: 'center'
            }}
          >
            {/* Left: Large Final Preview */}
            <div
              style={{
                background: surfaceBg,
                border: `1px solid ${borderCol}`,
                borderRadius: '12px',
                padding: '14px',
                textAlign: 'center'
              }}
            >
              <img
                src={resultUrl}
                alt="Kaveri B2 Output Preview"
                style={{
                  width: '100%',
                  maxWidth: '460px',
                  aspectRatio: '2673 / 1890',
                  objectFit: 'contain',
                  borderRadius: '8px',
                  display: 'block',
                  margin: '0 auto'
                }}
              />
            </div>

            {/* Right: Verified Specs & Actions */}
            <div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '5px 12px',
                  borderRadius: '999px',
                  background: '#dcfce7',
                  color: '#166534',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  marginBottom: '16px'
                }}
              >
                ✓ Validated & Ready for Kaveri Upload
              </div>

              <div
                style={{
                  background: surfaceBg,
                  border: `1px solid ${borderCol}`,
                  borderRadius: '10px',
                  padding: '14px 16px',
                  display: 'grid',
                  gap: '10px',
                  marginBottom: '20px',
                  fontSize: '13.5px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: `1px solid ${borderCol}`, paddingBottom: '8px' }}>
                  <span style={{ color: textMuted }}>Resolution</span>
                  <strong style={{ color: textPrimary }}>2673 × 1890 px</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: `1px solid ${borderCol}`, paddingBottom: '8px' }}>
                  <span style={{ color: textMuted }}>File Format</span>
                  <strong style={{ color: textPrimary }}>PNG</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: `1px solid ${borderCol}`, paddingBottom: '8px' }}>
                  <span style={{ color: textMuted }}>Actual File Size</span>
                  <strong style={{ color: '#16a34a' }}>{formatBytes(resultSize)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: textMuted }}>Validation Status</span>
                  <strong style={{ color: textPrimary }}>{compressionStatus}</strong>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button
                  type="button"
                  onClick={handleDownload}
                  style={{
                    width: '100%',
                    padding: '13px 18px',
                    borderRadius: '10px',
                    border: 'none',
                    background: brandOrange,
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '14.5px',
                    cursor: 'pointer',
                    boxShadow: '0 2px 10px rgba(234, 88, 12, 0.28)'
                  }}
                >
                  DOWNLOAD KAVERI PHOTO
                </button>

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleOpenAdjust}
                    style={{
                      flex: '1 1 130px',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      border: `1px solid ${borderCol}`,
                      background: cardBg,
                      color: textPrimary,
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: 'pointer'
                    }}
                  >
                    Adjust Image
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    style={{
                      flex: '1 1 150px',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      border: `1px solid ${borderCol}`,
                      background: cardBg,
                      color: textPrimary,
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: 'pointer'
                    }}
                  >
                    UPLOAD ANOTHER PHOTO
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default KaveriPhotoMaker;
