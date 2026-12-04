// Beállítja a Supabase Auth webcímeit és a magyar e-mail sablonokat.
// Használat: npm run auth:config -- https://garas.vercel.app
// Kell hozzá: SUPABASE_ACCESS_TOKEN (project_admin_write joggal), SUPABASE_PROJECT_REF
const siteUrl = process.argv[2]?.replace(/\/$/, "");
if (!siteUrl) {
  console.error("Add meg az app webcímét, pl.: npm run auth:config -- https://garas.vercel.app");
  process.exit(1);
}
const wrap = (title, body, btn) => `<div style="font-family:Arial,sans-serif;background:#F3F3EF;padding:32px 16px">
<div style="max-width:480px;margin:0 auto;background:#FFFFFF;border-radius:24px;padding:32px;color:#121212">
<h1 style="font-size:22px;margin:0 0 16px">${title}</h1>
<p style="font-size:15px;line-height:1.5;margin:0 0 24px">${body}</p>
<p style="margin:0 0 24px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#121212;color:#D8F65C;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:999px">${btn}</a></p>
<p style="font-size:13px;color:#666;line-height:1.5;margin:0">Ha nem te kérted, nyugodtan hagyd figyelmen kívül ezt a levelet.</p>
</div></div>`;
const body = {
  site_url: siteUrl,
  uri_allow_list: `${siteUrl}/**,http://localhost:3000/**`,
  mailer_subjects_confirmation: "Erősítsd meg az e-mail címed – Garas",
  mailer_templates_confirmation_content: wrap("Üdv a Garasban!", "Már csak egy lépés: kattints az alábbi gombra, hogy megerősítsd az e-mail címedet.", "E-mail cím megerősítése"),
  mailer_subjects_recovery: "Új jelszó beállítása – Garas",
  mailer_templates_recovery_content: wrap("Új jelszó", "Jelszó-visszaállítást kértél a Garas fiókodhoz. Kattints az alábbi gombra, és adj meg egy új jelszót.", "Új jelszó megadása"),
};
const res = await fetch(`https://api.supabase.com/v1/projects/${process.env.SUPABASE_PROJECT_REF}/config/auth`, {
  method: "PATCH",
  headers: { Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
if (!res.ok) {
  console.error(`${res.status}: ${await res.text()}`);
  process.exit(1);
}
console.log("Auth beállítások frissítve.");
