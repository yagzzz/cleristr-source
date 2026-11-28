const endpoint = new URL(process.env.AUTOMATION_TICK_URL || "http://127.0.0.1:3000/api/internal/automation");
if (endpoint.protocol !== "http:" || endpoint.hostname !== "127.0.0.1" || endpoint.pathname !== "/api/internal/automation") {
  throw new Error("Automation worker endpoint must be loopback.");
}
const secret = process.env.CRON_SECRET;
if (!secret || secret.length < 32) throw new Error("Automation worker secret is missing.");
const response = await fetch(endpoint, {
  method: "POST", redirect: "error", signal: AbortSignal.timeout(120_000),
  headers: { authorization: `Bearer ${secret}` },
});
if (!response.ok) throw new Error(`Automation tick failed: ${response.status}`);
const result = await response.json();
if (result.processed > 0) console.info(JSON.stringify({ event: "automation.tick", processed: result.processed }));
