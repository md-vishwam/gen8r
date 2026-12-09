// The words for Settings: the brand kit, connected accounts and the plan.
// Kept apart only so words.ts stays readable.

export const settingsWords = {
  open: "Settings",
  title: "Settings",
  lead: "Your brand, the accounts your posts go to, and your plan.",
  back: "Settings",
  brandKit: "Brand kit",
  brandKitNote: "Name, colours, lettering and logo",
  connections: "Connections",
  connectionsNote: (count: number) => (count === 0 ? "No accounts connected yet" : count === 1 ? "1 account connected" : `${count} accounts connected`),
  plan: "Plan",
  planNote: "What your plan includes",
  help: "Need a hand?",
  helpNote: "A person replies, usually the same day",
  signOut: "Sign out",
  linked: {
    title: "Connections",
    lead: "The accounts your posts go to. Connect one to post there.",
    connected: (handle: string) => `Connected as ${handle}`,
    postingLater: "Posting here comes later.",
    notConnected: "Not connected",
    comingSoon: "Coming soon",
    connect: "Connect",
    disconnect: "Disconnect",
    disconnected: (name: string) => `${name} disconnected.`,
    failed: (name: string) => `${name} could not be connected. Try again, or ask us for a hand.`,
  },
};
