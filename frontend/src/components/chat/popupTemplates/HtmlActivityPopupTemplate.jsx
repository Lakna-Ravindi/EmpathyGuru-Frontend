import PopupTemplateShell from "./PopupTemplateShell";
import { POPUP_TEMPLATE_CATEGORIES } from "./popupTemplateResolver";

export default function HtmlActivityPopupTemplate({
  modalRef,
  modalClassName = "",
  isSubmitting,
  onClose,
  header,
  children,
}) {
  return (
    <PopupTemplateShell
      templateCategory={POPUP_TEMPLATE_CATEGORIES.HTML_ACTIVITY}
      modalRef={modalRef}
      modalClassName={`activity-popup-modal--html-activity ${modalClassName}`.trim()}
      isSubmitting={isSubmitting}
      onClose={onClose}
      header={header}
    >
      {children}
    </PopupTemplateShell>
  );
}
