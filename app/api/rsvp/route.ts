import { WEDDING } from "@/lib/wedding";

type RsvpInput = {
  name: string;
  events: string[];
  guests: number;
  note: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function jsonError(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError("Please check your RSVP and try again.", 400);
  }

  if (!isRecord(payload)) {
    return jsonError("Please check your RSVP and try again.", 400);
  }

  const { name, events, guests, note } = payload;
  const validEventKeys = new Set(WEDDING.events.map((event) => event.key));

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100 ||
    !Array.isArray(events) ||
    events.length === 0 ||
    !events.every((event): event is string => typeof event === "string" && validEventKeys.has(event)) ||
    new Set(events).size !== events.length ||
    typeof guests !== "number" ||
    !Number.isInteger(guests) ||
    guests < 1 ||
    guests > 12 ||
    typeof note !== "string" ||
    note.length > 1000
  ) {
    return jsonError("Please check your RSVP and try again.", 400);
  }

  const webAppUrl = process.env.GOOGLE_SHEETS_WEB_APP_URL;
  if (!webAppUrl) {
    return jsonError("RSVP submissions are not configured yet. Please contact the hosts.", 503);
  }

  let endpoint: URL;
  try {
    endpoint = new URL(webAppUrl);
  } catch {
    console.error("GOOGLE_SHEETS_WEB_APP_URL is not a valid URL");
    return jsonError("RSVP submissions are temporarily unavailable. Please try again later.", 503);
  }

  if (
    endpoint.protocol !== "https:" ||
    endpoint.hostname !== "script.google.com" ||
    !endpoint.pathname.startsWith("/macros/s/") ||
    !endpoint.pathname.endsWith("/exec")
  ) {
    console.error("GOOGLE_SHEETS_WEB_APP_URL must be a deployed Google Apps Script web app URL");
    return jsonError("RSVP submissions are temporarily unavailable. Please try again later.", 503);
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        events,
        guests,
        note: note.trim(),
      } satisfies RsvpInput),
      cache: "no-store",
    });
    const result: unknown = await response.json();

    if (!response.ok || !isRecord(result) || result.ok !== true) {
      console.error("Google Sheets rejected an RSVP", result);
      return jsonError("We couldn't save your reply. Please try again.", 502);
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Google Sheets RSVP request failed", error);
    return jsonError("We couldn't save your reply. Please try again.", 502);
  }
}
