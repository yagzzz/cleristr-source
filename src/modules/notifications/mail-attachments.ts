export const maxMailAttachments = 10;
export const maxMailAttachmentBytes = 5 * 1024 * 1024;
export const mailAttachmentLimit = "En fazla 10 dosya, toplam 5 MB.";

export function mailAttachmentError(files: readonly File[]) {
  if (files.length > maxMailAttachments || files.reduce((sum, file) => sum + file.size, 0) > maxMailAttachmentBytes) {
    return mailAttachmentLimit;
  }
  if (files.some((file) => file.size === 0)) return "Boş dosya eklenemez.";
  return "";
}

export function previewImageType(value?: string | null) {
  const type = value?.split(";", 1)[0].trim().toLowerCase();
  return type && ["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"].includes(type) ? type : null;
}

export function mailAttachmentPath(folder: "inbox" | "sent", messageId: string, attachmentId: string, preview = false) {
  const query = new URLSearchParams({ folder, message: messageId, file: attachmentId });
  if (preview) query.set("preview", "1");
  return `/admin/mail/attachment?${query}`;
}
