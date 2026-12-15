export const parseVideoSource = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { supported: false, error: 'Video URL is missing.' };
  }
  const urlStr = rawUrl.trim();
  let parsed;
  try {
    parsed = new URL(urlStr);
  } catch {
    return { supported: false, error: 'Invalid video URL format.' };
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  const path = parsed.pathname;

  // YouTube: watch?v=, youtu.be/, shorts/, live/, embed/
  let ytId = '';
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (path === '/watch') {
      ytId = parsed.searchParams.get('v') || '';
    } else if (path.startsWith('/shorts/')) {
      ytId = path.split('/')[2] || '';
    } else if (path.startsWith('/live/')) {
      ytId = path.split('/')[2] || '';
    } else if (path.startsWith('/embed/')) {
      ytId = path.split('/')[2] || '';
    }
  } else if (host === 'youtu.be') {
    ytId = path.slice(1).split('/')[0] || '';
  }

  if (ytId) {
    return {
      supported: true,
      type: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1`,
      thumbnail: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
    };
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const parts = path.split('/').filter(Boolean);
    const vimeoId = parts[parts.length - 1];
    if (vimeoId && /^\d+$/.test(vimeoId)) {
      return {
        supported: true,
        type: 'vimeo',
        embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
        thumbnail: ''
      };
    }
  }

  // Direct MP4 / WebM
  if (/\.(mp4|webm)(\?.*)?$/i.test(urlStr)) {
    return {
      supported: true,
      type: 'direct',
      embedUrl: urlStr,
      thumbnail: ''
    };
  }

  return {
    supported: false,
    error: 'This video URL is not supported for in-page playback. Supported: YouTube, Vimeo, MP4, WebM.'
  };
};
