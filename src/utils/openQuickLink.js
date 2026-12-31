const openInNewTab = (url) => window.open(url, '_blank', 'noopener,noreferrer');

const openQuickLink = (url, navigate) => {
  let destination;
  try {
    destination = new URL(url, window.location.origin);
  } catch {
    openInNewTab(url);
    return;
  }

  if (destination.origin === window.location.origin) {
    navigate(`${destination.pathname}${destination.search}${destination.hash}`);
  } else if (destination.hostname === window.location.hostname) {
    window.location.assign(destination.href);
  } else {
    openInNewTab(destination.href);
  }
};

export default openQuickLink;
