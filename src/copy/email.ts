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
  notYou: "If you did not ask for this, ignore this email. Nothing changes until the link is used.",
  linkBelow: "Or open this link:",
};
