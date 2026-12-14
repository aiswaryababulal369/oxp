/**
 * Single entry point for data access. Pick the adapter from NEXT_PUBLIC_API_MODE.
 * Default is `mock` so the client demo needs no backend.
 */
import type { OxpApi } from "./client";
import { httpApi } from "./http-adapter";
import { mockApi } from "./mock/adapter";

export const API_MODE: "mock" | "http" = process.env.NEXT_PUBLIC_API_MODE === "http" ? "http" : "mock";

export const api: OxpApi = API_MODE === "http" ? httpApi : mockApi;

export { ApiError } from "./client";
export type * from "./types";
