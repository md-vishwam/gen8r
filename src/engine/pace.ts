// How long the product waits for engine work. The mock compresses real job
// times; the real build replaces this with job completion.
export { readyAt, waitSeconds } from "./mock/scenario";
