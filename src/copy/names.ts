// What the app calls the places posts go and the numbers they come back
// with. Screens and emails both say them, so they live once, here.

export const channelNames = {
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
  youtube: "YouTube Shorts",
  pinterest: "Pinterest",
  google_business: "Google Business Profile",
  whatsapp: "WhatsApp",
  reddit: "Reddit",
};

export const metricNames: Record<string, string> = { impressions: "seen", likes: "likes", comments: "comments", saved: "saves", shares: "shares", clicks: "clicks", outbound_clicks: "link clicks", profile_visits: "profile visits", follows: "follows", replies: "replies", reposts: "reposts", quotes: "quotes", retweets: "reposts" };
export const metricOne: Record<string, string> = { likes: "like", comments: "comment", saved: "save", shares: "share", clicks: "click", outbound_clicks: "link click", profile_visits: "profile visit", follows: "follow", replies: "reply", reposts: "repost", quotes: "quote", retweets: "repost" };

const SHOWN_FIRST = ["impressions", "likes", "comments", "saved", "shares", "follows"];

// "78 seen · 3 likes · 1 comment": the usual numbers first, then any other
// the app has a name for. Numbers it has no name for are left out.
export function numbersText(metrics: Record<string, number>): string {
  const keys = [...SHOWN_FIRST.filter((key) => key in metrics), ...Object.keys(metrics).filter((key) => !SHOWN_FIRST.includes(key) && metricNames[key])];
  return keys.map((key) => `${metrics[key]?.toLocaleString("en-AU")} ${(metrics[key] === 1 ? metricOne[key] : undefined) ?? metricNames[key] ?? key}`).join(" · ");
}
