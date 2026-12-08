import api from "./api";
import type { FareEstimateResponse } from "@/types";

export interface AiResolvedLocation {
  label: string;
  address: string;
  latitude: number;
  longitude: number;
}

export interface AiRidePlanResponse {
  summary: string;
  needs_clarification: boolean;
  pickup: AiResolvedLocation | null;
  dropoff: AiResolvedLocation | null;
  max_budget: number | null;
  within_budget: boolean;
  recommended_category: FareEstimateResponse | null;
  options: FareEstimateResponse[];
  coupon_code?: string | null;
  is_scheduled: boolean;
  scheduled_at?: string | null;
}

export const aiService = {
  planRide: (payload: {
    prompt: string;
    pickup_latitude?: number;
    pickup_longitude?: number;
    pickup_address?: string;
  }) => api.post<AiRidePlanResponse>("/api/ai/plan-ride/", payload),
};
