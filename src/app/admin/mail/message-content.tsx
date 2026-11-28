import "server-only";
import { createElement, type ReactNode } from "react";
import { defaultTreeAdapter as tree, parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { isAccountSecurityMail, type MailDetail } from "@/modules/notifications/mailbox";
import { MailImagePreview } from "./image-preview";

const styles: Record<string, string> = {
  h1: "mb-3 text-2xl font-bold", h2: "mb-3 text-xl font-bold", h3: "mb-2 text-lg font-semibold",
  p: "mb-3", div: "mb-2", blockquote: "my-3 border-l-2 border-zinc-300 pl-3 text-zinc-600",
  ul: "mb-3 list-disc pl-5", ol: "mb-3 list-decimal pl-5", li: "mb-1",
  table: "my-3 w-full border-collapse", td: "border border-zinc-200 p-2", th: "border border-zinc-200 p-2 text-left",
  pre: "my-3 whitespace-pre-wrap rounded-lg bg-zinc-100 p-3",
  code: "rounded bg-zinc-100 px-1", strong: "font-semibold", b: "font-semibold",
  a: "underline decoration-zinc-400 underline-offset-2", hr: "my-4 border-zinc-200",
};

const allowed = new Set([...Object.keys(styles), "span", "em", "i", "u", "br", "tbody", "thead", "tfoot", "tr"]);
const discard = new Set(["script", "style", "iframe", "object", "embed", "template", "noscript", "svg", "math", "head", "title"]);

type InlineImages = Map<string, { src: string; name: string }>;

function renderNode(node: DefaultTreeAdapterTypes.ChildNode, key: number, depth: number, images: InlineImages): ReactNode {
  if (depth > 40) return null;
  if (tree.isTextNode(node)) return node.value;
  if (!tree.isElementNode(node) || discard.has(node.tagName)) return null;
  if (node.tagName === "img") {
    const src = node.attrs.find(({ name }) => name === "src")?.value.trim() || "";
    const attachment = /^cid:/i.test(src) ? images.get(src.slice(4).replace(/^<|>$/g, "")) : undefined;
    const alt = node.attrs.find(({ name }) => name === "alt")?.value;
    return attachment ? <MailImagePreview key={key} src={attachment.src} name={alt || attachment.name} />
      : /^https?:|^\/\//i.test(src) ? <span key={key} className="text-xs text-zinc-500">[Harici resim gizli]</span> : null;
  }
  const children = node.childNodes.map((child, index) => renderNode(child, index, depth + 1, images));
  if (node.tagName === "br" || node.tagName === "hr") return createElement(node.tagName, { key, className: styles[node.tagName] });
  const tag = allowed.has(node.tagName) && node.tagName !== "a" ? node.tagName : "span";
  return createElement(tag, { key, className: styles[node.tagName] }, children);
}

export function MessageContent({ message, images }: { message: MailDetail; images: InlineImages }) {
  if (isAccountSecurityMail(message)) {
    return <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
      Hesap güvenliği için doğrulama, parola yenileme ve yönetici daveti bağlantıları burada gösterilmez.
    </p>;
  }

  if (message.html?.trim()) {
    const preview = parseFragment(message.html.slice(0, 180_000));
    return <div className="overflow-x-auto break-words text-sm leading-7 text-zinc-800">
      {preview.childNodes.map((node, index) => renderNode(node, index, 0, images))}
      {message.html.length > 180_000 && <p className="text-sm text-zinc-500">İleti önizleme sınırına ulaştı.</p>}
    </div>;
  }
  if (message.text?.trim()) return <div className="whitespace-pre-wrap break-words text-sm leading-7 text-zinc-800">{message.text}</div>;
  return <p className="text-sm text-zinc-500">Bu iletinin gövdesi sağlayıcıda bulunamadı.</p>;
}
