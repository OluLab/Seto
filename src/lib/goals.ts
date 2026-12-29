import type { Tables } from "./database.types";
import { savingsPlan } from "./savings";
import { createClient, must } from "./supabase/server";

export type Goal = Tables<"goals"> & { saved: number; plan: ReturnType<typeof savingsPlan> };

/** Goals with their balance worked out, soonest target date first. */
export async function loadGoals(today: string): Promise<Goal[]> {
  const supabase = await createClient();
  const [goals, balances] = await Promise.all([
    must(supabase.from("goals").select("*").order("target_date", { nullsFirst: false }).order("created_at")),
    must(supabase.from("goal_balances").select("goal_id, balance_pence")),
  ]);
  const saved = new Map(balances.map((b) => [b.goal_id, b.balance_pence ?? 0]));
  return goals.map((goal) => {
    const balance = saved.get(goal.id) ?? 0;
    return { ...goal, saved: balance, plan: savingsPlan({ target: goal.target_pence, saved: balance, date: goal.target_date }, today) };
  });
}
