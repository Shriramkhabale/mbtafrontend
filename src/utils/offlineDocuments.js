import { API_URL } from './apiClient';

export const getOfflineDocumentHref = (url) => {
  if (typeof url === 'string' && url.startsWith('/uploads/')) {
    return `${API_URL}${url}`;
  }
  return url || '';
};

export const openOfflineDocument = (url) => {
  if (!url) return false;

  if (!url.startsWith('data:')) {
    window.open(getOfflineDocumentHref(url), '_blank', 'noopener,noreferrer');
    return true;
  }

  const dataUrlMatch = /^data:([^;,]+);base64,([\s\S]+)$/.exec(url);
  if (!dataUrlMatch) {
    console.error('Unable to open offline document: invalid data URL.');
    return false;
  }

  try {
    const binary = window.atob(dataUrlMatch[2]);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    const blobUrl = URL.createObjectURL(new Blob([bytes], { type: dataUrlMatch[1] }));
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    return true;
  } catch (error) {
    console.error('Unable to open offline document:', error);
    return false;
  }
};
