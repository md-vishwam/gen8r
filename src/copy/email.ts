// Every word of the emails Gen8r sends. The server reads this file only.

const minutes = (count: number) => (count >= 60 ? `${count / 60} hours` : `${count} minutes`);

export const emailWords = {
  signIn: {
    subject: "Your Gen8r sign-in link",
    intro: "Tap the button to sign in to Gen8r.",
    plainIntro: "Open this link to sign in to Gen8r:",
    button: "Sign in",
    expiry: (validMinutes: number) => `The link works once and expires in ${minutes(validMinutes)}.`,
  },
  keep: {
    subject: "Keep your Gen8r posts",
    intro: (brandName: string) => `Tap the button to keep the posts made for ${brandName}.`,
    plainIntro: (brandName: string) => `Open this link to keep the posts made for ${brandName}:`,
    button: "Keep my posts",
    expiry: (validMinutes: number) => `The link works once and expires in ${minutes(validMinutes)}.`,
  },
  ready: {
    subject: (count: number, brandName: string) => (count === 1 ? `A new post for ${brandName} is ready` : `${count} new posts for ${brandName} are ready`),
    intro: (made: string) => `New posts are ready for you to look over: ${made}. Nothing goes out until you approve it.`,
    button: "Review and approve",
    plainButton: "Review and approve them here:",
    best: (said: string, channel: string, numbers: string) => `Your best post lately, "${said}" on ${channel}: ${numbers}.`,
    seeIt: "See it",
    why: "You get this email when new posts are ready.",
    stop: "Stop these emails",
    plainStop: "To stop these emails, open:",
  },
  stopPage: {
    title: "Stop emails about new posts?",
    lead: "You won't hear from us when a new set is ready. Your posts still arrive in Gen8r as usual.",
    action: "Stop these emails",
    doneTitle: "Done. No more of these emails.",
    doneLead: "You can turn them back on in Gen8r, under Your next posts on Home.",
    failed: "That didn't go through. Try again.",
  },
  kinds: { photo_post: "a photo post", carousel: "a carousel", reel: "a reel", story: "a story" } as Record<string, string>,
  notYou: "If you did not ask for this, ignore this email. Nothing changes until the link is used.",
  linkBelow: "Or open this link:",
};
