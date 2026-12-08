import type { Treatment } from "@/core/vocabulary";

// Canned knowledge standing in for the real research and writing calls.

type Words = { label: string; headline: string; emphasis: string; subline: string };

export type CategoryEntry = {
  key: string;
  label: string;
  keywords: string[];
  offers: string;
  primaryColor: string;
  accentColor: string;
  words: Record<Treatment, Words>;
  captions: [string, string, string];
  reelLines: string[];
};

export const CATEGORIES: CategoryEntry[] = [
  {
    key: "event_decor",
    label: "Event decor and styling",
    keywords: ["decor", "event", "wedding", "mandap", "floral", "styling", "party", "mehandi"],
    offers: "Wedding and party styling, floral arches, themed setups",
    primaryColor: "#7304CD",
    accentColor: "#C99A2E",
    words: {
      editorial: { label: "WEDDINGS · MEHANDI · SANGEET", headline: "Set the scene for the big day", emphasis: "scene", subline: "Styled setups for celebrations across Sydney" },
      brand: { label: "FESTIVE DECOR", headline: "Decor that feels like you", emphasis: "you", subline: "For weddings, Mehandi and Sangeet nights" },
      grounded: { label: "{NAME} · SYDNEY", headline: "Celebrate in full colour", emphasis: "colour", subline: "Book a free styling consultation" },
      statement: { label: "THE HEART OF EVERY CELEBRATION", headline: "Details", emphasis: "Details", subline: "" },
    },
    captions: [
      "Every celebration deserves a setting people remember. This is one of our recent setups, styled start to finish by our team.",
      "Swipe through a few of our favourite setups from this season. Which one would you pick for your day?",
      "A quick look at how a venue comes together, from bare room to full celebration.",
    ],
    reelLines: ["It starts with an empty room", "Then the colour arrives", "Every detail placed by hand", "Ready for your guests"],
  },
  {
    key: "dessert_cafe",
    label: "Cafe and desserts",
    keywords: ["cafe", "dessert", "cake", "bakery", "coffee", "pastry", "sweet", "gelato"],
    offers: "Small-batch desserts, coffee, celebration cakes to order",
    primaryColor: "#8A3B2A",
    accentColor: "#D99A3C",
    words: {
      editorial: { label: "BAKED FRESH · EVERY MORNING", headline: "Save room for something sweet", emphasis: "sweet", subline: "Small-batch desserts made in house" },
      brand: { label: "NEW THIS WEEK", headline: "Your weekend treat is ready", emphasis: "treat", subline: "Order ahead or drop in" },
      grounded: { label: "{NAME}", headline: "Made slow, gone fast", emphasis: "fast", subline: "Pre-order for pick-up" },
      statement: { label: "THE ONE EVERYONE ASKS FOR", headline: "Fresh", emphasis: "Fresh", subline: "" },
    },
    captions: [
      "Made this morning, usually gone by the afternoon. Come in early for the full counter.",
      "Swipe for this week's counter. Tell us your favourite and we will keep one aside.",
      "From the oven to the counter in under a minute of video.",
    ],
    reelLines: ["Doors open at seven", "Everything made in house", "The counter fills up", "See you this weekend"],
  },
  {
    key: "yoga",
    label: "Yoga and wellbeing",
    keywords: ["yoga", "pilates", "meditation", "wellness", "wellbeing", "studio", "breath"],
    offers: "Small group classes, beginner courses, restorative sessions",
    primaryColor: "#2F6B5E",
    accentColor: "#C98B5E",
    words: {
      editorial: { label: "SLOW FLOW · BREATH · REST", headline: "Make space for a quiet hour", emphasis: "quiet", subline: "Small classes, all levels welcome" },
      brand: { label: "NEW TERM", headline: "Your mat is waiting", emphasis: "waiting", subline: "Book a first class this week" },
      grounded: { label: "{NAME}", headline: "Breathe in, begin again", emphasis: "again", subline: "First class on us" },
      statement: { label: "ONE HOUR FOR YOURSELF", headline: "Exhale", emphasis: "Exhale", subline: "" },
    },
    captions: [
      "One unhurried hour, a small group, and a teacher who knows your name. New term starts this week.",
      "Swipe for what a first class looks like. No experience needed.",
      "A quiet minute from this morning's class.",
    ],
    reelLines: ["Arrive as you are", "Find your breath", "Move at your own pace", "Leave lighter"],
  },
  {
    key: "travel",
    label: "Travel and tours",
    keywords: ["travel", "tour", "trip", "journey", "holiday", "itinerary", "pilgrimage"],
    offers: "Guided small-group journeys, custom itineraries",
    primaryColor: "#1F4E79",
    accentColor: "#E0A23A",
    words: {
      editorial: { label: "SMALL GROUPS · LOCAL GUIDES", headline: "Go where the story is", emphasis: "story", subline: "Guided journeys, planned end to end" },
      brand: { label: "NOW BOOKING", headline: "Your next trip starts here", emphasis: "here", subline: "Ask for the full itinerary" },
      grounded: { label: "{NAME}", headline: "See it for yourself", emphasis: "yourself", subline: "Limited seats this season" },
      statement: { label: "THE TRIP YOU KEEP TALKING ABOUT", headline: "Go", emphasis: "Go", subline: "" },
    },
    captions: [
      "Small group, local guides, everything arranged. This is from our last departure.",
      "Swipe through the route, day by day. Seats are limited this season.",
      "Four days in under a minute.",
    ],
    reelLines: ["Day one, we set off", "Places most visitors miss", "Meals with local hosts", "Your seat is waiting"],
  },
  {
    key: "local",
    label: "Local business",
    keywords: [],
    offers: "Your main products and services",
    primaryColor: "#27324A",
    accentColor: "#D08A2E",
    words: {
      editorial: { label: "LOCAL · TRUSTED · OPEN NOW", headline: "Good work, done properly", emphasis: "properly", subline: "Ask us for a quote" },
      brand: { label: "THIS WEEK", headline: "Here when you need us", emphasis: "you", subline: "Message us to book" },
      grounded: { label: "{NAME}", headline: "Made for our neighbours", emphasis: "neighbours", subline: "Come and say hello" },
      statement: { label: "WHAT WE DO BEST", headline: "Quality", emphasis: "Quality", subline: "" },
    },
    captions: [
      "A look at what we have been working on this week. Proud of this one.",
      "Swipe for a few recent jobs. Message us if you want something similar.",
      "A minute behind the scenes with the team.",
    ],
    reelLines: ["Here is what we do", "Done by people who care", "For customers like you", "Get in touch today"],
  },
];

export function findCategory(text: string): CategoryEntry {
  const haystack = text.toLowerCase();
  const match = CATEGORIES.find((entry) => entry.keywords.some((word) => haystack.includes(word)));
  return match ?? CATEGORIES[CATEGORIES.length - 1];
}

// A real understanding names categories in its own words, so an unknown label
// is matched by its keywords rather than dropped to the general entry.
export function categoryByLabel(label: string): CategoryEntry {
  return CATEGORIES.find((entry) => entry.label === label) ?? findCategory(label);
}
