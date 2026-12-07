import { emailWords } from "@/copy/email";
import type { Email } from "../mail";

// Plain enough to read in any mail app, in the app's black and white.

function escape(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

function linkEmail(to: string, subject: string, intro: string, button: string, expiry: string, url: string): Email {
  const text = [intro, "", url, "", expiry, emailWords.notYou].join("\n");
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:16px;line-height:22px;color:#000;max-width:480px">
<p style="font-family:Menlo,monospace;font-size:20px;margin:0 0 24px">gen<b style="font-size:24px">8</b>r</p>
<p style="margin:0 0 24px">${escape(intro)}</p>
<p style="margin:0 0 24px"><a href="${escape(url)}" style="display:inline-block;background:#000;color:#fff;text-decoration:none;font-weight:700;padding:14px 28px;border-radius:999px">${escape(button)}</a></p>
<p style="margin:0 0 8px;color:#595959;font-size:14px">${escape(expiry)}</p>
<p style="margin:0 0 24px;color:#595959;font-size:14px">${escape(emailWords.notYou)}</p>
<p style="margin:0;color:#595959;font-size:12px">${escape(emailWords.linkBelow)}<br><span style="word-break:break-all">${escape(url)}</span></p>
</div>`;
  return { to, subject, text, html };
}

export function signInEmail(to: string, url: string, validMinutes: number): Email {
  const copy = emailWords.signIn;
  return linkEmail(to, copy.subject, copy.intro, copy.button, copy.expiry(validMinutes), url);
}

export function keepEmail(to: string, url: string, validMinutes: number, brandName: string): Email {
  const copy = emailWords.keep;
  return linkEmail(to, copy.subject, copy.intro(brandName), copy.button, copy.expiry(validMinutes), url);
}
