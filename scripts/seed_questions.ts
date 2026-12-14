import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

config({ path: ".env.local" });

interface SeedQuestion {
  id: string;
  title: string;
  topic: string;
  difficulty: string;
  question: string;
  approach: string;
  solution: string;
  time_complexity: string;
  space_complexity: string;
  source_path: string;
  leetcode_slug: string;
  leetcode_url: string;
}

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local before seeding.");
}

const catalogPath = resolve("src/data/questions.json");
const questions = JSON.parse(await readFile(catalogPath, "utf8")) as SeedQuestion[];
const client = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const { data: systemSheet, error: systemSheetError } = await client.from("sheets")
  .select("id")
  .eq("system_key", "strivers-a2z")
  .single();
if (systemSheetError) throw new Error(`Could not find the default question sheet: ${systemSheetError.message}`);

const topicOrder = new Map<string, number>();
for (const question of questions) {
  if (!topicOrder.has(question.topic)) topicOrder.set(question.topic, topicOrder.size);
}

const modules = [...topicOrder.entries()].map(([name, sort_order]) => ({
  sheet_id: systemSheet.id,
  name,
  sort_order,
}));
const { error: moduleError } = await client.from("sheet_modules")
  .upsert(modules, { onConflict: "sheet_id,name" });
if (moduleError) throw new Error(`Could not seed sheet modules: ${moduleError.message}`);

for (let offset = 0; offset < questions.length; offset += 50) {
  const rows = questions.slice(offset, offset + 50).map((question) => ({
    ...question,
    sheet_id: systemSheet.id,
    topic_order: topicOrder.get(question.topic) || 0,
    sort_order: offset + questions.slice(offset, offset + 50).indexOf(question),
  }));
  const { error } = await client.from("questions").upsert(rows, { onConflict: "id" });
  if (error) throw new Error(`Could not seed questions ${offset + 1}-${offset + rows.length}: ${error.message}`);
}

console.log(`Seeded ${questions.length} questions in ${topicOrder.size} modules.`);
