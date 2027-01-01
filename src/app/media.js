(function (action) {
  // Pick the primary playing element, including same-origin embedded players.
  // No event listeners, timers, artwork downloads or replacements of site APIs.
  const items = [];
  function collect(doc, depth) {
    if (!doc || depth > 2) return;
    for (const el of doc.querySelectorAll("audio,video")) {
      if (el.currentSrc || el.srcObject || el.readyState) items.push(el);
    }
    for (const frame of doc.querySelectorAll("iframe")) {
      try { collect(frame.contentDocument, depth + 1); } catch (_) {}
    }
  }
  collect(document, 0);
  // An audio stream in a <video> tag has no decoded video dimensions.
  // Prefer real video to auxiliary tracks, but not a muted background loop to music.
  const video = m => m.tagName === "VIDEO" && m.videoWidth > 0 && m.videoHeight > 0;
  function score(m) {
    const full = video(m) && (m.clientWidth >= 160 || m.ownerDocument.pictureInPictureElement === m);
    return 1 + (!m.paused && !m.ended ? 128 : 0) + (!m.muted && m.volume ? 32 : 0) +
      (video(m) ? 16 : 0) + (full ? 8 : 0) + (m.currentTime > 0 ? 2 : 0) + (m.duration > 30 ? 1 : 0);
  }
  const m = items.reduce((best, el) => !best || score(el) > score(best) ? el : best, null);
  const meta = (m?.ownerDocument.defaultView || window).navigator.mediaSession?.metadata;
  // Only reuse readable artwork already displayed by the page. Never load an
  // arbitrary site-supplied URL in browser chrome or send a music lookup.
  function cover() {
    try {
      const urls = new Set(meta?.artwork?.map(a => a.src));
      if (!urls.size) return "";
      const img = Array.from(m.ownerDocument.images).find(i =>
        i.complete && i.naturalWidth && urls.has(i.currentSrc || i.src));
      if (!img) return "";
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 72;
      canvas.getContext("2d").drawImage(img, 0, 0, 72, 72);
      return canvas.toDataURL("image/jpeg", 0.84);
    } catch (_) { return ""; }
  }
  const data = { title: String(meta?.title || "").slice(0, 180), artist: String(meta?.artist || "").slice(0, 90) };
  if (!m) return JSON.stringify(data);
  const doc = m.ownerDocument;
  data.rank = score(m);
  data.video = video(m);
  if (!data.video && action === "status") data.artwork = cover();
  let webkit = false;
  try {
    webkit = data.video && !doc.pictureInPictureEnabled &&
      !!m.webkitSupportsPresentationMode?.("picture-in-picture");
  } catch (_) {}
  const picture = data.video && !!(doc.pictureInPictureEnabled || webkit) && !m.disablePictureInPicture;
  const floating = () => doc.pictureInPictureElement === m || m.webkitPresentationMode === "picture-in-picture";
  try {
    if (action === "toggle") {
      if (m.paused || m.ended) m.play().catch(() => {});
      else m.pause();
    } else if (action === "picture" && picture) {
      if (webkit) m.webkitSetPresentationMode(floating() ? "inline" : "picture-in-picture");
      else (doc.pictureInPictureElement ? doc.exitPictureInPicture() : m.requestPictureInPicture()).catch(() => {});
    } else if (action === "mute" || action === "unmute") {
      m.muted = action === "mute";
    } else if (Number.isFinite(action.seek) && Number.isFinite(m.duration)) {
      m.currentTime = Math.max(0, Math.min(m.duration, action.seek));
    } else if (Number.isFinite(action.volume)) {
      m.volume = Math.max(0, Math.min(1, action.volume));
      if (m.volume) m.muted = false;
    } else if (Number.isFinite(action.rate)) {
      m.playbackRate = Math.max(0.5, Math.min(2, action.rate));
    }
  } catch (_) {}
  return JSON.stringify(Object.assign(data, {
    available: true, paused: m.paused || m.ended, time: m.currentTime, duration: m.duration,
    volume: m.muted ? 0 : m.volume, rate: m.playbackRate, picture, floating: floating()
  }));
})(/*ACTION*/)
