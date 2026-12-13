// What an admin did inside a brand, in words. The log stores the route that
// was called, with ids taken out, so the sentence can change without a migration.
import { words } from "./words";

const CHANNELS: Record<string, string> = words.connect.channels;

const ROUTES: Record<string, string> = {
  "PATCH /": "Changed the business details",
  "POST /account": "Kept the posts with an email",
  "POST /approve": "Approved a post",
  "POST /channels": "Started connecting an account",
  "PATCH /channels": "Chose where an account posts",
  "DELETE /channels": "Disconnected an account",
  "POST /channels/finish": "Connected an account",
  "POST /confirm": "Confirmed what we read about the business",
  "POST /focus": "Set what the posts focus on",
  "POST /follow-ups": "Answered a follow-up question",
  "POST /help-requests": "Asked for help",
  "POST /ideas": "Added an idea",
  "POST /ideas/stop": "Stopped an idea",
  "PATCH /images": "Changed where pictures come from",
  "PATCH /kit": "Changed the brand kit",
  "POST /logo": "Changed the logo",
  "POST /photos": "Added a photo",
  "POST /photos/finish": "Finished adding photos",
  "POST /pieces": "Made a new set",
  "PATCH /pieces/:id": "Edited a post",
  "POST /pieces/:id/download": "Downloaded a post",
  "POST /pieces/:id/look": "Changed a post's look",
  "POST /pieces/:id/publish": "Posted a post now",
  "POST /pieces/:id/time": "Moved a post's time",
  "POST /reject": "Took a post out",
  "POST /review-mode": "Changed how posts are approved",
  "POST /subscribe": "Started a subscription",
  "POST /understood": "Marked the business as read",
};

export function actionLabel(action: string): string {
  const [kind, detail = ""] = action.split(":");
  if (kind === "plan") return `Set the plan to ${detail}`;
  if (kind === "retry")
    return `Sent a refused post to ${CHANNELS[detail] ?? detail} again`;
  if (kind === "help") return "Marked a help request done";
  return ROUTES[action] ?? action;
}
