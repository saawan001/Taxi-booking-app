import * as Sentry from "@sentry/react";
import { normalizeApiError, type NormalizedApiError } from "./apiError";

export function handleAppError(error: unknown, context?: string): NormalizedApiError {
  const normalized = normalizeApiError(error);

  if (import.meta.env.VITE_SENTRY_DSN && !normalized.isAuthError) {
    Sentry.captureException(error, {
      tags: {
        context: context || "app",
        status: String(normalized.status),
      },
    });
  }

  return normalized;
}
