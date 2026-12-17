export type UserRole = "customer" | "rider" | "admin";

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  is_active: boolean;
  is_verified?: boolean;
  verification_status?: string;
  is_online?: boolean;
  rating?: number;
  wallet_balance?: number;
  city?: string | null;
  vehicle_model?: string | null;
  vehicle_plate?: string | null;
}

export interface PlaceSuggestion {
  label: string;
  address: string;
  latitude: number;
  longitude: number;
}

export interface RouteInfo {
  distance_km: number;
  duration_minutes: number;
  polyline: [number, number][];
}

export interface VehicleCategory {
  id: number;
  category_name: string;
  slug?: string;
  description?: string;
  base_fare: number;
  per_km_rate: number;
  per_minute_rate: number;
  minimum_fare: number;
  seating_capacity: number;
}

export interface FareEstimate {
  distance_km: number;
  duration_minutes: number;
  base_fare: number;
  distance_fare: number;
  time_fare: number;
  additional_charges: number;
  discount: number;
  final_fare: number;
  currency: string;
  vehicle_category: {
    id: number;
    name: string;
    capacity: number;
  };
  coupon_applied?: string | null;
}

export type BookingStatus =
  | "pending"
  | "searching"
  | "accepted"
  | "driver_assigned"
  | "arrived"
  | "in_progress"
  | "completed"
  | "cancelled";

export interface SharedPassengerManifestItem {
  booking_id: number;
  customer_id: number;
  passenger_name: string;
  passenger_phone?: string | null;
  pickup_address: string;
  pickup_latitude: number;
  pickup_longitude: number;
  dropoff_address: string;
  dropoff_latitude: number;
  dropoff_longitude: number;
  distance_km: number;
  seats_booked: number;
  original_solo_fare: number;
  final_fare: number;
  savings: number;
  status: BookingStatus;
  payment_status: string;
}

export interface SharedRideGroupSummary {
  id: number;
  driver_id?: number | null;
  vehicle_category_id?: number | null;
  max_seats: number;
  seats_occupied: number;
  split_mode: "equal" | "distance_proportional";
  total_pool_fare: number;
  status: string;
  passenger_count: number;
  passengers: SharedPassengerManifestItem[];
}

export interface SharedFarePreviewResponse {
  solo_fare: number;
  estimated_shared_fare: number;
  estimated_pool_total: number;
  estimated_savings: number;
  savings_percent: number;
  split_mode: "equal" | "distance_proportional";
  assumed_riders: number;
  distance_km: number;
  matching_pool_found: boolean;
  matching_group_id?: number | null;
  current_pool_riders: number;
}

export interface Booking {
  id: number;
  customer_id: number;
  driver_id?: number | null;
  vehicle_category_id?: number | null;
  vehicle_category_name?: string | null;
  pickup_address: string;
  pickup_latitude: number;
  pickup_longitude: number;
  dropoff_address: string;
  dropoff_latitude: number;
  dropoff_longitude: number;
  distance_km: number;
  duration_minutes: number;
  base_fare: number;
  additional_charges: number;
  discount: number;
  final_fare: number;
  coupon_code?: string | null;
  status: BookingStatus;
  otp?: string | null;
  is_shared?: boolean;
  shared_group_id?: number | null;
  fare_split_mode?: "equal" | "distance_proportional";
  seats_booked?: number;
  original_solo_fare?: number;
  shared_group?: SharedRideGroupSummary | null;
  family_member_id?: number | null;
  passenger_name?: string | null;
  passenger_phone?: string | null;
  /** Only sent to the assigned driver while the ride is active. */
  customer_name?: string | null;
  customer_phone?: string | null;
  women_driver_preferred?: boolean;
  senior_assistance_needed?: boolean;
  guardian_notes?: string | null;
  share_token?: string | null;
  payment_status: string;
  preferred_payment_method?: string;
  is_scheduled?: boolean;
  scheduled_at?: string | null;
  created_at: string;
}

export interface TrackingSnapshot {
  booking: {
    id: number;
    status: BookingStatus;
    pickup_latitude: number;
    pickup_longitude: number;
    dropoff_latitude: number;
    dropoff_longitude: number;
    pickup_address?: string;
    dropoff_address?: string;
    route_polyline?: [number, number][] | null;
  };
  driver?: {
    id: number;
    name?: string | null;
    phone?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    rating?: number | null;
    vehicle_model?: string | null;
    vehicle_plate?: string | null;
  } | null;
  eta_minutes?: number | null;
}

export interface PaymentTransaction {
  id: number;
  booking_id: number;
  order_id: string;
  payment_id?: string | null;
  amount: number;
  currency: string;
  method: string;
  gateway: string;
  status: string;
  created_at: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  notification_type?: string;
  reference_id?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface FamilyMember {
  id: number;
  owner_id: number;
  full_name: string;
  phone: string;
  relationship_type: "parent" | "child" | "spouse" | "other";
  profile_type: "senior_citizen" | "child" | "women_safety" | "standard";
  age?: number | null;
  require_otp: boolean;
  auto_share_trip: boolean;
  women_driver_preferred: boolean;
  assistance_needed: boolean;
  max_fare_limit?: number | null;
  notes?: string | null;
}

export interface EmergencyContact {
  id: number;
  user_id: number;
  name: string;
  phone: string;
  relationship: string;
  is_primary: boolean;
}

export interface SavedAddress {
  id: number;
  label: string;
  address: string;
  latitude: number;
  longitude: number;
}

export interface DriverEarnings {
  today: number;
  weekly: number;
  monthly: number;
  total: number;
  completed_rides: number;
}

export interface AiRidePlanResponse {
  summary: string;
  needs_clarification: boolean;
  pickup: PlaceSuggestion | null;
  dropoff: PlaceSuggestion | null;
  max_budget: number | null;
  within_budget: boolean;
  recommended_category: FareEstimate | null;
  options: FareEstimate[];
  coupon_code?: string | null;
}