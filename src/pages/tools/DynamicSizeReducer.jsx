import React, { useState } from 'react';
import { PDFDocument, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';
import { API_URL } from '../../utils/apiClient';

const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const val = (bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : i === 1 ? 1 : 2);
  return `${val} ${sizes[i]}`;
};

const toBytes = (value, unit) => {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return unit === 'MB' ? Math.round(num * 1024 * 1024) : Math.round(num * 1024);
};

const compressImageToTarget = async (file, targetBytes) => {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid or corrupted image file.'));
    image.src = dataUrl;
  });

  const outputMime = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  const outputExt = outputMime === 'image/webp' ? '.webp' : '.jpg';
  const baseName = file.name.replace(/\.[^.]+$/, '');

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  let bestBlob = null;

  for (let scaleStep = 0; scaleStep < 8; scaleStep++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let low = 0.1;
    let high = 0.92;
    for (let i = 0; i < 7; i++) {
      const mid = (low + high) / 2;
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, outputMime, mid));
      if (!blob) break;
      if (!bestBlob || blob.size < bestBlob.size) {
        bestBlob = blob;
      }
      if (blob.size <= targetBytes) {
        bestBlob = blob;
        low = mid;
      } else {
        high = mid;
      }
    }

    if (bestBlob && bestBlob.size <= targetBytes) {
      break;
    }
    width *= 0.8;
    height *= 0.8;
  }

  if (!bestBlob) {
    throw new Error('Could not compress image.');
  }

  return {
    blob: bestBlob,
    fileName: `${baseName}_reduced${outputExt}`,
    size: bestBlob.size,
    reachedTarget: bestBlob.size <= targetBytes
  };
};

const recompressJpegBytes = async (jpegBytes, quality, scale) => {
  const blob = new Blob([jpegBytes], { type: 'image/jpeg' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const outBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!outBlob) return null;
    return {
      bytes: new Uint8Array(await outBlob.arrayBuffer()),
      width: canvas.width,
      height: canvas.height
    };
  } finally {
    URL.revokeObjectURL(url);
  }
};

const buildCompressedPdfBlob = async (arrayBuffer, quality, scale) => {
  const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  pdfDoc.setTitle('');
  pdfDoc.setAuthor('');
  pdfDoc.setSubject('');
  pdfDoc.setKeywords([]);
  pdfDoc.setProducer('');
  pdfDoc.setCreator('');

  for (const [ref, obj] of pdfDoc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const subtype = obj.dict.get(PDFName.of('Subtype'));
    const filter = obj.dict.get(PDFName.of('Filter'));
    if (subtype === PDFName.of('Image') && filter === PDFName.of('DCTDecode')) {
      try {
        const recompressed = await recompressJpegBytes(obj.contents, quality, scale);
        if (recompressed && recompressed.bytes.length < obj.contents.length) {
          obj.dict.set(PDFName.of('Width'), PDFNumber.of(recompressed.width));
          obj.dict.set(PDFName.of('Height'), PDFNumber.of(recompressed.height));
          obj.dict.set(PDFName.of('Length'), PDFNumber.of(recompressed.bytes.length));
          pdfDoc.context.assign(ref, PDFRawStream.of(obj.dict, recompressed.bytes));
        }
      } catch {
        // Skip uncompressible image stream
      }
    }
  }

  const compressedBytes = await pdfDoc.save({
    useObjectStreams: true,
    addDefaultPage: false,
    objectsPerTick: 50
  });
  return new Blob([compressedBytes], { type: 'application/pdf' });
};

const compressPdfToTarget = async (file, targetBytes) => {
  const arrayBuffer = await file.arrayBuffer();
  const baseName = file.name.replace(/\.pdf$/i, '');

  let bestUnderTarget = null;
  let smallestBlob = null;

  const recordBlob = (blob) => {
    if (!smallestBlob || blob.size < smallestBlob.size) {
      smallestBlob = blob;
    }
    if (blob.size <= targetBytes && (!bestUnderTarget || blob.size > bestUnderTarget.size)) {
      bestUnderTarget = blob;
    }
  };

  // Binary search quality at full scale to get as close to targetBytes as possible without exceeding it
  let low = 0.2;
  let high = 0.98;
  for (let i = 0; i < 8; i++) {
    const mid = (low + high) / 2;
    const blob = await buildCompressedPdfBlob(arrayBuffer, mid, 1.0);
    recordBlob(blob);

    if (blob.size <= targetBytes) {
      low = mid;
      if (targetBytes - blob.size <= targetBytes * 0.02) {
        break;
      }
    } else {
      high = mid;
    }
  }

  // If full scale couldn't reach targetBytes, step down scale and binary-search quality
  if (!bestUnderTarget) {
    for (const scale of [0.85, 0.7, 0.55]) {
      let sLow = 0.2;
      let sHigh = 0.85;
      for (let i = 0; i < 6; i++) {
        const mid = (sLow + sHigh) / 2;
        const blob = await buildCompressedPdfBlob(arrayBuffer, mid, scale);
        recordBlob(blob);

        if (blob.size <= targetBytes) {
          sLow = mid;
          if (targetBytes - blob.size <= targetBytes * 0.02) {
            break;
          }
        } else {
          sHigh = mid;
        }
      }
      if (bestUnderTarget) {
        break;
      }
    }
  }

  let bestBlob = bestUnderTarget || smallestBlob;

  if (bestBlob && bestBlob.size > targetBytes) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const token = sessionStorage.getItem('sessionToken') || '';
      const response = await fetch(`${API_URL}/api/pancard/reduce-file`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData
      });
      if (response.ok) {
        const data = await response.json();
        const dataUrl = data?.dataUrl || data?.fileDataUrl;
        if (data?.success && dataUrl) {
          const fetched = await fetch(dataUrl);
          const backendBlob = await fetched.blob();
          if (backendBlob.size < bestBlob.size) {
            bestBlob = backendBlob;
          }
        }
      }
    } catch {
      // Keep client-side bestBlob if backend reducer is unavailable
    }
  }

  return {
    blob: bestBlob,
    fileName: `${baseName}_reduced.pdf`,
    size: bestBlob.size,
    reachedTarget: bestBlob.size <= targetBytes
  };
};

const DynamicSizeReducer = ({ onClose, theme = 'light' }) => {
  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState('photo');

  // Photo state
  const [photoFile, setPhotoFile] = useState(null);
  const [photoTarget, setPhotoTarget] = useState('');
  const [photoUnit, setPhotoUnit] = useState('KB');
  const [photoResult, setPhotoResult] = useState(null);
  const [photoError, setPhotoError] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);

  // PDF state
  const [pdfFile, setPdfFile] = useState(null);
  const [pdfTarget, setPdfTarget] = useState('');
  const [pdfUnit, setPdfUnit] = useState('KB');
  const [pdfResult, setPdfResult] = useState(null);
  const [pdfError, setPdfError] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    setPhotoError('');
    setPhotoResult(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please upload a valid image file (JPG, PNG, WEBP).');
      return;
    }
    setPhotoFile(file);
  };

  const handlePdfUpload = (e) => {
    const file = e.target.files?.[0];
    setPdfError('');
    setPdfResult(null);
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setPdfError('Please upload a valid PDF file.');
      return;
    }
    setPdfFile(file);
  };

const padBlobToTarget = async (blob, targetBytes, mimeType, isPdf = false) => {
  if (blob.size >= targetBytes) return blob;
  const origBytes = new Uint8Array(await blob.arrayBuffer());
  const padLen = targetBytes - origBytes.length;
  const padded = new Uint8Array(targetBytes);
  padded.set(origBytes, 0);
  if (isPdf) {
    const prefix = new TextEncoder().encode('\n% ');
    padded.set(prefix.subarray(0, Math.min(prefix.length, padLen)), origBytes.length);
    for (let i = origBytes.length + Math.min(prefix.length, padLen); i < targetBytes; i++) {
      padded[i] = 0x20;
    }
  }
  return new Blob([padded], { type: mimeType });
};

const handleReducePhoto = async () => {
    setPhotoError('');
    setPhotoResult(null);
    if (!photoFile) {
      setPhotoError('Please upload a photo first.');
      return;
    }
    const targetBytes = toBytes(photoTarget, photoUnit);
    if (targetBytes <= 0) {
      setPhotoError('Enter a valid positive target size.');
      return;
    }

    setPhotoLoading(true);
    try {
      if (targetBytes > photoFile.size) {
        const paddedBlob = await padBlobToTarget(photoFile, targetBytes, photoFile.type || 'image/jpeg', false);
        setPhotoResult({
          blob: paddedBlob,
          fileName: photoFile.name.replace(/(\.[^.]+)$/, '_resized$1'),
          size: paddedBlob.size,
          reachedTarget: true,
          url: URL.createObjectURL(paddedBlob)
        });
        return;
      }
      const res = await compressImageToTarget(photoFile, targetBytes);
      if (res.size >= photoFile.size) {
        setPhotoError('Could not reduce this photo below its original size.');
        return;
      }
      setPhotoResult({
        ...res,
        url: URL.createObjectURL(res.blob)
      });
    } catch (err) {
      setPhotoError(err.message || 'Failed to reduce photo.');
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleReducePdf = async () => {
    setPdfError('');
    setPdfResult(null);
    if (!pdfFile) {
      setPdfError('Please upload a PDF first.');
      return;
    }
    const targetBytes = toBytes(pdfTarget, pdfUnit);
    if (targetBytes <= 0) {
      setPdfError('Enter a valid positive target size.');
      return;
    }

    setPdfLoading(true);
    try {
      if (targetBytes > pdfFile.size) {
        const paddedBlob = await padBlobToTarget(pdfFile, targetBytes, 'application/pdf', true);
        setPdfResult({
          blob: paddedBlob,
          fileName: pdfFile.name.replace(/\.pdf$/i, '_resized.pdf'),
          size: paddedBlob.size,
          reachedTarget: true,
          url: URL.createObjectURL(paddedBlob)
        });
        return;
      }
      const res = await compressPdfToTarget(pdfFile, targetBytes);
      if (res.size >= pdfFile.size) {
        setPdfError('This PDF is already optimized and could not be reduced further.');
        return;
      }
      setPdfResult({
        ...res,
        url: URL.createObjectURL(res.blob)
      });
    } catch (err) {
      setPdfError(err.message || 'Failed to reduce PDF.');
    } finally {
      setPdfLoading(false);
    }
  };

  const cardBg = isDark ? '#1e293b' : '#ffffff';
  const textColor = isDark ? '#f8fafc' : '#0f172a';
  const subTextColor = isDark ? '#94a3b8' : '#475569';
  const borderColor = isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0';

  return (
    <div style={{ padding: '24px 20px', maxWidth: '720px', margin: '0 auto', color: textColor }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '22px',
        paddingBottom: '16px',
        borderBottom: `1px solid ${borderColor}`
      }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, letterSpacing: '-0.3px' }}>Size Reducer</h2>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: subTextColor }}>
            Compress or resize Photos &amp; PDFs to your exact target KB/MB size
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{
            padding: '8px 16px',
            borderRadius: '10px',
            border: `1px solid ${borderColor}`,
            background: cardBg,
            color: textColor,
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '13px',
            boxShadow: '0 2px 6px rgba(0,0,0,0.04)'
          }}
        >
          ← Back to Tools
        </button>
      </div>

      <div style={{
        display: 'flex',
        gap: '10px',
        marginBottom: '20px',
        padding: '5px',
        borderRadius: '12px',
        background: isDark ? 'rgba(255,255,255,0.05)' : '#f1f5f9'
      }}>
        <button
          type="button"
          onClick={() => setActiveTab('photo')}
          style={{
            flex: 1,
            padding: '11px 16px',
            borderRadius: '9px',
            border: 'none',
            background: activeTab === 'photo' ? 'linear-gradient(135deg, #f97316, #ea580c)' : 'transparent',
            color: activeTab === 'photo' ? '#ffffff' : subTextColor,
            fontWeight: 700,
            fontSize: '14px',
            cursor: 'pointer',
            boxShadow: activeTab === 'photo' ? '0 4px 12px rgba(234, 88, 12, 0.3)' : 'none',
            transition: 'all 0.2s ease'
          }}
        >
          🖼️ Photo Size Reducer
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('pdf')}
          style={{
            flex: 1,
            padding: '11px 16px',
            borderRadius: '9px',
            border: 'none',
            background: activeTab === 'pdf' ? 'linear-gradient(135deg, #f97316, #ea580c)' : 'transparent',
            color: activeTab === 'pdf' ? '#ffffff' : subTextColor,
            fontWeight: 700,
            fontSize: '14px',
            cursor: 'pointer',
            boxShadow: activeTab === 'pdf' ? '0 4px 12px rgba(234, 88, 12, 0.3)' : 'none',
            transition: 'all 0.2s ease'
          }}
        >
          📄 PDF Size Reducer
        </button>
      </div>

      {activeTab === 'photo' ? (
        <div style={{
          background: cardBg,
          border: `1px solid ${borderColor}`,
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)'
        }}>
          <div style={{
            marginBottom: '18px',
            padding: '18px',
            borderRadius: '12px',
            border: '1.5px dashed #fb923c',
            background: isDark ? 'rgba(249,115,22,0.06)' : '#fff7ed',
            textAlign: 'center'
          }}>
            <label style={{ display: 'block', fontWeight: 700, fontSize: '14px', marginBottom: '8px', color: '#ea580c' }}>
              Upload Photo (JPG, PNG, WEBP)
            </label>
            <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ fontSize: '13px' }} />
          </div>

          {photoFile && (
            <div style={{
              marginBottom: '18px',
              padding: '12px 16px',
              borderRadius: '10px',
              border: `1px solid ${borderColor}`,
              background: isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc',
              fontSize: '13.5px',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px'
            }}>
              <div><strong>File:</strong> {photoFile.name}</div>
              <div><strong>Original Size:</strong> <span style={{ color: '#ea580c', fontWeight: 700 }}>{formatBytes(photoFile.size)}</span></div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', marginBottom: '16px', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '160px' }}>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>Target Size</label>
              <input
                type="number"
                min="1"
                step="any"
                placeholder="e.g. 100"
                value={photoTarget}
                onChange={(e) => setPhotoTarget(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: `1px solid ${borderColor}`, fontSize: '14px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>Unit</label>
              <select
                value={photoUnit}
                onChange={(e) => setPhotoUnit(e.target.value)}
                style={{ padding: '10px 14px', borderRadius: '10px', border: `1px solid ${borderColor}`, fontSize: '14px' }}
              >
                <option value="KB">KB</option>
                <option value="MB">MB</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleReducePhoto}
              disabled={photoLoading}
              style={{
                padding: '11px 22px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #f97316, #ea580c)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(234, 88, 12, 0.28)'
              }}
            >
              {photoLoading ? 'Processing...' : 'Reduce Photo'}
            </button>
          </div>

          {photoError && (
            <div style={{ color: '#dc2626', fontSize: '13px', fontWeight: 600, marginBottom: '12px', padding: '10px 12px', borderRadius: '8px', background: '#fef2f2' }}>
              {photoError}
            </div>
          )}

          {photoResult && (
            <div style={{ padding: '16px', borderRadius: '12px', border: '1px solid #16a34a', background: isDark ? 'rgba(22,163,74,0.12)' : '#f0fdf4' }}>
              <div style={{ fontSize: '14px', marginBottom: '12px' }}>
                <strong>Final Size:</strong> <span style={{ color: '#15803d', fontWeight: 700 }}>{formatBytes(photoResult.size)}</span>
                {!photoResult.reachedTarget && (
                  <span style={{ display: 'block', color: '#d97706', fontSize: '12px', marginTop: '4px' }}>
                    Note: Compressed as much as possible, but could not reach the exact target size without severe quality loss.
                  </span>
                )}
              </div>
              <a
                href={photoResult.url}
                download={photoResult.fileName}
                style={{
                  display: 'inline-block',
                  padding: '10px 20px',
                  borderRadius: '10px',
                  background: '#16a34a',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '14px',
                  textDecoration: 'none',
                  boxShadow: '0 4px 10px rgba(22, 163, 74, 0.25)'
                }}
              >
                ⬇ Download Reduced Photo
              </a>
            </div>
          )}
        </div>
      ) : (
        <div style={{
          background: cardBg,
          border: `1px solid ${borderColor}`,
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)'
        }}>
          <div style={{
            marginBottom: '18px',
            padding: '18px',
            borderRadius: '12px',
            border: '1.5px dashed #fb923c',
            background: isDark ? 'rgba(249,115,22,0.06)' : '#fff7ed',
            textAlign: 'center'
          }}>
            <label style={{ display: 'block', fontWeight: 700, fontSize: '14px', marginBottom: '8px', color: '#ea580c' }}>
              Upload PDF Document
            </label>
            <input type="file" accept="application/pdf,.pdf" onChange={handlePdfUpload} style={{ fontSize: '13px' }} />
          </div>

          {pdfFile && (
            <div style={{
              marginBottom: '18px',
              padding: '12px 16px',
              borderRadius: '10px',
              border: `1px solid ${borderColor}`,
              background: isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc',
              fontSize: '13.5px',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px'
            }}>
              <div><strong>File:</strong> {pdfFile.name}</div>
              <div><strong>Original Size:</strong> <span style={{ color: '#ea580c', fontWeight: 700 }}>{formatBytes(pdfFile.size)}</span></div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', marginBottom: '16px', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '160px' }}>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>Target Size</label>
              <input
                type="number"
                min="1"
                step="any"
                placeholder="e.g. 500"
                value={pdfTarget}
                onChange={(e) => setPdfTarget(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: `1px solid ${borderColor}`, fontSize: '14px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '13px', marginBottom: '6px' }}>Unit</label>
              <select
                value={pdfUnit}
                onChange={(e) => setPdfUnit(e.target.value)}
                style={{ padding: '10px 14px', borderRadius: '10px', border: `1px solid ${borderColor}`, fontSize: '14px' }}
              >
                <option value="KB">KB</option>
                <option value="MB">MB</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleReducePdf}
              disabled={pdfLoading}
              style={{
                padding: '11px 22px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #f97316, #ea580c)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(234, 88, 12, 0.28)'
              }}
            >
              {pdfLoading ? 'Processing...' : 'Reduce PDF'}
            </button>
          </div>

          {pdfError && (
            <div style={{ color: '#dc2626', fontSize: '13px', fontWeight: 600, marginBottom: '12px', padding: '10px 12px', borderRadius: '8px', background: '#fef2f2' }}>
              {pdfError}
            </div>
          )}

          {pdfResult && (
            <div style={{ padding: '16px', borderRadius: '12px', border: '1px solid #16a34a', background: isDark ? 'rgba(22,163,74,0.12)' : '#f0fdf4' }}>
              <div style={{ fontSize: '14px', marginBottom: '12px' }}>
                <strong>Final Size:</strong> <span style={{ color: '#15803d', fontWeight: 700 }}>{formatBytes(pdfResult.size)}</span>
                {!pdfResult.reachedTarget && (
                  <span style={{ display: 'block', color: '#d97706', fontSize: '12px', marginTop: '4px' }}>
                    Note: Compressed as much as possible while preserving PDF readability, but could not reach the exact target size.
                  </span>
                )}
              </div>
              <a
                href={pdfResult.url}
                download={pdfResult.fileName}
                style={{
                  display: 'inline-block',
                  padding: '10px 20px',
                  borderRadius: '10px',
                  background: '#16a34a',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '14px',
                  textDecoration: 'none',
                  boxShadow: '0 4px 10px rgba(22, 163, 74, 0.25)'
                }}
              >
                ⬇ Download Reduced PDF
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DynamicSizeReducer;
