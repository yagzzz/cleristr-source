import { z } from "zod";

const int = (max: number) => z.number().int().min(1).max(max);
const block = z.discriminatedUnion("type", [
  z.object({ type: z.literal("heading"), text: z.string().trim().min(1).max(160) }),
  z.object({ type: z.literal("text"), text: z.string().trim().min(1).max(1200) }),
  z.object({ type: z.literal("button"), text: z.string().trim().min(1).max(160),
    href: z.url({ protocol: /^https$/ }).max(500) }),
]);
export type EmailBlock = z.infer<typeof block>;

export const workflowStep = z.discriminatedUnion("type", [
  z.object({ type: z.literal("delay"), minutes: int(43200) }),
  z.object({ type: z.literal("no_purchase") }),
  z.object({ type: z.literal("coupon"), percent: int(95), hours: int(720) }),
  z.object({ type: z.literal("email"), subject: z.string().trim().min(1).max(150), body: z.string().trim().max(8000), blocks: z.array(block).max(8).optional() }),
  z.object({ type: z.literal("revoke") }),
]);
export const workflow = z.object({
  trigger: z.enum(["customer.email_verified", "cart.abandoned"]),
  abandonAfterMinutes: int(10080),
  steps: z.array(workflowStep).min(1).max(15),
}).superRefine(({ steps }, ctx) => {
  let coupon = false;
  steps.forEach((step, index) => {
    if (step.type === "coupon") coupon = true;
    if (step.type === "revoke") coupon = false;
    if (step.type === "email" && !step.body && !step.blocks?.length) {
      ctx.addIssue({ code: "custom", path: ["steps", index], message: "E-posta metni veya bir tasarım bloğu ekle." });
    }
    if (step.type === "email" && !coupon && emailNeedsCoupon(step)) {
      ctx.addIssue({ code: "custom", path: ["steps", index], message: "Kupon alanı için önce bir kupon adımı ekle." });
    }
  });
});
export type Workflow = z.infer<typeof workflow>;
export type WorkflowStep = z.infer<typeof workflowStep>;

export function renderWorkflowText(template: string, values: Record<string, string>) {
  return template.replace(/\{\{([a-zA-Z.]+)\}\}/g, (original, key: string) => Object.hasOwn(values, key) ? values[key] : original);
}

type EmailStep = Extract<WorkflowStep, { type: "email" }>;

export function emailNeedsCoupon(step: EmailStep) {
  return [step.subject, step.body, ...(step.blocks ?? []).map((item) => item.text)]
    .some((text) => /\{\{coupon\.(code|expiresAt)\}\}/.test(text));
}

function escapeHtml(value: string) {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, (character) => entities[character]);
}

export function renderWorkflowEmail(step: EmailStep, values: Record<string, string>, unsubscribe: string) {
  const subject = renderWorkflowText(step.subject, values).replace(/[\r\n]/g, " ");
  const body = renderWorkflowText(step.body, values);
  const optOut = `Abonelikten çık: ${unsubscribe}`;
  if (!step.blocks?.length) return { subject, text: `${body}\n\n${optOut}` };

  const blocks = step.blocks.map((item) => ({ ...item, text: renderWorkflowText(item.text, values) }));
  const text = [body, ...blocks.map((item) => item.type === "button" ? `${item.text}: ${item.href}` : item.text), optOut]
    .filter(Boolean).join("\n\n");
  const htmlBlocks = blocks.map((item) => {
    const escaped = escapeHtml(item.text).replace(/\n/g, "<br>");
    switch (item.type) {
      case "heading": return `<h2>${escaped}</h2>`;
      case "text": return `<p>${escaped}</p>`;
      case "button": return `<p><a style="display:inline-block;background:#141414;color:#fff;padding:12px 18px;text-decoration:none" href="${escapeHtml(item.href)}">${escaped}</a></p>`;
    }
  });
  const html = `<div style="font:16px Arial,sans-serif;color:#141414;line-height:1.5">${body ? `<p>${escapeHtml(body).replace(/\n/g, "<br>")}</p>` : ""}${htmlBlocks.join("")}<p><a href="${escapeHtml(unsubscribe)}">Abonelikten çık</a></p></div>`;
  return { subject, text, html };
}
