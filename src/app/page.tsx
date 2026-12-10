import { PeshawarPulseApp } from "@/components/PeshawarPulseApp";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Issue } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialIssues: Issue[] = [];

  try {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from("issues")
        .select("*")
        .order("confirmations_count", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(150);
      if (data) {
        initialIssues = data as Issue[];
      }
    }
  } catch {
    // Gracefully render client shell if initial SSR fetch encounters a transient error
  }

  return <PeshawarPulseApp initialIssues={initialIssues} />;
}
