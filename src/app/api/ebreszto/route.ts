import { NextResponse } from "next/server";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

// Napi „ébresztő”: az ingyenes Supabase-projektet a Supabase szünetelteti, ha egy hétig
// nem kap kérést. A Vercel naponta egyszer meghívja ezt (vercel.json), ez pedig egy apró,
// adatot nem érintő kérést küld az adatbázisnak.
export async function GET() {
  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/invite_is_valid`, {
    method: "POST",
    headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_code: "EBRESZTO" }),
    cache: "no-store",
  });
  return NextResponse.json({ ok: res.ok });
}
