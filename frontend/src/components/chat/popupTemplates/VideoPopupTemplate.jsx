import PopupTemplateShell from "./PopupTemplateShell";
import { POPUP_TEMPLATE_CATEGORIES } from "./popupTemplateResolver";

export default function VideoPopupTemplate({
  modalRef,
  modalClassName = "",
  isSubmitting,
  onClose,
  header,
  children,
}) {
  return (
    <PopupTemplateShell
      templateCategory={POPUP_TEMPLATE_CATEGORIES.VIDEO}
      modalRef={modalRef}
      modalClassName={`activity-popup-modal--video ${modalClassName}`.trim()}
      isSubmitting={isSubmitting}
      onClose={onClose}
      header={header}
    >
      {children}
    </PopupTemplateShell>
  );
}
