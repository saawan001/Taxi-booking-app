import { create } from "zustand";
import type { FareEstimate, PlaceSuggestion, RouteInfo } from "../types";

interface BookingDraftState {
  pickup: PlaceSuggestion | null;
  dropoff: PlaceSuggestion | null;
  route: RouteInfo | null;
  estimates: FareEstimate[];
  selectedCategoryId: number | null;
  couponCode: string;
  paymentMethod: "cash" | "wallet" | "razorpay";
  setPickup: (pickup: PlaceSuggestion | null) => void;
  setDropoff: (dropoff: PlaceSuggestion | null) => void;
  setRoute: (route: RouteInfo | null) => void;
  setEstimates: (estimates: FareEstimate[]) => void;
  setSelectedCategoryId: (id: number | null) => void;
  setCouponCode: (code: string) => void;
  setPaymentMethod: (method: "cash" | "wallet" | "razorpay") => void;
  resetDraft: () => void;
}

export const useBookingStore = create<BookingDraftState>((set) => ({
  pickup: null,
  dropoff: null,
  route: null,
  estimates: [],
  selectedCategoryId: null,
  couponCode: "",
  paymentMethod: "cash",
  setPickup: (pickup) => set({ pickup }),
  setDropoff: (dropoff) => set({ dropoff }),
  setRoute: (route) => set({ route }),
  setEstimates: (estimates) => set({ estimates }),
  setSelectedCategoryId: (selectedCategoryId) => set({ selectedCategoryId }),
  setCouponCode: (couponCode) => set({ couponCode }),
  setPaymentMethod: (paymentMethod) => set({ paymentMethod }),
  resetDraft: () =>
    set({
      pickup: null,
      dropoff: null,
      route: null,
      estimates: [],
      selectedCategoryId: null,
      couponCode: "",
      paymentMethod: "cash",
    }),
}));
