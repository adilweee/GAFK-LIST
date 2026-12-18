export function youtubeVideoId(url?: string | null) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    let id = parsed.searchParams.get('v');
    if (host === 'youtu.be') id = parsed.pathname.split('/').filter(Boolean)[0];
    if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      if (!id && ['/shorts/', '/embed/', '/live/'].some((prefix) => parsed.pathname.startsWith(prefix))) id = parsed.pathname.split('/').filter(Boolean)[1];
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

export function youtubeThumbnail(url?: string | null) {
  const id = youtubeVideoId(url);
  return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : null;
}

export function youtubeEmbed(url?: string | null) {
  const id = youtubeVideoId(url);
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}
