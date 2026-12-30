export function getFullscreenElement() {
  if (typeof document === "undefined") return null;
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    null
  );
}

export function isFullscreenSupported(element) {
  if (!element) return false;
  return Boolean(
    element.requestFullscreen ||
      element.webkitRequestFullscreen ||
      element.mozRequestFullScreen ||
      element.msRequestFullscreen
  );
}

export function requestElementFullscreen(element) {
  if (!element) return Promise.reject(new Error("Missing fullscreen target"));
  const fn =
    element.requestFullscreen ||
    element.webkitRequestFullscreen ||
    element.mozRequestFullScreen ||
    element.msRequestFullscreen;
  if (typeof fn !== "function") {
    return Promise.reject(new Error("Fullscreen API not supported"));
  }
  try {
    const result = fn.call(element);
    return result && typeof result.then === "function"
      ? result
      : Promise.resolve();
  } catch (err) {
    return Promise.reject(err);
  }
}

export function exitDocumentFullscreen() {
  if (typeof document === "undefined") return Promise.resolve();
  const fn =
    document.exitFullscreen ||
    document.webkitExitFullscreen ||
    document.mozCancelFullScreen ||
    document.msExitFullscreen;
  if (typeof fn !== "function") return Promise.resolve();
  try {
    const result = fn.call(document);
    return result && typeof result.then === "function"
      ? result
      : Promise.resolve();
  } catch {
    return Promise.resolve();
  }
}

export function subscribeFullscreenChange(handler) {
  if (typeof document === "undefined" || typeof handler !== "function") {
    return () => {};
  }
  const events = [
    "fullscreenchange",
    "webkitfullscreenchange",
    "mozfullscreenchange",
    "MSFullscreenChange",
  ];
  events.forEach((evt) => document.addEventListener(evt, handler));
  return () => {
    events.forEach((evt) => document.removeEventListener(evt, handler));
  };
}

