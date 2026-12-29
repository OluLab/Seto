"use server";

import { revalidatePath } from "next/cache";
import { fail, validate, type Result } from "@/lib/result";
import { createClient, requireUser } from "@/lib/supabase/server";
import { goalSchema, id as idSchema, transactionSchema, type GoalInput, type TransactionInput } from "@/lib/validation";

const refresh = () => revalidatePath("/", "layout");

export async function saveGoal(input: GoalInput, id?: string): Promise<Result> {
  await requireUser();
  const { data, failure } = validate(goalSchema, input);
  if (!data) return failure;
  if (id && !idSchema.safeParse(id).success) return fail();
  const row = { name: data.name, target_pence: data.target, target_date: data.targetDate };
  const table = (await createClient()).from("goals");
  const { error } = id ? await table.update(row).eq("id", id) : await table.insert(row);
  if (error) return fail();
  refresh();
  return { ok: true };
}

export async function deleteGoal(id: string): Promise<Result> {
  await requireUser();
  if (!idSchema.safeParse(id).success) return fail();
  const { error } = await (await createClient()).from("goals").delete().eq("id", id);
  if (error) return fail();
  refresh();
  return { ok: true };
}

export async function addTransaction(input: TransactionInput): Promise<Result> {
  await requireUser();
  const { data, failure } = validate(transactionSchema, input);
  if (!data) return failure;
  const { error } = await (await createClient()).from("goal_transactions").insert({
    goal_id: data.goalId,
    amount_pence: data.kind === "deposit" ? data.amount : -data.amount,
    date: data.date,
    note: data.note,
  });
  if (error?.message === "balance_below_zero") return fail("That's more than you've saved for this goal.");
  if (error) return fail();
  refresh();
  return { ok: true };
}

export async function deleteTransaction(id: string): Promise<Result> {
  await requireUser();
  if (!idSchema.safeParse(id).success) return fail();
  const { error } = await (await createClient()).from("goal_transactions").delete().eq("id", id);
  if (error?.message === "balance_below_zero") return fail("You've since withdrawn that money, so this deposit can't be removed.");
  if (error) return fail();
  refresh();
  return { ok: true };
}
