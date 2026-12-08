import { create } from "zustand";

export type ToastVariant = "default" | "success" | "error" | "warning";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastState {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, "id">) => void;
  removeToast: (id: string) => void;
}

const recentToastTimestamps = new Map<string, number>();

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  addToast: (toast) => {
    const dedupeKey = `${toast.variant}:${toast.title}:${toast.description ?? ""}`;
    const descKey = toast.description
      ? `${toast.variant}:desc:${toast.description}`
      : null;
    const now = Date.now();
    const lastShown = recentToastTimestamps.get(dedupeKey);
    const lastShownDesc = descKey ? recentToastTimestamps.get(descKey) : undefined;
    if (
      (lastShown && now - lastShown < 1500) ||
      (lastShownDesc && now - lastShownDesc < 1500)
    ) {
      return;
    }
    recentToastTimestamps.set(dedupeKey, now);
    if (descKey) {
      recentToastTimestamps.set(descKey, now);
    }

    const id = `${now}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-4), { ...toast, id }],
    }));
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 4500);
  },
  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));

export const toast = {
  success: (title: string, description?: string) =>
    useToastStore.getState().addToast({ title, description, variant: "success" }),
  error: (title: string, description?: string) =>
    useToastStore.getState().addToast({ title, description, variant: "error" }),
  warning: (title: string, description?: string) =>
    useToastStore.getState().addToast({ title, description, variant: "warning" }),
  info: (title: string, description?: string) =>
    useToastStore.getState().addToast({ title, description, variant: "default" }),
};
