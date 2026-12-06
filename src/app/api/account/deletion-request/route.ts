import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { OPEN_DELETION_STATUSES, readDeletionConfirmation } from "@/lib/deletion-request";

export const dynamic = "force-dynamic";

/**
 * Requests a reviewed deletion. This does NOT delete an Auth account or
 * associated TEAM/Opportunity records. Account deletion may require a human
 * decision on third-party collaboration records and references.
 */
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const confirmation = await readDeletionConfirmation(request);
  if (!confirmation.ok) {
    return NextResponse.json({ error: confirmation.error }, { status: confirmation.status });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: existing, error: readError } = await supabase
    .from("account_deletion_requests").select("id,status,created_at")
    .eq("user_id", user.id).in("status", [...OPEN_DELETION_STATUSES]).order("created_at", { ascending: false })
    .limit(1).maybeSingle();
  if (readError) {
    return NextResponse.json({ error: "Deletion requests are temporarily unavailable." }, { status: 503 });
  }
  if (existing) return NextResponse.json({ request: existing, already_pending: true }, { headers: { "Cache-Control": "no-store" } });

  const { data: created, error: insertError } = await supabase.from("account_deletion_requests")
    .insert({ user_id: user.id })
    .select("id,status,created_at")
    .single();

  if (insertError || !created) {
    // The pending-request unique index may reject a simultaneous submit.
    const { data: pending } = await supabase
      .from("account_deletion_requests").select("id,status,created_at")
      .eq("user_id", user.id).in("status", [...OPEN_DELETION_STATUSES]).order("created_at", { ascending: false })
      .limit(1).maybeSingle();
    if (pending) return NextResponse.json({ request: pending, already_pending: true }, { headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({ error: "Could not submit the request." }, { status: 503 });
  }

  return NextResponse.json({ request: created }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
