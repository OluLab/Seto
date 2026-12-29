import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { hashToken } from "@/lib/crypto";
import type { Database } from "@/lib/database.types";
import { localSupabase } from "../local-supabase";

type Client = SupabaseClient<Database>;
const local = localSupabase();
const guest: Client = createClient(local.url, local.key, { auth: { persistSession: false } });
const admin = createClient(local.url, local.secret, { auth: { persistSession: false } });

async function newUser() {
  const email = `db-${randomUUID()}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: "a-long-password", email_confirm: true });
  if (error) throw error;
  const client: Client = createClient(local.url, local.key, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email, password: "a-long-password" });
  return { id: data.user.id, client };
}

const TABLES = [
  "categories", "goals", "tasks", "task_completions", "goal_transactions", "events", "calendar_links", "external_events", "feed_tokens",
] as const;

/** One row in every table, belonging to whoever `client` is. */
async function fill({ client }: { client: Client }) {
  const one = async <R extends { data: unknown; error: unknown }>(query: PromiseLike<R>) => {
    const { data, error } = await query;
    if (error) throw error;
    return data as NonNullable<R["data"]>;
  };
  const token = randomBytes(32).toString("base64url");
  const category = await one(client.from("categories").insert({ name: "Uni", colour: "sky" }).select().single());
  const goal = await one(client.from("goals").insert({ name: "Trip", target_pence: 50000 }).select().single());
  const task = await one(client.from("tasks").insert({
    title: "Move £50", due_date: "2027-01-31", repeat: "monthly", repeat_day: 31, category_id: category.id, goal_id: goal.id, amount_pence: 5000,
  }).select().single());
  const completion = await one(client.rpc("complete_task", { p_task: task.id, p_occurrence: "2027-01-31", p_next: "2027-02-28" }));
  await one(client.from("goal_transactions").insert({ goal_id: goal.id, amount_pence: 5000, date: "2027-01-31", completion_id: completion }).select().single());
  await one(client.from("events").insert({ title: "Lab", starts_at: "2027-01-04T09:00", ends_at: "2027-01-04T11:00" }).select().single());
  const link = await one(client.from("calendar_links").insert({ name: "Google", colour: "coral", url_encrypted: "x" }).select().single());
  const { error } = await client.rpc("replace_external_events", {
    p_link: link.id, p_events: [{ title: "Class", location: "", start_date: "2027-01-05", end_date: "2027-01-05" }],
  });
  if (error) throw error;
  await one(client.from("feed_tokens").insert({ token_hash: hashToken(token), token_encrypted: "x" }).select().single());
  return { category, goal, task, completion, link, token };
}

let ann: Awaited<ReturnType<typeof newUser>>;
let bob: Awaited<ReturnType<typeof newUser>>;
let anns: Awaited<ReturnType<typeof fill>>;
let bobs: Awaited<ReturnType<typeof fill>>;
beforeAll(async () => {
  [ann, bob] = await Promise.all([newUser(), newUser()]);
  [anns, bobs] = await Promise.all([fill(ann), fill(bob)]);
}, 30_000);

const failing = async (query: PromiseLike<{ error: { code: string; message: string } | null }>) => (await query).error;

describe("one user can't reach another's data", () => {
  it("covers every table there is", async () => {
    const response = await fetch(`${local.url}/rest/v1/`, { headers: { apikey: local.secret } });
    const { definitions } = (await response.json()) as { definitions: object };
    expect(Object.keys(definitions).sort()).toEqual([...TABLES, "goal_balances"].sort());
  });

  it.each(TABLES)("%s", async (table) => {
    const own = await ann.client.from(table).select("*");
    expect(own.data!.length).toBeGreaterThan(0);
    expect(own.data!.every((row) => row.user_id === ann.id)).toBe(true);

    expect((await bob.client.from(table).select("*").eq("user_id", ann.id)).data).toEqual([]);
    expect((await guest.from(table).select("*")).error?.code).toBe("42501");

    await bob.client.from(table).update({ user_id: bob.id } as never).eq("user_id", ann.id);
    await bob.client.from(table).delete().eq("user_id", ann.id);
    expect((await ann.client.from(table).select("*")).data).toEqual(own.data);

    // Nor can Bob plant a row in Ann's account, or give one of his away.
    const { id: _id, ...copy } = { id: "", ...own.data![0] };
    void _id;
    expect((await failing(bob.client.from(table).insert(copy as never)))?.code).toBe("42501");
    expect((await failing(bob.client.from(table).update({ user_id: ann.id } as never).eq("user_id", bob.id)))?.code).toBe("42501");
  });

  it("balances", async () => {
    expect((await bob.client.from("goal_balances").select("*")).data).toEqual([{ goal_id: bobs.goal.id, user_id: bob.id, balance_pence: 5000 }]);
  });

  it("can't link to another user's rows, even knowing the ids", async () => {
    const tasks = bob.client.from("tasks");
    const link = { user_id: bob.id, title: "x" };
    expect((await failing(tasks.insert({ ...link, category_id: anns.category.id })))?.code).toBe("23503");
    expect((await failing(tasks.insert({ ...link, goal_id: anns.goal.id, amount_pence: 1 })))?.code).toBe("23503");
    expect((await failing(bob.client.from("goal_transactions").insert({ goal_id: anns.goal.id, amount_pence: 1, date: "2027-01-01" })))?.code).toBe("23503");
    expect((await failing(bob.client.from("task_completions").insert({ task_id: anns.task.id, title: "x" })))?.code).toBe("23503");
    expect((await failing(bob.client.from("external_events").insert({ calendar_link_id: anns.link.id, title: "x", start_date: "2027-01-01", end_date: "2027-01-01" })))?.code).toBe("23503");
  });

  it("can't use the database functions on them", async () => {
    expect((await failing(bob.client.rpc("complete_task", { p_task: anns.task.id, p_occurrence: "2027-02-28", p_next: "2027-03-31" })))?.message).toBe("not_found");
    expect((await failing(bob.client.rpc("replace_external_events", { p_link: anns.link.id, p_events: [] })))?.message).toBe("not_found");
    await bob.client.rpc("undo_completion", { p_completion: anns.completion!, p_remove_deposit: true });
    expect((await ann.client.from("task_completions").select("id")).data).toHaveLength(1);
    expect((await failing(guest.rpc("complete_task", { p_task: anns.task.id, p_occurrence: "2027-02-28", p_next: "2027-03-31" })))?.code).toBe("42501");
  });
});

describe("the feed link", () => {
  it("shows only its owner's items, and stops working after a reset", async () => {
    const read = async (token: string) => (await guest.rpc("feed_items", { p_token: token })).data as { events: { title: string }[]; tasks: object[] } | null;
    const feed = await read(anns.token);
    expect(feed!.events.map((e) => e.title)).toEqual(["Lab"]);
    expect(feed!.tasks).toEqual([expect.objectContaining({ id: anns.task.id, due_date: "2027-02-28", repeat_day: 31 })]);
    expect(await read("wrong")).toBeNull();
    expect(await read(hashToken(anns.token))).toBeNull(); // the stored hash isn't a key

    await ann.client.from("feed_tokens").update({ token_hash: hashToken("new") + ann.id }).eq("user_id", ann.id);
    expect(await read(anns.token)).toBeNull();
    expect(await read(bobs.token)).not.toBeNull();
  });
});

describe("ticking and money", () => {
  it("a double tap counts once", async () => {
    const { client } = await newUser();
    const { data: task } = await client.from("tasks").insert({ title: "Gym", due_date: "2027-01-01", repeat: "daily" }).select().single();
    const tick = () => client.rpc("complete_task", { p_task: task!.id, p_occurrence: "2027-01-01", p_next: "2027-01-02" });
    const results = await Promise.all([tick(), tick(), tick()]);
    expect(results.filter((r) => r.data)).toHaveLength(1);
    expect((await client.from("task_completions").select("id")).data).toHaveLength(1);

    // Undoing puts it back. Undoing older history leaves the date alone.
    const first = results.find((r) => r.data)!.data!;
    const second = (await client.rpc("complete_task", { p_task: task!.id, p_occurrence: "2027-01-02", p_next: "2027-01-03" })).data!;
    const due = async () => (await client.from("tasks").select("due_date").single()).data!.due_date;
    await client.rpc("undo_completion", { p_completion: first, p_remove_deposit: false });
    expect(await due()).toBe("2027-01-03");
    await client.rpc("undo_completion", { p_completion: second, p_remove_deposit: false });
    expect(await due()).toBe("2027-01-02");
  });

  it("a balance can't go below zero, even with two withdrawals at once", async () => {
    const { client } = await newUser();
    const { data: goal } = await client.from("goals").insert({ name: "Laptop", target_pence: 100000 }).select().single();
    const move = (amount_pence: number) => client.from("goal_transactions").insert({ goal_id: goal!.id, amount_pence, date: "2027-01-01" }).select().single();
    const deposit = await move(10000);
    const results = await Promise.all([move(-6000), move(-6000)]);
    expect(results.filter((r) => r.error?.message === "balance_below_zero")).toHaveLength(1);
    expect((await client.from("goal_transactions").delete().eq("id", deposit.data!.id)).error?.message).toBe("balance_below_zero");
    expect((await client.from("goal_balances").select("balance_pence").single()).data!.balance_pence).toBe(4000);
  });

  it("deposits are logged once, and outlive the task", async () => {
    const { client } = await newUser();
    const { goal, task, completion } = await fill({ client });
    const again = await client.from("goal_transactions").insert({ goal_id: goal.id, amount_pence: 5000, date: "2027-01-31", completion_id: completion });
    expect(again.error?.code).toBe("23505");
    await client.from("tasks").delete().eq("id", task.id);
    expect((await client.from("task_completions").select("title, task_id")).data).toEqual([{ title: "Move £50", task_id: null }]);
    expect((await client.from("goal_balances").select("balance_pence").single()).data!.balance_pence).toBe(5000);
    expect((await client.from("goals").delete().eq("id", goal.id)).error).toBeNull(); // takes its log with it
    expect((await client.from("goal_transactions").select("id")).data).toEqual([]);
  });

  it("an account can be deleted completely", async () => {
    const user = await newUser();
    await fill(user);
    expect((await admin.auth.admin.deleteUser(user.id)).error).toBeNull();
    for (const table of TABLES) expect((await admin.from(table).select("user_id").eq("user_id", user.id)).data ?? [], table).toEqual([]);
  });
});
