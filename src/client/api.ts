import type {
  AnswerInput,
  Brand,
  BrandKitInput,
  ChannelLink,
  ConnectStart,
  CorrectInput,
  EditPieceInput,
  FocusInput,
  FollowUpsInput,
  Funnel,
  HelpRequest,
  HelpRequestInput,
  Idea,
  IdeaInput,
  Loop,
  ImageSettings,
  ImageSettingsInput,
  Photo,
  Piece,
  PlacementRecord,
  Platform,
  StartRunInput,
  StepEvent,
} from "@/core/contracts";
import type { ErrorCode } from "@/core/errors";
import type { Channel, ReviewMode } from "@/core/vocabulary";

// The browser's only door to the server. Each function names one route, and
// its types come from the same contracts the route validates against.

export class ApiError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly field?: string,
  ) {
    super(message);
  }
}

// A signed-out visitor is sent to sign in, and brought back here afterwards.
function toSignIn(): void {
  if (typeof window === "undefined" || window.location.pathname.startsWith("/sign-in")) return;
  const signIn = new URL("/sign-in", window.location.origin);
  signIn.searchParams.set("next", window.location.pathname);
  window.location.replace(signIn);
}

async function call<Data>(path: string, init?: RequestInit): Promise<Data> {
  const response = await fetch(`/api/v1${path}`, init);
  const body = await response.json().catch(() => null);
  if (body?.error?.code === "signed_out") toSignIn();
  if (!response.ok || !body) {
    // A host that refuses an upload for its size answers in its own words.
    const fallback = response.status === 413 ? "too_large" : "internal";
    throw new ApiError(body?.error?.code ?? fallback, body?.error?.message ?? "Request failed", body?.error?.field);
  }
  return body.data as Data;
}

function send<Data>(method: "POST" | "PATCH" | "DELETE", path: string, payload?: unknown): Promise<Data> {
  return call<Data>(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload ?? {}) });
}

function sendForm<Data>(path: string, form: FormData): Promise<Data> {
  return call<Data>(path, { method: "POST", body: form });
}

export type Scenario = {
  speed: "real" | "fast" | "instant";
  website: "readable" | "chaotic" | "none";
  photos: "all_usable" | "some_rejected";
  publish: "confirmed" | "rejected";
  parts?: Record<string, string>;
};

export const api = {
  startRun: (input: StartRunInput) => send<Brand>("POST", "/brands", input),
  brand: (brandId: string) => call<Brand>(`/brands/${brandId}`),
  answer: (brandId: string, input: AnswerInput) => send<Brand>("PATCH", `/brands/${brandId}`, input),
  correct: (brandId: string, input: CorrectInput) => send<Brand>("POST", `/brands/${brandId}/understood`, input),
  confirm: (brandId: string) => send<Brand>("POST", `/brands/${brandId}/confirm`, {}),
  answerFollowUps: (brandId: string, input: FollowUpsInput) => send<Brand>("POST", `/brands/${brandId}/follow-ups`, input),
  photos: (brandId: string) => call<Photo[]>(`/brands/${brandId}/photos`),
  addPhoto: (brandId: string, file: File) => {
    const form = new FormData();
    form.set("file", file);
    return sendForm<Photo>(`/brands/${brandId}/photos`, form);
  },
  addSamplePhoto: (brandId: string, sampleName: string) => {
    const form = new FormData();
    form.set("sampleName", sampleName);
    return sendForm<Photo>(`/brands/${brandId}/photos`, form);
  },
  finishPhotos: (brandId: string) => send<Photo[]>("POST", `/brands/${brandId}/photos/finish`),
  makeSet: (brandId: string, run: number) => send<Piece[]>("POST", `/brands/${brandId}/pieces`, { run }),
  makeFromIdea: (brandId: string, input: IdeaInput) => send<Piece[]>("POST", `/brands/${brandId}/ideas`, input),
  ideas: (brandId: string) => call<Idea[]>(`/brands/${brandId}/ideas`),
  stopIdea: (brandId: string, runNumber: number) => send<Piece[]>("POST", `/brands/${brandId}/ideas/stop`, { runNumber }),
  pieces: (brandId: string, run?: number) => call<Piece[]>(`/brands/${brandId}/pieces${run ? `?run=${run}` : ""}`),
  piece: (pieceId: string) => call<Piece>(`/pieces/${pieceId}`),
  pickLook: (pieceId: string, lookId: string) => send<Piece>("POST", `/pieces/${pieceId}/look`, { lookId }),
  editPiece: (pieceId: string, input: EditPieceInput) => send<Piece>("PATCH", `/pieces/${pieceId}`, input),
  keep: (brandId: string, email: string, humanToken?: string) => send<{ sentTo: string }>("POST", `/brands/${brandId}/account`, { email, humanToken }),
  signIn: (email: string, returnTo?: string, humanToken?: string) => send<{ sentTo: string }>("POST", "/sign-in", { email, returnTo, humanToken }),
  confirmLink: (token: string) => send<{ next: string }>("POST", "/sign-in/confirm", { token }),
  signOut: () => send<null>("POST", "/sign-out"),
  stopEmails: (brandKey: string, stopKey: string) => send<{ isStopped: true }>("POST", `/stop-emails?b=${encodeURIComponent(brandKey)}&k=${encodeURIComponent(stopKey)}`),
  channels: (brandId: string) => call<ChannelLink[]>(`/brands/${brandId}/channels`),
  connect: (brandId: string, channel: Channel, returnTo: string) => send<ConnectStart>("POST", `/brands/${brandId}/channels`, { channel, returnTo }),
  finishConnect: (brandId: string, channel: Channel) => send<ChannelLink[]>("POST", `/brands/${brandId}/channels/finish`, { channel }),
  placements: (brandId: string, channel: Channel) => call<PlacementRecord[]>(`/brands/${brandId}/channels/placements?channel=${channel}`),
  choosePlacement: (brandId: string, channel: Channel, placementKey: string) => send<ChannelLink[]>("PATCH", `/brands/${brandId}/channels`, { channel, placementKey }),
  disconnect: (brandId: string, channel: Channel) => send<ChannelLink[]>("DELETE", `/brands/${brandId}/channels`, { channel }),
  platforms: (brandId: string) => call<Platform[]>(`/brands/${brandId}/platforms`),
  updateBrandKit: (brandId: string, input: BrandKitInput) => send<Brand>("PATCH", `/brands/${brandId}/kit`, input),
  imageSettings: (brandId: string) => call<ImageSettings>(`/brands/${brandId}/images`),
  updateImageSettings: (brandId: string, input: ImageSettingsInput) => send<ImageSettings>("PATCH", `/brands/${brandId}/images`, input),
  uploadLogo: (brandId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return sendForm<Brand>(`/brands/${brandId}/logo`, form);
  },
  publish: (pieceId: string, channels: Channel[]) => send<Piece>("POST", `/pieces/${pieceId}/publish`, { channels }),
  download: (pieceId: string) => send<Piece>("POST", `/pieces/${pieceId}/download`),
  subscribe: (brandId: string) => send<Brand>("POST", `/brands/${brandId}/subscribe`),
  answerFocus: (brandId: string, input: FocusInput) => send<Brand>("POST", `/brands/${brandId}/focus`, input),
  loop: (brandId: string) => call<Loop>(`/brands/${brandId}/loop`),
  setReviewMode: (brandId: string, reviewMode: ReviewMode) => send<Brand>("POST", `/brands/${brandId}/review-mode`, { reviewMode }),
  approve: (brandId: string, pieceId?: string) => send<Piece[]>("POST", `/brands/${brandId}/approve`, { pieceId, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
  setTime: (pieceId: string, at: string) => send<Piece>("POST", `/pieces/${pieceId}/time`, { at }),
  reject: (brandId: string, pieceId: string, restoreTo?: "draft" | "approved") => send<Piece[]>("POST", `/brands/${brandId}/reject`, { pieceId, restoreTo }),
  brandSteps: (brandId: string) => call<StepEvent[]>(`/brands/${brandId}/steps`),
  askForHelp: (brandId: string, input: HelpRequestInput) => send<HelpRequest>("POST", `/brands/${brandId}/help-requests`, input),
  funnel: () => call<Funnel>("/funnel"),
  scenario: () => call<Scenario>("/mock/scenario"),
  setScenario: (patch: Partial<Scenario>) => send<Scenario>("POST", "/mock/scenario", patch),
  postDue: () => send<{ posted: number; failed: number; waiting: number }>("POST", "/dev/post-due", {}),
  makeDue: (aheadDays = 0) => send<{ made: number; waiting: number; resultsRead: number }>("POST", "/dev/make-due", { aheadDays }),
};
