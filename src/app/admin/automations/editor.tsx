"use client";

import { useActionState, useRef, useState } from "react";
import type { Workflow, WorkflowStep } from "@/modules/marketing/workflow";
import { Field, Select } from "../fields";
import { EmailBlockEditor } from "./email-block-editor";
import { saveAutomation } from "./actions";

const defaults: Record<WorkflowStep["type"], WorkflowStep> = {
  delay: { type: "delay", minutes: 1440 },
  no_purchase: { type: "no_purchase" },
  coupon: { type: "coupon", percent: 5, hours: 48 },
  email: { type: "email", subject: "", body: "" },
  revoke: { type: "revoke" },
};
const labels: Record<WorkflowStep["type"], string> = {
  delay: "Bekle", no_purchase: "Satın almadıysa devam et", coupon: "Tek kullanımlık kupon oluştur",
  email: "E-posta gönder", revoke: "Kuponu kapat",
};

export function AutomationEditor({ id, name, status, initial }: {
  id?: string; name?: string; status?: string; initial?: Workflow;
}) {
  const [result, action, saving] = useActionState(saveAutomation, { message: "" });
  const nextKey = useRef(initial?.steps.length ?? 0);
  const [steps, setSteps] = useState(() => (initial?.steps ?? []).map((step, key) => ({ step, key })));
  const [trigger, setTrigger] = useState<Workflow["trigger"]>(initial?.trigger ?? "cart.abandoned");
  const [delay, setDelay] = useState(initial?.abandonAfterMinutes ?? 60);
  const drag = useRef<number | null>(null);
  function move(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || from >= steps.length || to >= steps.length) return;
    setSteps((items) => {
      const reordered = [...items];
      const [entry] = reordered.splice(from, 1);
      reordered.splice(to, 0, entry);
      return reordered;
    });
  }
  return <form action={action} className="mt-4 grid gap-4">
    <input type="hidden" name="id" value={id ?? ""} />
    <input type="hidden" name="definition" value={JSON.stringify({ trigger, abandonAfterMinutes: delay, steps: steps.map(({ step }) => step) })} />
    <Field label="Akış adı" name="name" required defaultValue={name} />
    <Select label="Tetikleyici" value={trigger} onChange={(event) => setTrigger(event.target.value as Workflow["trigger"])}>
      <option value="cart.abandoned">Sepet terk edildi</option><option value="customer.email_verified">E-posta doğrulandı</option>
    </Select>
    {trigger === "cart.abandoned" && <Field label="Sepet hareketsizliği (dakika)" type="number" min={1} max={10080} value={delay} onChange={(event) => setDelay(Number(event.target.value))} />}
    <ol className="grid gap-3">
      {steps.map(({ step, key }, index) => {
        const update = (value: WorkflowStep) => setSteps((items) => items.map((item) => item.key === key ? { ...item, step: value } : item));
        return <li key={key} className="grid gap-3 border border-black/15 p-4" onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => { event.preventDefault(); if (drag.current !== null) move(drag.current, index); drag.current = null; }}>
          <div className="flex flex-wrap items-center gap-3">
            <span draggable onDragStart={(event) => { event.dataTransfer.setData("text/plain", String(index)); drag.current = index; }}
              onDragEnd={() => { drag.current = null; }} className="cursor-grab font-bold">{index + 1}. {labels[step.type]}</span>
            <button type="button" disabled={index === 0} onClick={() => move(index, index - 1)}>Yukarı</button>
            <button type="button" disabled={index === steps.length - 1} onClick={() => move(index, index + 1)}>Aşağı</button>
            <button type="button" onClick={() => setSteps((items) => items.filter((item) => item.key !== key))}>Kaldır</button>
          </div>
          {step.type === "delay" && <Field label="Dakika" type="number" min={1} max={43200} value={step.minutes} onChange={(e) => update({ ...step, minutes: Number(e.target.value) })} />}
          {step.type === "coupon" && <div className="grid gap-3 sm:grid-cols-2">
            <Field label="İndirim yüzdesi" type="number" min={1} max={95} value={step.percent} onChange={(e) => update({ ...step, percent: Number(e.target.value) })} />
            <Field label="Geçerlilik (saat)" type="number" min={1} max={720} value={step.hours} onChange={(e) => update({ ...step, hours: Number(e.target.value) })} />
          </div>}
          {step.type === "email" && <>
            <Field label="E-posta konusu" value={step.subject} onChange={(e) => update({ ...step, subject: e.target.value })} />
            <label>E-posta metni<textarea className="admin-input min-h-32" value={step.body} onChange={(e) => update({ ...step, body: e.target.value })} /></label>
            <EmailBlockEditor blocks={step.blocks ?? []} onChange={(blocks) => update({ ...step, blocks })} />
            <p className="text-sm text-muted"><code>{"{{coupon.code}}"}</code> · <code>{"{{coupon.expiresAt}}"}</code> · <code>{"{{customer.name}}"}</code></p>
          </>}
        </li>;
      })}
    </ol>
    <div className="flex flex-wrap gap-2">{Object.entries(labels).map(([type, label]) => <button key={type} type="button" className="secondary-button"
      disabled={steps.length >= 15} onClick={() => { const key = nextKey.current++; setSteps((items) => [...items, { step: defaults[type as WorkflowStep["type"]], key }]); }}>{label}</button>)}</div>
    <Select label="Durum" name="status" defaultValue={status ?? "draft"}><option value="draft">Taslak</option><option value="active">Etkin</option><option value="paused">Duraklatıldı</option></Select>
    <button className="primary-button justify-self-start" disabled={saving}>Akışı kaydet</button>
    {result.message && <p role="status">{result.message}</p>}
  </form>;
}
