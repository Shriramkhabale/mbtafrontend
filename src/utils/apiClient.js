/**
 * Centralized API Client and Base URL Resolver
 * 
 * Supports:
 *  1. Explicit REACT_APP_API_URL, except localhost overrides on public sites
 *  2. MB Mitra API host or relative /api routing when no URL is configured
 *  3. Zero-config localhost fallback during local browser development
 */

export const getApiBaseUrl = () => {
  const configuredUrl = process.env.REACT_APP_API_URL;
  const isBrowser = typeof window !== 'undefined';
  const hostname = (isBrowser && window.location.hostname) || 'localhost';
  const isLocalBrowser = ['localhost', '127.0.0.1', '::1'].includes(hostname);

  // Never send a production site's requests to a service on the visitor's device.
  if (configuredUrl && configuredUrl.trim()) {
    const normalizedUrl = configuredUrl.trim().replace(/\/$/, '');
    let pointsToLocalhost = false;
    try {
      pointsToLocalhost = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(normalizedUrl).hostname);
    } catch {
      // Relative API paths are valid configured URLs.
    }
    if (!isBrowser || isLocalBrowser || !pointsToLocalhost) {
      return normalizedUrl;
    }
  }

  // In production (non-localhost hostname):
  // Direct requests on mbmitra domains to https://api.mbmitra.in, otherwise relative /api routing
  if (isBrowser && !isLocalBrowser) {
    if (hostname.includes('mbmitra.in') && hostname !== 'api.mbmitra.in') {
      return 'https://api.mbmitra.in';
    }
    return '';
  }

  // Default for local development on localhost
  return `http://${hostname}:5000`;
};

export const API_URL = getApiBaseUrl();

export const getSessionAuthHeaders = () => {
  if (typeof window === 'undefined') return {};
  const token =
    window.localStorage.getItem('sessionToken') ||
    window.sessionStorage.getItem('sessionToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const apiFetch = (path, options) => {
  const base = getApiBaseUrl();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return fetch(`${base}${cleanPath}`, options);
};
