import api from "./api";
import { API_ENDPOINTS } from "@/constants";
import type {
  GeocodeResponse,
  LocationSuggestion,
  ReverseGeocodeResponse,
  RouteInfo,
} from "@/types";

export interface AutocompleteApiResponse {
  results: Array<{
    place_id: string;
    name: string;
    formatted_address: string;
    latitude: number;
    longitude: number;
  }>;
}

export const locationService = {
  autocomplete: (query: string, signal?: AbortSignal, limit = 5) =>
    api.get<LocationSuggestion[] | AutocompleteApiResponse>(
      API_ENDPOINTS.LOCATIONS.AUTOCOMPLETE,
      {
        params: { q: query, limit },
        signal,
      }
    ),

  geocode: (address: string) =>
    api.get<GeocodeResponse>(API_ENDPOINTS.LOCATIONS.GEOCODE, {
      params: { address },
    }),

  reverseGeocode: (latitude: number, longitude: number) =>
    api.get<ReverseGeocodeResponse>(API_ENDPOINTS.LOCATIONS.REVERSE_GEOCODE, {
      params: { latitude, longitude },
    }),

  calculateRoute: (payload: {
    pickup_latitude: number;
    pickup_longitude: number;
    dropoff_latitude: number;
    dropoff_longitude: number;
  }) => api.post<RouteInfo>(API_ENDPOINTS.LOCATIONS.ROUTE_CALCULATE, payload),

  getAlternativeRoutes: (params: {
    pickup_latitude: number;
    pickup_longitude: number;
    dropoff_latitude: number;
    dropoff_longitude: number;
  }) => api.get<RouteInfo[]>(API_ENDPOINTS.LOCATIONS.ROUTE_ALTERNATIVES, { params }),
};
