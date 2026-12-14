import { Birthday, Poem, Profile } from "./types";

function escape(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}

export function birthdayEmailDetails(birthday: Birthday, timezone: string, at: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(at).map(p => [p.type, p.value]));
  const year = Number(parts.year);
  const today = Date.UTC(year, Number(parts.month) - 1, Number(parts.day));
  const [, monthText, dayText] = birthday.birth_date.split("-");
  const month = Number(monthText);
  const day = Number(dayText);
  const occurrence = (y: number) => {
    const lastDay = new Date(Date.UTC(y, month, 0)).getUTCDate();
    return Date.UTC(y, month - 1, Math.min(day, lastDay));
  };
  const current = occurrence(year);
  const target = current < today ? occurrence(year + 1) : current;
  const days = (target - today) / 86400000;
  const dateParts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).formatToParts(target).map(p => [p.type, p.value]));
  const date = `${dateParts.weekday}, ${dateParts.day} ${dateParts.month}`;
  const name = birthday.person_name;
  const subject = days === 0 ? `It's ${name}'s birthday today` : `${name}'s birthday is in ${days} ${days === 1 ? "day" : "days"}`;
  const intro = days === 0 ? `<p>Today, ${date}, is <strong>${escape(name)}'s birthday</strong>.</p>` : `<p>A gentle reminder: <strong>${escape(name)}'s birthday</strong> is on <strong>${date}</strong> — in ${days} ${days === 1 ? "day" : "days"}.</p>`;
  return { subject, intro };
}

export async function sendEmail(env: Env, profile: Profile, poem: Poem | null, feedbackToken: string, birthday?: Birthday, at: Date = new Date()): Promise<string> {
  if (!env.RESEND_API_KEY || !env.FROM_EMAIL) throw new Error("Email delivery is not configured.");
  const details = birthday ? birthdayEmailDetails(birthday, profile.timezone, at) : null;
  const subject = details?.subject ?? `Your poem for the week${poem ? ` — ${poem.title}` : ""}`;
  const intro = details?.intro ?? "<p>Here is a little room in the week for you.</p>";
  const poemHtml = poem
    ? `<hr><h2>${escape(poem.title)}</h2><p><em>${escape(poem.author ?? "Unknown author")}</em></p><p style="white-space:pre-line;line-height:1.7">${escape(poem.body)}</p>`
    : "";
  const feedbackLink = (action: "liked" | "not_for_me" | "pause_emails") => `${env.FEEDBACK_URL}?token=${encodeURIComponent(feedbackToken)}&action=${action}`;
  const feedback = `<hr style="border:0;border-top:1px solid #ded5c8;margin:30px 0 20px"><p style="margin:0 0 12px;color:#756b61">How did this land?</p><p style="margin:0"><a href="${feedbackLink("liked")}" style="display:inline-block;margin:0 8px 8px 0;padding:9px 12px;border:1px solid #9b4c38;color:#7d3a2a;text-decoration:none">Liked this</a><a href="${feedbackLink("not_for_me")}" style="display:inline-block;margin:0 8px 8px 0;padding:9px 12px;border:1px solid #9b4c38;color:#7d3a2a;text-decoration:none">Not for me</a><a href="${feedbackLink("pause_emails")}" style="display:inline-block;margin:0 8px 8px 0;padding:9px 12px;border:1px solid #9b4c38;color:#7d3a2a;text-decoration:none">Pause emails</a></p>`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.FROM_EMAIL, to: [profile.email], subject, html: `<div style="font-family:Georgia,serif;max-width:620px;margin:auto;color:#28241f">${intro}${poemHtml}${feedback}<p style="margin-top:32px;color:#81776d">Poetic Ping</p></div>` }),
  });
  const result = await response.json<{ id?: string; message?: string }>();
  if (!response.ok || !result.id) throw new Error(result.message ?? `Email provider returned ${response.status}.`);
  return result.id;
}
