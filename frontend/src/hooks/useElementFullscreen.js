import { useCallback, useEffect, useState } from "react";
import {
  exitDocumentFullscreen,
  getFullscreenElement,
  isFullscreenSupported,
  requestElementFullscreen,
  subscribeFullscreenChange,
} from "../utils/fullscreen";

/**
 * Manages native Fullscreen API for a container element with a CSS fixed-viewport
 * fallback when the browser restricts or does not support element fullscreen.
 */
export function useElementFullscreen(containerRef) {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isFallbackFullscreen, setIsFallbackFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => {
      const target = containerRef.current;
      const fsEl = getFullscreenElement();
      setIsNativeFullscreen(Boolean(target && fsEl === target));
    };
    sync();
    return subscribeFullscreenChange(sync);
  }, [containerRef]);

  useEffect(() => {
    if (!isFallbackFullscreen || typeof document === "undefined") return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setIsFallbackFullscreen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
    };
  }, [isFallbackFullscreen]);

  const isFullscreen = isNativeFullscreen || isFallbackFullscreen;

  const toggleFullscreen = useCallback(() => {
    const target = containerRef.current;
    if (!target) return;

    if (isNativeFullscreen || isFallbackFullscreen) {
      if (getFullscreenElement()) {
        exitDocumentFullscreen().catch(() => {});
      }
      setIsFallbackFullscreen(false);
      return;
    }

    if (isFullscreenSupported(target)) {
      requestElementFullscreen(target).catch(() => {
        setIsFallbackFullscreen(true);
      });
    } else {
      setIsFallbackFullscreen(true);
    }
  }, [containerRef, isNativeFullscreen, isFallbackFullscreen]);

  return {
    isFullscreen,
    isNativeFullscreen,
    isFallbackFullscreen,
    toggleFullscreen,
  };
}

