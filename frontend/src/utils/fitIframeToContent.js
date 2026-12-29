const FIT_STYLE_ID = "activity-iframe-fit";

// The iframe is made as tall as its content, so its document must never scroll
// vertically itself. Horizontal scrolling stays available as an escape hatch
// for content that cannot shrink to a narrow popup.
const FIT_CSS = `
html { height: auto !important; min-height: 0 !important; overflow-x: auto !important; overflow-y: hidden !important; }
body { height: auto !important; min-height: 0 !important; overflow: visible !important; }
`;

function getLoadedDocument(iframe) {
  try {
    const doc = iframe.contentDocument;
    if (!doc?.body || doc.URL === "about:blank") return null;
    return doc;
  } catch {
    return null; // Cross-origin iframe: keep the CSS fallback height.
  }
}

const DRAG_EDGE_PX = 56;
const DRAG_SCROLL_STEP_PX = 10;

function findScroller(iframe) {
  for (let node = iframe.parentElement; node; node = node.parentElement) {
    if (
      node.scrollHeight > node.clientHeight
      && /auto|scroll/.test(getComputedStyle(node).overflowY)
    ) {
      return node;
    }
  }
  return document.scrollingElement;
}

/**
 * Drag-and-drop libraries inside the iframe auto-scroll their own document,
 * which no longer scrolls. Scroll the popup instead while a pointer is held
 * near its top or bottom edge.
 */
function enableDragAutoScroll(doc) {
  let direction = 0;
  let scroller = null;
  let frameRequest = 0;

  const step = () => {
    frameRequest = 0;
    if (!direction || !scroller) return;
    scroller.scrollTop += direction * DRAG_SCROLL_STEP_PX;
    frameRequest = requestAnimationFrame(step);
  };
  const stop = () => {
    direction = 0;
  };
  const handlePointerMove = (event) => {
    if (event.buttons !== 1 || doc.fullscreenElement) {
      stop();
      return;
    }
    // Translate the pointer position into app-window coordinates.
    let y = event.clientY;
    let frame = doc.defaultView?.frameElement;
    let outerFrame = frame;
    while (frame) {
      y += frame.getBoundingClientRect().top + frame.clientTop;
      outerFrame = frame;
      frame = frame.ownerDocument === document ? null : frame.ownerDocument.defaultView?.frameElement;
    }
    if (!outerFrame) return;
    scroller = findScroller(outerFrame);
    if (!scroller) return;
    const isPage = scroller === document.scrollingElement;
    const rect = scroller.getBoundingClientRect();
    const top = isPage ? 0 : rect.top;
    const bottom = isPage ? window.innerHeight : rect.bottom;
    direction = y < top + DRAG_EDGE_PX ? -1 : y > bottom - DRAG_EDGE_PX ? 1 : 0;
    if (direction && !frameRequest) frameRequest = requestAnimationFrame(step);
  };

  const stopEvents = ["pointerup", "pointercancel", "dragstart"];
  doc.addEventListener("pointermove", handlePointerMove, true);
  stopEvents.forEach((name) => doc.addEventListener(name, stop, true));
  return () => {
    stop();
    if (frameRequest) cancelAnimationFrame(frameRequest);
    doc.removeEventListener("pointermove", handlePointerMove, true);
    stopEvents.forEach((name) => doc.removeEventListener(name, stop, true));
  };
}

/**
 * Keeps a same-origin iframe (and any same-origin iframes nested in it) exactly
 * as tall as its content, so the surrounding popup or page is the only
 * vertical scroller. Returns a cleanup function.
 */
export function fitIframeToContent(iframe) {
  if (!iframe || typeof ResizeObserver === "undefined") return () => {};

  let releaseDocument = () => {};

  const bindDocument = () => {
    releaseDocument();
    releaseDocument = () => {};

    const doc = getLoadedDocument(iframe);
    if (!doc) {
      iframe.style.removeProperty("height");
      iframe.style.removeProperty("min-height");
      return;
    }

    if (!doc.getElementById(FIT_STYLE_ID)) {
      const style = doc.createElement("style");
      style.id = FIT_STYLE_ID;
      style.textContent = FIT_CSS;
      (doc.head || doc.documentElement).appendChild(style);
    }

    let frameRequest = 0;
    const nestedCleanups = new Map();

    const syncHeight = () => {
      frameRequest = 0;
      // While something inside is fullscreen the layout is not the popup layout.
      if (doc.fullscreenElement || document.fullscreenElement) return;
      const root = doc.documentElement;
      const isQuirks = doc.compatMode === "BackCompat";
      // body.scrollHeight also covers absolutely positioned overflow, but in
      // quirks mode it reports the viewport height and could never shrink.
      const contentHeight = Math.max(root.offsetHeight, isQuirks ? 0 : doc.body.scrollHeight);
      if (!contentHeight) return;
      const horizontalScrollbar = isQuirks
        ? 0
        : Math.max(0, iframe.clientHeight - root.clientHeight);
      const borders = iframe.offsetHeight - iframe.clientHeight;
      const nextHeight = `${Math.ceil(contentHeight + horizontalScrollbar + borders)}px`;
      if (iframe.style.height !== nextHeight) {
        iframe.style.minHeight = "0";
        iframe.style.height = nextHeight;
      }
    };

    const scheduleSync = () => {
      if (!frameRequest) frameRequest = requestAnimationFrame(syncHeight);
    };

    const syncNestedIframes = () => {
      for (const [nested, cleanup] of nestedCleanups) {
        if (!nested.isConnected) {
          cleanup();
          nestedCleanups.delete(nested);
        }
      }
      doc.querySelectorAll("iframe").forEach((nested) => {
        if (!nestedCleanups.has(nested)) {
          nestedCleanups.set(nested, fitIframeToContent(nested));
        }
      });
    };

    const resizeObserver = new ResizeObserver(scheduleSync);
    resizeObserver.observe(doc.documentElement);
    resizeObserver.observe(doc.body);

    const mutationObserver = new MutationObserver(() => {
      syncNestedIframes();
      scheduleSync();
    });
    mutationObserver.observe(doc.body, { childList: true, subtree: true });
    doc.addEventListener("fullscreenchange", scheduleSync);

    const disableDragAutoScroll = enableDragAutoScroll(doc);

    syncNestedIframes();
    syncHeight();

    releaseDocument = () => {
      if (frameRequest) cancelAnimationFrame(frameRequest);
      disableDragAutoScroll();
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      doc.removeEventListener("fullscreenchange", scheduleSync);
      nestedCleanups.forEach((cleanup) => cleanup());
      nestedCleanups.clear();
    };
  };

  iframe.addEventListener("load", bindDocument);
  if (getLoadedDocument(iframe)?.readyState === "complete") bindDocument();

  return () => {
    iframe.removeEventListener("load", bindDocument);
    releaseDocument();
  };
}
