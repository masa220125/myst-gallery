import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";

const eventSchema = z.object({
  event_name: z.enum([
    "view_artwork",
    "play_craft_video",
    "click_digital_seal",
    "click_whatsapp_cta",
    "start_inquiry_form",
    "submit_inquiry_form",
    "switch_language",
  ]),
  artwork_id: z.string().uuid().nullable().optional(),
  locale: z.enum(["en", "ja"]),
});

export async function POST(request: NextRequest) {
  try {
    const rawText = await request.text();
    if (rawText.length > 2048) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }

    let body: unknown;
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    }

    const supabase = createServiceRoleClient();
    const { error } = await supabase.from("analytics_events").insert({
      event_name: parsed.data.event_name,
      artwork_id: parsed.data.artwork_id ?? null,
      locale: parsed.data.locale,
    });

    if (error) {
      return NextResponse.json({ ok: false }, { status: 500 });
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
