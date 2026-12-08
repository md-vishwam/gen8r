// The words for understanding a business: the Learn screen and the questions
// that follow it. Kept apart only so words.ts stays readable.

import { AUDIENCES, NEXT_ACTIONS, VOICES } from "@/core/vocabulary";

export const learnWords = {
  titleWaiting: "Reading about your business",
  leadWaiting: "About 30 seconds. Three quick taps while you wait help us sound like you.",
  titleDone: (name: string) => `Is this ${name}?`,
  leadDone: "Check what we understood. Tap anything that is wrong.",
  reading: ["Reading what you gave us", "Working out what you sell", "Picking up how you talk"],
  questions: {
    audience: { label: "Who do you mostly sell to?", options: AUDIENCES },
    nextAction: { label: "What should people do after a post?", options: NEXT_ACTIONS },
    voice: { label: "How should you sound?", options: VOICES },
  },
  found: "From what you gave us",
  assumed: "Our guess. Please check",
  change: "Change",
  add: "Add",
  done: "Done",
  empty: "Not sure yet",
  items: {
    name: { label: "Business name", example: "The name your customers know you by" },
    category: { label: "What you do", example: "For example: event decorator" },
    offers: { label: "What you sell", example: "For example: wedding styling, floral arches, themed setups" },
    place: { label: "Where", example: "For example: Western Sydney, or Australia-wide" },
    difference: { label: "What sets you apart", example: "For example: we handle everything from design to pack-down" },
    moments: { label: "When customers need you", example: "For example: weddings, baby showers, Diwali" },
  },
  guessNotice: "Your website was hard to read, so parts of this are a guess from similar businesses. Fix anything that is wrong.",
  sentenceNotice: "We worked from your sentence and from similar businesses. Add your name and fix anything that is wrong.",
  action: "Yes, that is us",
  actionWaiting: "Still reading",
  next: "Next: add a photo. One is enough.",
};

export const followUpWords = {
  title: (fromWebsite: boolean) => (fromWebsite ? "A few things your website didn't say" : "A few quick questions"),
  lead: "Tap the closest answer, or skip any you'd rather not. It helps your posts sound like you.",
  other: "Something else",
  otherLabel: "Your answer",
  otherExample: "A few words is plenty",
  action: "Continue",
  skip: "Skip these",
  next: "Next: add a photo. One is enough.",
};
