import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { LocationSuggestion, RouteInfo, VehicleCategory } from "@/types";

interface BookingDraftState {
  pickup: LocationSuggestion | null;
  dropoff: LocationSuggestion | null;
  route: RouteInfo | null;
  selectedCategory: VehicleCategory | null;
  couponCode: string;
  setPickup: (pickup: LocationSuggestion | null) => void;
  setDropoff: (dropoff: LocationSuggestion | null) => void;
  setRoute: (route: RouteInfo | null) => void;
  setSelectedCategory: (category: VehicleCategory | null) => void;
  setCouponCode: (code: string) => void;
  resetDraft: () => void;
}

export const useBookingStore = create<BookingDraftState>()(
  persist(
    (set) => ({
      pickup: null,
      dropoff: null,
      route: null,
      selectedCategory: null,
      couponCode: "",
      setPickup: (pickup) => set({ pickup }),
      setDropoff: (dropoff) => set({ dropoff }),
      setRoute: (route) => set({ route }),
      setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
      setCouponCode: (couponCode) => set({ couponCode }),
      resetDraft: () =>
        set({
          pickup: null,
          dropoff: null,
          route: null,
          selectedCategory: null,
          couponCode: "",
        }),
    }),
    {
      name: "rydr-booking-draft",
      storage: createJSONStorage(() => sessionStorage),
    }
  )
);
