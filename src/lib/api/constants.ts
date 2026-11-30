/**
 * Client-safe constants shared by both server services and client components.
 * (Kept free of any DB/server imports so it can be bundled for the browser.)
 */

export const API_SCOPES = [
  "appointments:read",
  "appointments:write",
  "patients:read",
  "patients:write",
  "services:read",
] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export const WEBHOOK_EVENTS = [
  "appointment.created",
  "appointment.completed",
  "invoice.paid",
] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];
