import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info, x-algopace-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const token = request.headers.get("x-algopace-token") || "";
  const slug = (await request.json().catch(() => null))?.slug;
  if (!token || typeof slug !== "string" || !/^[a-z0-9-]{1,140}$/.test(slug)) {
    return jsonResponse({ error: "A valid extension token and LeetCode problem slug are required." }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return jsonResponse({ error: "Server configuration is missing." }, 500);
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: pairing, error: pairingError } = await serviceClient.from("extension_tokens")
    .select("user_id")
    .eq("token_hash", await hashToken(token))
    .is("revoked_at", null)
    .maybeSingle();
  if (pairingError || !pairing) return jsonResponse({ error: "Extension token is invalid or has been rotated." }, 401);

  const [sheetsResult, membershipsResult] = await Promise.all([
    serviceClient.from("sheets")
      .select("id, owner_id, visibility, is_system")
      .is("archived_at", null),
    serviceClient.from("sheet_permissions")
      .select("sheet_id, permission")
      .eq("user_id", pairing.user_id),
  ]);
  if (sheetsResult.error || membershipsResult.error) {
    return jsonResponse({ error: "Could not look up accessible sheets." }, 500);
  }

  const memberSheetIds = new Set((membershipsResult.data || [])
    .filter((membership) => membership.permission !== "blocked")
    .map((membership) => membership.sheet_id));
  const blockedSheetIds = new Set((membershipsResult.data || [])
    .filter((membership) => membership.permission === "blocked")
    .map((membership) => membership.sheet_id));
  const accessibleSheetIds = (sheetsResult.data || [])
    .filter((sheet) => sheet.is_system
      || sheet.owner_id === pairing.user_id
      || (!blockedSheetIds.has(sheet.id)
        && (sheet.visibility === "public" || memberSheetIds.has(sheet.id))))
    .map((sheet) => sheet.id);
  if (!accessibleSheetIds.length) return jsonResponse({ error: "No accessible sheets were found." }, 404);

  const [questionResult, mappingCandidates] = await Promise.all([
    serviceClient.from("questions")
      .select("id")
      .eq("leetcode_slug", slug)
      .is("archived_at", null)
      .in("sheet_id", accessibleSheetIds),
    serviceClient.from("user_progress")
      .select("question_id")
      .eq("user_id", pairing.user_id)
      .eq("leetcode_slug", slug),
  ]);
  if (questionResult.error || mappingCandidates.error) {
    return jsonResponse({ error: "Could not look up this question." }, 500);
  }

  const mappedQuestionIds = (mappingCandidates.data || []).map((mapping) => mapping.question_id);
  const accessibleMappings = mappedQuestionIds.length
    ? await serviceClient.from("questions")
      .select("id")
      .is("archived_at", null)
      .in("sheet_id", accessibleSheetIds)
      .in("id", mappedQuestionIds)
    : { data: [], error: null };
  if (accessibleMappings.error) return jsonResponse({ error: "Could not look up this question." }, 500);

  const questionIds = [...new Set([
    ...(questionResult.data || []).map((question) => question.id),
    ...(accessibleMappings.data || []).map((question) => question.id),
  ])];
  if (!questionIds.length) return jsonResponse({ error: "This LeetCode problem is not mapped to your sheet yet." }, 404);
  const { data: existing, error: progressError } = await serviceClient.from("user_progress")
    .select("question_id, attempts, confidence, notes, practice_dates, next_review, leetcode_slug")
    .eq("user_id", pairing.user_id)
    .in("question_id", questionIds);
  if (progressError) return jsonResponse({ error: "Could not read existing practice progress." }, 500);

  const today = new Date().toISOString().slice(0, 10);
  const existingById = new Map((existing || []).map((record) => [record.question_id, record]));
  const updates = questionIds.map((questionId) => {
    const previous = existingById.get(questionId);
    return {
      user_id: pairing.user_id,
      question_id: questionId,
      status: "solved",
      attempts: Math.max(previous?.attempts || 0, 1),
      confidence: previous?.confidence || 0,
      notes: previous?.notes || "",
      last_practiced: today,
      practice_dates: [...new Set([...(previous?.practice_dates || []), today])],
      next_review: previous?.next_review || null,
      leetcode_slug: previous?.leetcode_slug || null,
      updated_at: new Date().toISOString(),
    };
  });
  const { error: saveError } = await serviceClient.from("user_progress")
    .upsert(updates, { onConflict: "user_id,question_id" });
  if (saveError) return jsonResponse({ error: "Could not update practice progress." }, 500);
  return jsonResponse({ updated: questionIds.length });
});
