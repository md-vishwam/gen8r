// Every failure the API can return. The screen picks its words from the code,
// never from a server message.
export const ERROR_CODES = {
  invalid_input: 422,
  not_found: 404,
  not_ready: 409,
  already_posted: 409,
  channel_not_connected: 409,
  account_required: 401,
  signed_out: 401,
  forbidden: 403,
  not_human: 403,
  link_invalid: 410,
  rate_limited: 429,
  too_many_photos: 422,
  too_soon: 422,
  unreadable_photo: 422,
  too_large: 413,
  plan_required: 402,
  internal: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly field?: string,
  ) {
    super(message);
  }
}
