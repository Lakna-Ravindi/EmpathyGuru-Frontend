import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { Maximize2, Minimize2, X } from "lucide-react";
import {
  detectActivityRendererType,
  getVideoContentFormat,
} from "../../utils/embeddedActivityMeta";
import { getActivityId } from "../../utils/activityPreview";
import { getFullscreenElement } from "../../utils/fullscreen";
import { useElementFullscreen } from "../../hooks/useElementFullscreen";
import ActivityRunner from "../content/ActivityRunner";
import PreviewPopupHeader from "../content/PreviewPopupHeader";
import "../../pages/ContentPage.css";
import {
  getPopupTemplateComponent,
  isHtmlIframeActivity,
  resolvePopupTemplateCategory,
} from "./popupTemplates";

export default function ActivityPopupModal(props) {
  const { isOpen, activity, isLoading = false, loadError = "" } = props;
  const activityId = getActivityId(activity);
  if (!isOpen || (!activity && !isLoading && !loadError)) return null;
  return <ActivityPopupModalContent key={`${activityId || "empty"}-${isOpen ? "open" : "closed"}`} {...props} />;
}

function ActivityPopupModalContent({
  isOpen,
  activity,
  isLoading = false,
  loadError = "",
  isCompleted = false,
  isSubmitting = false,
  submitError = "",
  continueLabel,
  savedReflection = "",
  quizScore = null,
  onSubmit,
  onInterruptToChat,
  onClose,
}) {
  const { t } = useTranslation();
  const resolvedContinueLabel = continueLabel || t("common.continue");
  const rendererType = detectActivityRendererType(activity);
  const templateCategory = resolvePopupTemplateCategory(activity);
  const PopupTemplate = getPopupTemplateComponent(templateCategory);
  const modalRef = useRef(null);
  const { isFullscreen, isFallbackFullscreen, toggleFullscreen } =
    useElementFullscreen(modalRef);
  const canFullscreen =
    isHtmlIframeActivity(activity) ||
    (rendererType === "video" && getVideoContentFormat(activity) === "html");

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousFocused = typeof document !== "undefined" ? document.activeElement : null;
    const previousOverflow = typeof document !== "undefined" ? document.body.style.overflow : "";
    if (typeof document !== "undefined") {
      document.body.style.overflow = "hidden";
    }

    const focusableSelector = [
      'a[href]',
      'button:not([disabled])',
      'textarea:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(", ");

    const focusTimer = typeof window !== "undefined"
      ? window.setTimeout(() => {
          const modalEl = modalRef.current;
          if (!modalEl) return;
          const focusables = modalEl.querySelectorAll(focusableSelector);
          if (focusables.length > 0) {
            focusables[0].focus();
          } else {
            modalEl.setAttribute("tabindex", "-1");
            modalEl.focus();
          }
        }, 0)
      : null;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSubmitting) {
        if (getFullscreenElement()) return;
        onClose?.();
        return;
      }
      if (event.key === "Tab" && modalRef.current) {
        const focusables = Array.from(modalRef.current.querySelectorAll(focusableSelector)).filter(
          (el) => el.offsetParent !== null,
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      if (focusTimer !== null) window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      if (typeof document !== "undefined") {
        document.body.style.overflow = previousOverflow;
      }
      if (previousFocused && typeof previousFocused.focus === "function") {
        previousFocused.focus();
      }
    };
  }, [isOpen, isSubmitting, onClose]);

  const isLearningContent = rendererType === "learning_content";

  const header = (
    <PreviewPopupHeader
      activity={activity}
      isLoading={isLoading}
      isCompleted={isCompleted}
      headingAs="h2"
      headingId="activity-modal-title"
      className="activity-popup-modal__header"
      actions={
        <div className="flex items-center gap-1 shrink-0">
          {canFullscreen && (
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-pressed={isFullscreen}
              aria-label={isFullscreen ? "Exit Full Screen" : "Full Screen"}
              title={isFullscreen ? "Exit Full Screen" : "Full Screen"}
              className="rounded-lg p-1.5 text-gray-500 hover:bg-white/80 hover:text-gray-800 transition-colors"
            >
              {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          )}
          <button
            type="button"
            onClick={() => !isSubmitting && onClose?.()}
            disabled={isSubmitting}
            aria-label={isLearningContent ? t("content.closeContent") : t("content.closeActivity")}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-white/80 hover:text-gray-700 transition-colors disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>
      }
    />
  );

  const fullscreenModalClasses = [
    isFullscreen ? "activity-popup-modal--fullscreen" : "",
    isFallbackFullscreen ? "is-fullscreen-fallback" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const modalContent = (
    <PopupTemplate
      activity={activity}
      modalRef={modalRef}
      modalClassName={fullscreenModalClasses}
      isSubmitting={isSubmitting}
      onClose={onClose}
      header={header}
    >
      <ActivityRunner
        activity={activity}
        isLoading={isLoading}
        loadError={loadError}
        isCompleted={isCompleted}
        isSubmitting={isSubmitting}
        submitError={submitError}
        continueLabel={resolvedContinueLabel}
        showBottomClose={false}
        savedReflection={savedReflection}
        quizScore={quizScore}
        onSubmit={onSubmit}
        onInterruptToChat={onInterruptToChat}
        onClose={onClose}
      />
    </PopupTemplate>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
}
