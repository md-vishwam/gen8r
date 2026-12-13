// The words for understanding a business: the Learn screen and the questions
// that follow it. Kept apart only so words.ts stays readable.

import { AUDIENCES, NEXT_ACTIONS, VOICES } from "@/core/vocabulary";

export const learnWords = {
  titleWaiting: (fromWebsite: boolean) => (fromWebsite ? "Reading your website" : "Reading what you told us"),
  leadWaiting: (address: string | null) =>
    address ? `We're reading ${address} to understand your business. It takes about 20 seconds.` : "We're working out your business from your sentence. It takes about 20 seconds.",
  titleDone: (name: string) => `Is this ${name}?`,
  leadDone: "Check what we understood. Tap anything that is wrong.",
  reading: (fromWebsite: boolean) => [fromWebsite ? "Reading your pages" : "Reading your sentence", "Working out what you sell", "Picking up how you talk"],
  questions: {
    audience: { label: "Who do you mostly sell to?", options: AUDIENCES },
    nextAction: { label: "What should people do after a post?", options: NEXT_ACTIONS },
    voice: { label: "How should your posts sound?", options: VOICES },
  },
  basis: {
    found: (fromWebsite: boolean) => (fromWebsite ? "Based on your website" : "Based on what you told us"),
    assumed: "Our guess. Please check",
    given: "You told us",
  },
  change: "Change",
  add: "Add",
  done: "Done",
  empty: "Not sure yet",
  items: {
    name: { label: "Business name", example: "The name your customers know you by" },
    category: { label: "What you do", example: "For example: event decorator" },
    offers: { label: "What you sell", example: "For example: wedding styling, floral arches, themed setups" },
    customers: { label: "Your customers", example: "For example: Indian-Australian families and couples planning a wedding" },
    place: { label: "Where", example: "For example: Western Sydney, or Australia-wide" },
    difference: { label: "What sets you apart", example: "For example: we handle everything from design to pack-down" },
    moments: { label: "When customers need you", example: "For example: weddings, baby showers, Diwali" },
  },
  guessNotice: "Your website was hard to read, so parts of this are a guess from similar businesses. Fix anything that is wrong.",
  sentenceNotice: "We worked from your sentence and from similar businesses. Add your name and fix anything that is wrong.",
  action: "Yes, that is us",
  next: "Next: a few quick questions.",
};

export const followUpWords = {
  count: (index: number, total: number) => `Question ${index} of ${total}`,
  picked: "We picked this from what we read. Tap another if it's wrong.",
  open: "Your website didn't say.",
  openMulti: "Your website didn't say. Pick any that apply.",
  pickAny: "Pick any that apply.",
  other: "Something else",
  otherLabel: "Your answer",
  otherExample: "A few words is plenty",
  next: "Next",
  finish: "Continue",
  skip: "Skip",
  back: "Back",
  after: "Next: add a photo. One is enough.",
};
