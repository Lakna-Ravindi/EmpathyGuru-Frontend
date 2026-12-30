import PopupTemplateShell from "./PopupTemplateShell";
import { isHtmlIframeActivity, POPUP_TEMPLATE_CATEGORIES } from "./popupTemplateResolver";

export default function PracticePopupTemplate({
  activity,
  modalRef,
  modalClassName: extraModalClassName = "",
  isSubmitting,
  onClose,
  header,
  children,
}) {
  const hasIframe = isHtmlIframeActivity(activity);
  const baseClassName = hasIframe
    ? "activity-popup-modal--practice activity-popup-modal--has-iframe"
    : "activity-popup-modal--practice";

  return (
    <PopupTemplateShell
      templateCategory={POPUP_TEMPLATE_CATEGORIES.PRACTICE}
      modalRef={modalRef}
      modalClassName={`${baseClassName} ${extraModalClassName}`.trim()}
      isSubmitting={isSubmitting}
      onClose={onClose}
      header={header}
    >
      {children}
    </PopupTemplateShell>
  );
}
