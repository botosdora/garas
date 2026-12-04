import { createClient } from "@/lib/supabase/server";
import { getLedger, getUser } from "@/lib/session";
import { todayIso } from "@/lib/dates";

// Adatmentés: az összes tétel egy Excelben is megnyitható CSV fájlban (pontosvesszővel,
// ahogy a magyar Excel várja, és UTF-8 BOM-mal, hogy az ékezetek jók legyenek).
const KIND: Record<string, string> = {
  expense: "Kiadás",
  income: "Bevétel",
  saving: "Félretétel",
  withdrawal: "Kivétel",
  reallocation: "Átcsoportosítás",
  adjustment: "Egyeztetés",
  transfer: "Átvezetés",
};

const cell = (v: string | number | null | undefined) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET() {
  const user = await getUser();
  const ledger = await getLedger();
  if (!user || !ledger) return new Response("Lépj be újra.", { status: 401 });
  const supabase = await createClient();
  const [tx, cats, accs, assets, goals] = await Promise.all([
    supabase
      .from("transactions")
      .select("occurred_on, kind, amount, principal, signed_amount, category_id, account_id, to_account_id, asset_id, goal_id, to_goal_id, note")
      .eq("ledger_id", ledger.ledger_id)
      .order("occurred_on")
      .order("created_at"),
    supabase.from("categories").select("id, name, parent_id").eq("ledger_id", ledger.ledger_id),
    supabase.from("accounts").select("id, name").eq("ledger_id", ledger.ledger_id),
    supabase.from("savings_assets").select("id, name").eq("ledger_id", ledger.ledger_id),
    supabase.from("goals").select("id, name").eq("ledger_id", ledger.ledger_id),
  ]);
  const name = (list: { id: string; name: string }[] | null, id: string | null) => list?.find((x) => x.id === id)?.name ?? "";
  const cat = (id: string | null) => {
    const c = cats.data?.find((x) => x.id === id);
    if (!c) return ["", ""];
    const p = c.parent_id ? cats.data?.find((x) => x.id === c.parent_id) : null;
    return p ? [p.name, c.name] : [c.name, ""];
  };
  const header = [
    "Dátum",
    "Fajta",
    "Összeg (Ft)",
    "Kategória",
    "Alkategória",
    "Számla",
    "Hová (átvezetés)",
    "Megtakarítás",
    "Cél",
    "Hová (átcsoportosítás)",
    "Tőkerész (kivétel)",
    "Megjegyzés",
  ];
  const rows = (tx.data ?? []).map((t) => {
    const [c1, c2] = cat(t.category_id);
    return [
      t.occurred_on,
      KIND[t.kind] ?? t.kind,
      t.kind === "adjustment" ? t.signed_amount : t.amount,
      c1,
      c2,
      name(accs.data, t.account_id),
      name(accs.data, t.to_account_id),
      name(assets.data, t.asset_id),
      t.kind === "reallocation" ? name(goals.data, t.goal_id) || "Általános" : name(goals.data, t.goal_id),
      t.kind === "reallocation" ? name(goals.data, t.to_goal_id) || "Általános" : "",
      t.principal,
      t.note,
    ]
      .map(cell)
      .join(";");
  });
  const csv = "﻿" + [header.join(";"), ...rows].join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="garas-${todayIso()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
