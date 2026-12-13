import type { TelemetryEvent } from "./types";

/** Strip hidden grading fields (anything starting with "_") before players or rules see an event. */
export function sanitize(e: TelemetryEvent): TelemetryEvent {
  const fields: TelemetryEvent["fields"] = {};
  for (const [k, v] of Object.entries(e.fields)) if (!k.startsWith("_")) fields[k] = v;
  return { ...e, fields };
}
