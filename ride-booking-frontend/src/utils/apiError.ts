import axios, { AxiosError } from "axios";

export interface NormalizedApiError {
  status: number;
  message: string;
  code?: string;
  fieldErrors?: Record<string, string[]>;
  isNetworkError: boolean;
  isAuthError: boolean;
}

export function normalizeApiError(error: unknown): NormalizedApiError {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<Record<string, unknown>>;
    if (!axiosErr.response) {
      return {
        status: 0,
        message: "Unable to reach the server. Please check your connection.",
        isNetworkError: true,
        isAuthError: false,
      };
    }

    const { status, data } = axiosErr.response;
    const fieldErrors: Record<string, string[]> = {};
    let detailMessage: string | undefined;

    if (Array.isArray(data?.detail)) {
      const items = data.detail as Array<{ loc?: Array<string | number>; msg?: string }>;
      const messages: string[] = [];
      for (const item of items) {
        if (!item?.msg) continue;
        const field = item.loc?.length ? String(item.loc[item.loc.length - 1]) : "field";
        fieldErrors[field] = [...(fieldErrors[field] ?? []), item.msg];
        messages.push(`${field}: ${item.msg}`);
      }
      if (messages.length > 0) {
        detailMessage = messages.join(" | ");
      }
    } else if (data && typeof data === "object") {
      for (const [key, val] of Object.entries(data)) {
        if (Array.isArray(val) && val.every((item) => typeof item === "string")) {
          fieldErrors[key] = val;
        }
      }
    }

    const message =
      (typeof data?.detail === "string" && data.detail) ||
      detailMessage ||
      (typeof data?.message === "string" && data.message) ||
      (typeof data?.error === "string" && data.error) ||
      getDefaultStatusMessage(status);

    return {
      status,
      message,
      fieldErrors: Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
      isNetworkError: false,
      isAuthError: status === 401 || status === 403,
    };
  }

  if (error instanceof Error) {
    return {
      status: 500,
      message: error.message || "An unexpected error occurred.",
      isNetworkError: false,
      isAuthError: false,
    };
  }

  return {
    status: 500,
    message: "An unexpected error occurred.",
    isNetworkError: false,
    isAuthError: false,
  };
}

function getDefaultStatusMessage(status: number): string {
  switch (status) {
    case 400:
      return "Please check your input and try again.";
    case 401:
      return "Your session has expired. Please sign in again.";
    case 403:
      return "You do not have permission to perform this action.";
    case 404:
      return "The requested resource was not found.";
    case 422:
      return "Validation failed. Please review the form fields.";
    case 429:
      return "Too many requests. Please wait a moment and try again.";
    case 500:
    case 502:
    case 503:
      return "Server error. Please try again shortly.";
    default:
      return "Something went wrong. Please try again.";
  }
}
