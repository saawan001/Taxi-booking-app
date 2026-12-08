import api from "./api";
import { API_ENDPOINTS } from "@/constants";
import type { ApiResponse, Vehicle, VehicleCategory } from "@/types";

interface BackendVehicleCategory {
  id: number | string;
  vehicle_type?: number;
  category_name?: string;
  name?: string;
  description?: string | null;
  seating_capacity?: number;
  capacity?: number;
  is_active?: boolean;
  base_fare?: number;
  per_km_rate?: number;
  estimated_fare?: number;
  eta_minutes?: number;
  image_url?: string;
}

interface BackendVehicle {
  id: number | string;
  driver_id?: number;
  vehicle_type?: number;
  vehicle_name?: string;
  category_id?: number | string;
  category_name?: string;
  brand?: string;
  make?: string;
  model: string;
  year?: number;
  color: string;
  registration_number?: string;
  license_plate?: string;
  seating_capacity?: number;
  vehicle_image?: string | null;
  is_active?: boolean;
  is_available?: boolean;
}

function mapCategory(raw: BackendVehicleCategory): VehicleCategory {
  return {
    id: String(raw.id),
    name: raw.name ?? raw.category_name ?? "Vehicle",
    description: raw.description ?? undefined,
    capacity: raw.capacity ?? raw.seating_capacity,
    base_fare: raw.base_fare,
    per_km_rate: raw.per_km_rate,
    estimated_fare: raw.estimated_fare,
    eta_minutes: raw.eta_minutes,
    image_url: raw.image_url,
  };
}

function mapVehicle(raw: BackendVehicle): Vehicle {
  return {
    id: String(raw.id),
    category_id: raw.category_id !== undefined ? String(raw.category_id) : undefined,
    category_name: raw.category_name ?? raw.vehicle_name,
    make: raw.make ?? raw.brand ?? "",
    model: raw.model,
    year: raw.year ?? new Date().getFullYear(),
    color: raw.color,
    license_plate: raw.license_plate ?? raw.registration_number ?? "",
    is_active: raw.is_active ?? raw.is_available,
    is_available: raw.is_available ?? raw.is_active,
  };
}

function unwrapData<T>(payload: ApiResponse<T> | T): T {
  if (payload && typeof payload === "object" && "data" in payload && "success" in payload) {
    return (payload as ApiResponse<T>).data as T;
  }
  return payload as T;
}

export const vehicleService = {
  getAll: async () => {
    const res = await api.get<ApiResponse<BackendVehicle[]> | BackendVehicle[]>(
      API_ENDPOINTS.VEHICLES.LIST
    );
    const items = unwrapData(res.data);
    return {
      ...res,
      data: Array.isArray(items) ? items.map(mapVehicle) : [],
    };
  },

  create: async (payload: Omit<Vehicle, "id"> & { vehicle_type?: number; seating_capacity?: number }) => {
    const res = await api.post<ApiResponse<BackendVehicle> | BackendVehicle>(
      API_ENDPOINTS.VEHICLES.LIST,
      {
        vehicle_type: payload.vehicle_type ?? 5,
        vehicle_name: `${payload.make} ${payload.model}`.trim(),
        category_id: Number(payload.category_id) || 1,
        brand: payload.make,
        model: payload.model,
        color: payload.color,
        registration_number: payload.license_plate,
        seating_capacity: payload.seating_capacity ?? 4,
      }
    );
    return {
      ...res,
      data: mapVehicle(unwrapData(res.data)),
    };
  },

  update: async (id: string, payload: Partial<Vehicle>) => {
    const body: Record<string, unknown> = {
      ...(payload.make !== undefined ? { brand: payload.make, make: payload.make } : {}),
      ...(payload.model !== undefined ? { model: payload.model } : {}),
      ...(payload.make || payload.model
        ? { vehicle_name: `${payload.make ?? ""} ${payload.model ?? ""}`.trim() }
        : {}),
      ...(payload.year !== undefined ? { year: payload.year } : {}),
      ...(payload.color !== undefined ? { color: payload.color } : {}),
      ...(payload.license_plate !== undefined
        ? { registration_number: payload.license_plate, license_plate: payload.license_plate }
        : {}),
      ...(payload.category_id !== undefined && payload.category_id !== ""
        ? { category_id: Number(payload.category_id) || payload.category_id }
        : {}),
    };
    const res = await api.put<ApiResponse<BackendVehicle> | BackendVehicle>(
      API_ENDPOINTS.VEHICLES.RIDER_DETAIL(id),
      body
    );
    return {
      ...res,
      data: mapVehicle(unwrapData(res.data)),
    };
  },

  updateAvailability: async (id: string, isAvailable: boolean) => {
    const res = await api.patch<ApiResponse<BackendVehicle> | BackendVehicle>(
      API_ENDPOINTS.VEHICLES.RIDER_AVAILABILITY(id),
      { is_available: isAvailable, is_active: isAvailable }
    );
    const data = unwrapData(res.data);
    return {
      ...res,
      data: data && typeof data === "object" && "id" in data ? mapVehicle(data) : data,
    };
  },

  remove: (id: string) => api.delete(API_ENDPOINTS.VEHICLES.RIDER_DETAIL(id)),

  uploadImage: (id: string | number, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return api.post(API_ENDPOINTS.VEHICLES.UPLOAD_IMAGE(id), formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  getCategories: async () => {
    const res = await api.get<ApiResponse<BackendVehicleCategory[]> | BackendVehicleCategory[]>(
      API_ENDPOINTS.VEHICLES.CATEGORIES
    );
    const items = unwrapData(res.data);
    return {
      ...res,
      data: Array.isArray(items) ? items.map(mapCategory) : [],
    };
  },
};
