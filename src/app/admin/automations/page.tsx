import { desc } from "drizzle-orm";
import { db } from "@/db/client";
import { automationFlows, automationRuns } from "@/db/schema";
import { workflow } from "@/modules/marketing/workflow";
import { isEmailDeliveryConfigured } from "@/modules/notifications/email-provider";
import { getAdminViewer } from "../viewer";
import { AutomationEditor } from "./editor";

export default async function AutomationsPage() {
  await getAdminViewer("marketing.update");
  const [flows, runs] = await Promise.all([
    db.select().from(automationFlows).orderBy(desc(automationFlows.createdAt)),
    db.select({ id: automationRuns.id, flowId: automationRuns.flowId, status: automationRuns.status, nextRunAt: automationRuns.nextRunAt })
      .from(automationRuns).orderBy(desc(automationRuns.startedAt)).limit(30),
  ]);
  return <main className="site-container grid gap-5 py-8">
    <h1 className="text-3xl font-black">E-posta otomasyonları</h1>
    {!isEmailDeliveryConfigured() && <p role="status">E-posta sağlayıcısı bağlı değil. Akışları taslak olarak hazırlayabilirsin.</p>}
    <details className="border border-black/15 p-4" open><summary className="cursor-pointer font-bold">Yeni akış</summary><AutomationEditor /></details>
    {flows.map((flow) => {
      const parsed = workflow.safeParse(flow.definitionJson);
      return parsed.success && <details className="border border-black/15 p-4" key={flow.id}>
        <summary className="cursor-pointer font-bold">{flow.name} · {flow.status}</summary>
        <AutomationEditor id={flow.id} name={flow.name} status={flow.status} initial={parsed.data} />
      </details>;
    })}
    <h2 className="text-xl font-bold">Son çalışmalar</h2>
    <ul>{runs.map((run) => <li key={run.id}>{flows.find((flow) => flow.id === run.flowId)?.name} · {run.status} · {run.nextRunAt ?? "—"}</li>)}</ul>
  </main>;
}
