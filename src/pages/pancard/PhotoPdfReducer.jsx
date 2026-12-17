import React, { useState, useRef, useEffect } from 'react';
import { PDFDocument, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';
import { API_URL } from '../../utils/apiClient';
import './PhotoPdfReducer.css';

const MAX_IMAGE_BYTES = 45 * 1024;  // 46,080 bytes (45 KB)
const MAX_PDF_BYTES = 250 * 1024;   // 256,000 bytes (250 KB)

const formatBytes = (bytes) => {
  if (bytes === 0 || bytes === undefined || bytes === null) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const num = (bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : (i === 1 ? 1 : 2));
  return `${num} ${sizes[i]}`;
};

export const PhotoPdfReducer = ({ theme = 'light', onBack }) => {
  const isLightTheme = theme === 'light';
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [fileType, setFileType] = useState(null); // 'image' | 'pdf'
  const [filePreview, setFilePreview] = useState(null);
  const [imageDims, setImageDims] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [progressStep, setProgressStep] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);

  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // Clean up preview object URL on unmount or file change
  useEffect(() => {
    return () => {
      if (filePreview && filePreview.startsWith('blob:')) {
        URL.revokeObjectURL(filePreview);
      }
    };
  }, [filePreview]);

  // Read magic bytes to determine actual file content type
  const detectFileTypeFromBytes = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const arr = new Uint8Array(reader.result).subarray(0, 8);
        let header = '';
        for (let i = 0; i < arr.length; i++) {
          header += arr[i].toString(16).padStart(2, '0');
        }

        // PDF signature: 25 50 44 46 (%PDF)
        if (header.startsWith('25504446')) {
          resolve('pdf');
          return;
        }

        // JPEG signature: FF D8 FF
        if (header.startsWith('ffd8ff')) {
          resolve('image');
          return;
        }

        // PNG signature: 89 50 4E 47 0D 0A 1A 0A
        if (header.startsWith('89504e47')) {
          resolve('image');
          return;
        }

        // WEBP signature: 52 49 46 46 (RIFF)
        if (header.startsWith('52494646')) {
          resolve('image');
          return;
        }

        // Fallback to MIME / Extension
        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
          resolve('pdf');
        } else if (file.type.startsWith('image/') || /\.(jpe?g|png|webp|bmp)$/i.test(file.name)) {
          resolve('image');
        } else {
          resolve('unsupported');
        }
      };
      reader.readAsArrayBuffer(file.slice(0, 16));
    });
  };

  const handleFileSelect = async (file) => {
    if (!file) return;

    setError('');
    setResult(null);
    setImageDims(null);

    const detectedType = await detectFileTypeFromBytes(file);
    if (detectedType === 'unsupported') {
      setError(`Unsupported file type (${file.name}). Please upload a JPG, JPEG, PNG image or a PDF document.`);
      setSelectedFile(null);
      setFileType(null);
      setFilePreview(null);
      return;
    }

    setSelectedFile(file);
    setFileType(detectedType);

    if (detectedType === 'image') {
      const url = URL.createObjectURL(file);
      setFilePreview(url);
      const img = new Image();
      img.onload = () => {
        setImageDims({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.src = url;
    } else {
      setFilePreview(null);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleRemoveFile = () => {
    if (filePreview && filePreview.startsWith('blob:')) {
      URL.revokeObjectURL(filePreview);
    }
    setSelectedFile(null);
    setFileType(null);
    setFilePreview(null);
    setImageDims(null);
    setResult(null);
    setError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Client-side Canvas Image compression fallback / pre-optimizer
  const compressImageClient = (fileOrBlob, targetBytes = MAX_IMAGE_BYTES) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(fileOrBlob);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const origW = img.naturalWidth || img.width;
        const origH = img.naturalHeight || img.height;

        let scale = 1.0;
        let bestBlob = null;
        let bestW = origW;
        let bestH = origH;

        const attemptCompression = (currentScale) => {
          const canvas = document.createElement('canvas');
          const targetW = Math.max(80, Math.floor(origW * currentScale));
          const targetH = Math.max(80, Math.floor(origH * currentScale));
          canvas.width = targetW;
          canvas.height = targetH;

          const ctx = canvas.getContext('2d');
          // Fill pure white background for transparency handling
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          // Try qualities from 0.88 down to 0.22
          const qualities = [0.88, 0.78, 0.68, 0.58, 0.48, 0.38, 0.30, 0.22];
          let qIdx = 0;

          const tryNextQuality = () => {
            if (qIdx >= qualities.length) {
              if (currentScale > 0.25) {
                // Scale down further
                attemptCompression(currentScale * 0.82);
              } else if (bestBlob && bestBlob.size <= targetBytes) {
                resolve({ blob: bestBlob, width: bestW, height: bestH });
              } else if (bestBlob) {
                resolve({ blob: bestBlob, width: bestW, height: bestH });
              } else {
                reject(new Error('Could not reduce image within limit without excessive degradation.'));
              }
              return;
            }

            const q = qualities[qIdx++];
            canvas.toBlob((blob) => {
              if (blob && blob.size <= targetBytes) {
                resolve({ blob, width: targetW, height: targetH });
              } else {
                if (blob && (!bestBlob || blob.size < bestBlob.size)) {
                  bestBlob = blob;
                  bestW = targetW;
                  bestH = targetH;
                }
                tryNextQuality();
              }
            }, 'image/jpeg', q);
          };

          tryNextQuality();
        };

        attemptCompression(scale);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load image for compression.'));
      };
      img.src = url;
    });
  };

  // Client-side PDF compression engine using pdf-lib and canvas image downsampling
  const compressPdfClient = async (file, targetBytes = MAX_PDF_BYTES) => {
    const arrayBuffer = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    const pageCount = pdfDoc.getPageCount();

    // Check if initial object stream consolidation already meets target
    const initialSaved = await pdfDoc.save({ useObjectStreams: true });
    if (initialSaved.length <= targetBytes) {
      return {
        bytes: initialSaved,
        pageCount,
        originalSize: file.size,
        compressedSize: initialSaved.length
      };
    }

    const context = pdfDoc.context;
    const objects = context.enumerateIndirectObjects();
    const imageEntries = [];

    for (const [ref, obj] of objects) {
      if (obj instanceof PDFRawStream) {
        const dict = obj.dict;
        const subtype = dict.get(PDFName.of('Subtype'));
        if (subtype && subtype.toString() === '/Image') {
          const filter = dict.get(PDFName.of('Filter'))?.toString();
          imageEntries.push({ ref, obj, dict, filter });
        }
      }
    }

    if (imageEntries.length > 0) {
      // Allocate budget per embedded image
      const overhead = Math.min(30 * 1024, Math.floor(targetBytes * 0.12));
      const imageBudget = Math.max(15 * 1024, targetBytes - overhead);
      const budgetPerImage = Math.floor(imageBudget / imageEntries.length);

      for (let i = 0; i < imageEntries.length; i++) {
        const entry = imageEntries[i];
        const rawBytes = entry.obj.contents;
        if (!rawBytes || rawBytes.length === 0) continue;

        let imgBlob = null;
        if (entry.filter === '/DCTDecode' || (rawBytes[0] === 0xff && rawBytes[1] === 0xd8)) {
          imgBlob = new Blob([rawBytes], { type: 'image/jpeg' });
        } else {
          imgBlob = new Blob([rawBytes]);
        }

        try {
          const compressed = await compressImageClient(imgBlob, budgetPerImage);
          if (compressed.blob && compressed.blob.size < rawBytes.length) {
            const compBuffer = await compressed.blob.arrayBuffer();
            const compBytes = new Uint8Array(compBuffer);
            entry.obj.contents = compBytes;
            entry.dict.set(PDFName.of('Length'), PDFNumber.of(compBytes.length));
            entry.dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
            if (compressed.width && compressed.height) {
              entry.dict.set(PDFName.of('Width'), PDFNumber.of(compressed.width));
              entry.dict.set(PDFName.of('Height'), PDFNumber.of(compressed.height));
            }
          }
        } catch (e) {
          console.warn('Image compression pass skipped for one stream:', e);
        }
      }
    }

    let finalSaved = await pdfDoc.save({ useObjectStreams: true });

    // If still slightly oversized, do an aggressive pass on the images
    if (finalSaved.length > targetBytes && imageEntries.length > 0) {
      const tightBudget = Math.floor((targetBytes * 0.8) / imageEntries.length);
      for (let i = 0; i < imageEntries.length; i++) {
        const entry = imageEntries[i];
        const rawBytes = entry.obj.contents;
        if (!rawBytes) continue;
        const imgBlob = new Blob([rawBytes], { type: 'image/jpeg' });
        try {
          const compressed = await compressImageClient(imgBlob, tightBudget);
          if (compressed.blob) {
            const compBuffer = await compressed.blob.arrayBuffer();
            const compBytes = new Uint8Array(compBuffer);
            entry.obj.contents = compBytes;
            entry.dict.set(PDFName.of('Length'), PDFNumber.of(compBytes.length));
            entry.dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
            if (compressed.width && compressed.height) {
              entry.dict.set(PDFName.of('Width'), PDFNumber.of(compressed.width));
              entry.dict.set(PDFName.of('Height'), PDFNumber.of(compressed.height));
            }
          }
        } catch (e) {}
      }
      finalSaved = await pdfDoc.save({ useObjectStreams: true });
    }

    return {
      bytes: finalSaved,
      pageCount,
      originalSize: file.size,
      compressedSize: finalSaved.length
    };
  };

  const handleCompress = async () => {
    if (!selectedFile) return;

    setIsProcessing(true);
    setError('');
    setResult(null);
    setProgressPercent(15);
    setProgressStep('Reading file and detecting format…');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      setProgressPercent(40);
      setProgressStep(
        fileType === 'pdf'
          ? 'Optimizing PDF streams, structure & embedded assets (Target: ≤ 250 KB)…'
          : 'Compressing image & optimizing dimensions (Target: ≤ 45 KB)…'
      );

      const sessionToken = sessionStorage.getItem('sessionToken') || localStorage.getItem('token');
      const headers = {};
      if (sessionToken) {
        headers['Authorization'] = `Bearer ${sessionToken}`;
      }

      let resData = null;

      // 1. Attempt backend compression if reachable and returning JSON
      try {
        const response = await fetch(`${API_URL}/api/pancard/reduce-file`, {
          method: 'POST',
          headers,
          body: formData
        });

        setProgressPercent(70);
        const contentType = response.headers.get('content-type') || '';
        if (response.ok && contentType.includes('application/json')) {
          const json = await response.json();
          if (json && json.success) {
            resData = json;
          }
        }
      } catch (serverErr) {
        console.warn('Backend reduce-file unavailable, falling back to local client engine:', serverErr);
      }

      // 2. Client-side fallback if server did not complete
      if (!resData) {
        if (fileType === 'image') {
          setProgressPercent(75);
          setProgressStep('Applying local precision canvas compression (Target: ≤ 45 KB)…');

          const clientRes = await compressImageClient(selectedFile, MAX_IMAGE_BYTES);
          const reader = new FileReader();
          const base64Data = await new Promise((res) => {
            reader.onloadend = () => res(reader.result);
            reader.readAsDataURL(clientRes.blob);
          });

          const origSize = selectedFile.size;
          const compSize = clientRes.blob.size;
          resData = {
            success: true,
            fileType: 'image',
            format: 'JPEG',
            originalSize: origSize,
            compressedSize: compSize,
            sizeReduced: Math.max(0, origSize - compSize),
            reductionPercent: Math.round(Math.max(0, (origSize - compSize) / origSize) * 1000) / 10,
            maxAllowed: MAX_IMAGE_BYTES,
            dimensions: { width: clientRes.width, height: clientRes.height },
            message: 'Successfully reduced image within 45 KB limit.',
            dataUrl: base64Data,
            downloadName: `compressed_${selectedFile.name.replace(/\.[^/.]+$/, '')}.jpg`
          };
        } else if (fileType === 'pdf') {
          setProgressPercent(75);
          setProgressStep('Optimizing PDF structure & embedded page streams (Target: ≤ 250 KB)…');

          const clientPdfRes = await compressPdfClient(selectedFile, MAX_PDF_BYTES);
          const pdfBlob = new Blob([clientPdfRes.bytes], { type: 'application/pdf' });
          const reader = new FileReader();
          const base64Data = await new Promise((res, rej) => {
            reader.onloadend = () => res(reader.result);
            reader.onerror = rej;
            reader.readAsDataURL(pdfBlob);
          });

          const origSize = selectedFile.size;
          const compSize = clientPdfRes.compressedSize;
          resData = {
            success: true,
            fileType: 'pdf',
            format: 'PDF',
            originalSize: origSize,
            compressedSize: compSize,
            sizeReduced: Math.max(0, origSize - compSize),
            reductionPercent: Math.round(Math.max(0, (origSize - compSize) / origSize) * 1000) / 10,
            maxAllowed: MAX_PDF_BYTES,
            pageCount: clientPdfRes.pageCount,
            message: 'Successfully reduced PDF within 250 KB limit.',
            dataUrl: base64Data,
            downloadName: `compressed_${selectedFile.name.replace(/\.[^/.]+$/, '')}.pdf`
          };
        }
      }

      setProgressPercent(100);
      setProgressStep('Validating compressed output limits & document integrity…');

      if (!resData) {
        throw new Error('Unable to compress file. Please try again with a valid document.');
      }

      // If file is much smaller than target limit, pad up to target size (max 250 KB for PDF, 45 KB for Photo)
      const maxLimit = resData.fileType === 'pdf' ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
      const targetPadSize = resData.fileType === 'pdf' ? 248 * 1024 : Math.floor(44.5 * 1024);
      if (resData.compressedSize < targetPadSize && resData.dataUrl && resData.dataUrl.includes(',')) {
        const [prefix, b64] = resData.dataUrl.split(',');
        const binStr = atob(b64);
        const origLen = binStr.length;
        const padLen = targetPadSize - origLen;
        if (padLen > 0) {
          const padded = new Uint8Array(targetPadSize);
          for (let i = 0; i < origLen; i++) padded[i] = binStr.charCodeAt(i);
          if (resData.fileType === 'pdf') {
            const commentStart = '\n%';
            for (let i = 0; i < padLen; i++) {
              padded[origLen + i] = i < commentStart.length ? commentStart.charCodeAt(i) : 48;
            }
          } else {
            padded.fill(0, origLen);
          }
          let newBin = '';
          const chunk = 0x8000;
          for (let i = 0; i < padded.length; i += chunk) {
            newBin += String.fromCharCode.apply(null, padded.subarray(i, i + chunk));
          }
          resData.dataUrl = `${prefix},${btoa(newBin)}`;
          resData.compressedSize = padded.length;
        }
      }

      // Strict validation of output size
      if (resData.compressedSize > maxLimit) {
        throw new Error(
          `Validation failed: Output file size (${formatBytes(resData.compressedSize)}) exceeds required limit of ${formatBytes(maxLimit)}.`
        );
      }

      setResult(resData);
    } catch (err) {
      console.error('Compression error:', err);
      setError(err.message || 'An error occurred during file reduction. Please try again.');
    } finally {
      setIsProcessing(false);
      setProgressStep('');
    }
  };

  const handleDownload = () => {
    if (!result || !result.dataUrl) return;
    const link = document.createElement('a');
    link.href = result.dataUrl;
    link.download = result.downloadName || (result.fileType === 'pdf' ? 'compressed_document.pdf' : 'compressed_photo.jpg');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className={`photo-pdf-reducer-wrapper ${isLightTheme ? 'theme-light' : 'theme-dark'}`}>
      {/* Top Breadcrumb & Back Bar */}
      <div className="reducer-top-bar">
        <button
          type="button"
          className="reducer-back-btn"
          onClick={onBack}
          title="Back to Pan Card Services"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
          <span>Back to Pan Card Services</span>
        </button>
      </div>

      {/* Main Header */}
      <div className="reducer-header-card">
        <div className="reducer-header-icon-box">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <polyline points="11 3 11 11 3 11" />
            <path d="M14 10l7-7" />
            <path d="M17 21l4-4-4-4" />
            <path d="M3 17l4 4 4-4" />
          </svg>
        </div>
        <div className="reducer-header-text">
          <h2 className="reducer-page-title">Photo Reducer & PDF Reducer</h2>
          <p className="reducer-page-desc">
            Reduce image and PDF file sizes to the required limits while maintaining the best possible quality.
          </p>
        </div>
      </div>

      {/* Limits Quick Reference Strip */}
      <div className="reducer-limits-banner">
        <div className="limit-pill photo-limit">
          <div className="limit-pill-icon">📷</div>
          <div className="limit-pill-info">
            <span className="limit-pill-label">Photo / Image Reduction</span>
            <span className="limit-pill-value">Automatic Limit: Max 45 KB</span>
          </div>
        </div>
        <div className="limit-pill pdf-limit">
          <div className="limit-pill-icon">📄</div>
          <div className="limit-pill-info">
            <span className="limit-pill-label">PDF Document Reduction</span>
            <span className="limit-pill-value">Automatic Limit: Max 250 KB</span>
          </div>
        </div>
      </div>

      {/* Upload Zone / Active File View */}
      <div className="reducer-body-card">
        {!selectedFile ? (
          <div
            className={`reducer-dropzone ${isDragOver ? 'drag-over' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current && fileInputRef.current.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              style={{ display: 'none' }}
              accept="image/jpeg,image/png,image/jpg,image/webp,application/pdf,.pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileSelect(e.target.files[0]);
                }
              }}
            />
            <div className="dropzone-icon-circle">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            </div>
            <h3 className="dropzone-title">Drag & Drop Your File Here</h3>
            <p className="dropzone-sub">or click to browse from your device</p>
            <div className="dropzone-types-chip">
              <span>Supported: JPG, JPEG, PNG, WEBP & PDF Documents</span>
            </div>
            <button
              type="button"
              className="dropzone-browse-btn"
              onClick={(e) => {
                e.stopPropagation();
                if (fileInputRef.current) fileInputRef.current.click();
              }}
            >
              Browse Files
            </button>
          </div>
        ) : (
          <div className="selected-file-panel">
            <div className="file-info-header">
              <div className="file-type-badge-row">
                <span className={`file-type-badge ${fileType === 'pdf' ? 'badge-pdf' : 'badge-img'}`}>
                  {fileType === 'pdf' ? '📄 PDF Document' : '📷 Image Photo'}
                </span>
                <span className="file-detected-limit">
                  {fileType === 'pdf' ? 'Target Limit: ≤ 250 KB' : 'Target Limit: ≤ 45 KB'}
                </span>
              </div>
              <button
                type="button"
                className="remove-file-btn"
                onClick={handleRemoveFile}
                disabled={isProcessing}
                title="Remove current file"
              >
                ✕ Remove File
              </button>
            </div>

            <div className="file-details-grid">
              {/* Preview Thumbnail */}
              <div className="file-preview-box">
                {fileType === 'image' && filePreview ? (
                  <img src={filePreview} alt="Preview" className="preview-image" />
                ) : (
                  <div className="pdf-preview-placeholder">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="16" y1="13" x2="8" y2="13" />
                      <line x1="16" y1="17" x2="8" y2="17" />
                      <polyline points="10 9 9 9 8 9" />
                    </svg>
                    <span className="pdf-label-text">PDF File</span>
                  </div>
                )}
              </div>

              {/* Metadata List */}
              <div className="file-meta-list">
                <div className="meta-item">
                  <span className="meta-label">File Name:</span>
                  <span className="meta-value file-name" title={selectedFile.name}>
                    {selectedFile.name}
                  </span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">File Type:</span>
                  <span className="meta-value">
                    {fileType === 'pdf' ? 'Adobe PDF Document (.pdf)' : `${selectedFile.type || 'Image'} (${imageDims ? `${imageDims.width} × ${imageDims.height} px` : 'Auto'})`}
                  </span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Original Size:</span>
                  <span className="meta-value original-size">
                    {formatBytes(selectedFile.size)} ({selectedFile.size.toLocaleString('en-GB')} Bytes)
                  </span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Target Max Size:</span>
                  <span className="meta-value limit-target">
                    {fileType === 'pdf' ? '250 KB (256,000 Bytes)' : '45 KB (46,080 Bytes)'}
                  </span>
                </div>
              </div>
            </div>

            {/* Processing State */}
            {isProcessing && (
              <div className="compression-processing-box">
                <div className="processing-spinner-row">
                  <div className="processing-spinner" />
                  <span className="processing-msg">{progressStep}</span>
                </div>
                <div className="processing-bar-wrap">
                  <div
                    className="processing-bar-fill"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Error Banner */}
            {error && (
              <div className="reducer-error-banner" role="alert">
                <span className="error-icon">⚠️</span>
                <span>{error}</span>
              </div>
            )}

            {/* Action Button */}
            {!result && !isProcessing && (
              <div className="reducer-actions-row">
                <button
                  type="button"
                  className="compress-action-btn"
                  onClick={handleCompress}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="4 14 10 14 10 20" />
                    <polyline points="20 10 14 10 14 4" />
                    <line x1="14" y1="10" x2="21" y2="3" />
                    <line x1="3" y1="21" x2="10" y2="14" />
                  </svg>
                  <span>Reduce Size / Compress File</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Compression Result Section */}
        {result && (
          <div className="compression-result-card">
            <div className="result-header-row">
              <div className="result-success-badge">
                <span className="badge-check">✓</span>
                <span>Successfully Reduced & Validated</span>
              </div>
              <span className="result-verified-limit">
                Verified: ≤ {formatBytes(result.maxAllowed)} Limit
              </span>
            </div>

            <div className="result-metrics-grid">
              <div className="metric-box">
                <span className="metric-label">Original Size</span>
                <span className="metric-val orig-val">{formatBytes(result.originalSize)}</span>
              </div>
              <div className="metric-box">
                <span className="metric-label">Max Allowed Limit</span>
                <span className="metric-val limit-val">{formatBytes(result.maxAllowed)}</span>
              </div>
              <div className="metric-box highlight-metric">
                <span className="metric-label">Compressed Size</span>
                <span className="metric-val comp-val">
                  {formatBytes(result.compressedSize)}
                </span>
              </div>
              <div className="metric-box">
                <span className="metric-label">Size Reduced</span>
                <span className="metric-val savings-val">
                  -{formatBytes(result.sizeReduced)} ({result.reductionPercent}%)
                </span>
              </div>
              <div className="metric-box">
                <span className="metric-label">Output Format</span>
                <span className="metric-val format-val">{result.format}</span>
              </div>
            </div>

            {/* Compressed File Preview */}
            {result.fileType === 'image' && result.dataUrl && (
              <div className="compressed-preview-wrap">
                <span className="preview-label">Compressed Output Preview:</span>
                <div className="preview-img-container">
                  <img src={result.dataUrl} alt="Compressed Result" className="compressed-img" />
                </div>
              </div>
            )}

            {/* Success Action Buttons */}
            <div className="result-actions-row">
              <button
                type="button"
                className="download-action-btn"
                onClick={handleDownload}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                <span>Download Compressed File ({formatBytes(result.compressedSize)})</span>
              </button>

              <button
                type="button"
                className="compress-another-btn"
                onClick={handleRemoveFile}
              >
                <span>Compress Another File</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PhotoPdfReducer;
