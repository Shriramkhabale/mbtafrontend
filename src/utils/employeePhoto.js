import { API_URL } from './apiClient';

export const resolveEmployeePhotoUrl = (photo) => {
  const source = String(photo || '').trim();
  if (!source) return '';
  if (/^(https?:|data:|blob:)/i.test(source)) return source;
  return `${API_URL}${source.startsWith('/') ? source : `/${source}`}`;
};
