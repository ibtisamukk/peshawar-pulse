import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

interface IssueRow {
  id: string;
  title: string;
  category: string;
  area: string;
  status: string;
  confirmations_count: number;
  created_at: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  road_damage: "Road Damage",
  garbage: "Garbage & Sanitation",
  streetlight: "Broken Streetlights",
  water: "Water Supply",
  traffic: "Traffic Congestion",
  power: "Power Outage",
  other: "Other Civic Issue",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error("Missing SUPABASE_URL or SUPABASE_ANON_KEY in Edge runtime");
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    const { data: issues, error } = await supabase
      .from("issues")
      .select("id, title, category, area, status, confirmations_count, created_at")
      .order("confirmations_count", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) throw error;

    const rows = (issues ?? []) as IssueRow[];
    const active = rows.filter((r) => r.status === "active");
    const resolved = rows.filter((r) => r.status === "resolved");
    const totalConfirmations = rows.reduce(
      (sum, r) => sum + (r.confirmations_count || 0),
      0
    );

    // Top hotspot issue
    const topIssue = active[0] ?? null;

    // Dominant category among active issues
    const categoryTotals = new Map<string, number>();
    const areaTotals = new Map<string, number>();
    for (const r of active) {
      categoryTotals.set(
        r.category,
        (categoryTotals.get(r.category) ?? 0) + r.confirmations_count
      );
      areaTotals.set(
        r.area,
        (areaTotals.get(r.area) ?? 0) + r.confirmations_count
      );
    }

    let topCategory = "road_damage";
    let topCategoryScore = 0;
    for (const [cat, score] of categoryTotals.entries()) {
      if (score > topCategoryScore) {
        topCategory = cat;
        topCategoryScore = score;
      }
    }

    let topArea = "Peshawar";
    let topAreaScore = 0;
    for (const [area, score] of areaTotals.entries()) {
      if (score > topAreaScore) {
        topArea = area;
        topAreaScore = score;
      }
    }

    const totalCount = rows.length;
    const resolutionRate =
      totalCount > 0 ? Math.round((resolved.length / totalCount) * 100) : 100;

    // City Pulse Alert Level based on active confirmed hotspots
    const criticalCount = active.filter((r) => r.confirmations_count >= 5).length;
    const pulseStatus =
      criticalCount >= 2
        ? "HIGH ALERT"
        : active.length >= 3
          ? "ELEVATED"
          : "STEADY";

    const headline = topIssue
      ? `${topArea} leads Peshawar alerts (${topAreaScore} verifications) · Top issue: "${topIssue.title}" (${topIssue.confirmations_count}x confirmed)`
      : "All quiet across Peshawar — no active civic alerts right now.";

    const payload = {
      city: "Peshawar, KP",
      pulse_status: pulseStatus,
      headline,
      active_count: active.length,
      resolved_count: resolved.length,
      total_confirmations: totalConfirmations,
      resolution_rate: resolutionRate,
      top_area: topArea,
      top_area_confirmations: topAreaScore,
      top_category: CATEGORY_LABELS[topCategory] ?? topCategory,
      top_issue_id: topIssue?.id ?? null,
      generated_at: new Date().toISOString(),
      runtime: "Supabase Edge Functions (Deno)",
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown Edge error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
