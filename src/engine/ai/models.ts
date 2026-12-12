// Which models do which job, best first; a failed model falls through to the
// next. Kept in one place because providers retire models without notice.

// Writing and judgement: reading a business, planning a set.
export const WRITERS = ["anthropic/claude-sonnet-5.5", "anthropic/claude-sonnet-4.6", "openai/gpt-5.1"] as const;

// Looking at photos: cheap, quick and able to see.
export const SEERS = ["anthropic/claude-haiku-5.5", "google/gemini-3.1-flash-lite", "openai/gpt-4o-mini"] as const;

// Making pictures: quality first, then a cheaper model when the first fails.
export const IMAGE_MAKERS = ["google/gemini-3.1-flash-image", "google/gemini-2.5-flash-image"] as const;
