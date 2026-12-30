import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  exitDocumentFullscreen,
  getFullscreenElement,
  isFullscreenSupported,
  requestElementFullscreen,
  subscribeFullscreenChange,
} from "../utils/fullscreen.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(__dirname, "..");

test("fullscreen helpers detect support, request/exit fullscreen, and subscribe to changes", async () => {
  const prevDocument = globalThis.document;
  const listeners = new Map();
  let currentFullscreenEl = null;

  globalThis.document = {
    get fullscreenElement() {
      return currentFullscreenEl;
    },
    addEventListener(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
    },
    removeEventListener(event, fn) {
      listeners.get(event)?.delete(fn);
    },
    async exitFullscreen() {
      currentFullscreenEl = null;
    },
  };

  try {
    assert.equal(isFullscreenSupported(null), false);
    assert.equal(isFullscreenSupported({}), false);

    const target = {
      async requestFullscreen() {
        currentFullscreenEl = target;
      },
    };
    assert.equal(isFullscreenSupported(target), true);
    assert.equal(getFullscreenElement(), null);

    let changeCount = 0;
    const unsubscribe = subscribeFullscreenChange(() => {
      changeCount += 1;
    });

    await requestElementFullscreen(target);
    assert.equal(getFullscreenElement(), target);

    for (const fn of listeners.get("fullscreenchange") || []) {
      fn();
    }
    assert.equal(changeCount, 1);

    await exitDocumentFullscreen();
    assert.equal(getFullscreenElement(), null);

    unsubscribe();
    assert.equal(listeners.get("fullscreenchange")?.size ?? 0, 0);
  } finally {
    globalThis.document = prevDocument;
  }
});

test("HTML activity opens as a proper popup and places Full Screen toggle in the Skill/Objective preview card header", () => {
  const modalSource = fs.readFileSync(
    path.join(srcDir, "components/chat/ActivityPopupModal.jsx"),
    "utf8",
  );
  const previewPageSource = fs.readFileSync(
    path.join(srcDir, "pages/ActivityPreviewPage.jsx"),
    "utf8",
  );
  const popupCssSource = fs.readFileSync(
    path.join(srcDir, "components/chat/popupTemplates/PopupTemplates.css"),
    "utf8",
  );
  const compassionSource = fs.readFileSync(
    path.join(srcDir, "components/content/CompassionInAction.jsx"),
    "utf8",
  );

  // No separate toolbar inside Skill8HtmlActivityFrame
  assert.doesNotMatch(compassionSource, /skill8-fullscreen-btn|skill8-iframe-toolbar/);

  // Full Screen button is in PreviewPopupHeader actions on both modal and preview page
  assert.match(modalSource, /useElementFullscreen/);
  assert.match(modalSource, /isFullscreen \? "Exit Full Screen" : "Full Screen"/);
  assert.match(modalSource, /getFullscreenElement\(\)/);
  assert.match(modalSource, /showBottomClose=\{false\}/);

  assert.match(previewPageSource, /useElementFullscreen/);
  assert.match(previewPageSource, /isFullscreen \? "Exit Full Screen" : "Full Screen"/);

  // Popup opens as a bounded modal by default and expands only when fullscreen is toggled
  assert.match(
    popupCssSource,
    /\.activity-popup-modal\.activity-popup-modal--html-activity\s*\{\s*width:\s*min\(92vw,\s*1140px\);/,
  );
  assert.match(
    popupCssSource,
    /\.activity-popup-modal\.activity-popup-modal--fullscreen/,
  );
  assert.match(
    popupCssSource,
    /\.activity-preview-card--fullscreen/,
  );
});
