export type UserRole = "customer" | "rider" | "admin";
export type ApiUserRole = 0 | 1 | 2;

export interface ApiResponse<T> {
  success: boolean;
  status: number;
  message: string;
  data: T | null;
}

export interface User {
  id: string;
  email: string;
  phone?: string;
  full_name?: string;
  first_name?: string;
  last_name?: string;
  role: UserRole;
  is_active?: boolean;
  avatar_url?: string;
  profile_image_url?: string | null;
  language?: string | null;
  city?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  referral_code?: string | null;
  referred_by?: number | null;
  is_email_verified?: boolean;
  is_phone_verified?: boolean;
  wallet_balance?: number;
  created_at?: string;
}

export interface AuthTokens {
  access: string;
  refresh?: string;
}

export interface LoginPayload {
  email?: string | null;
  phone?: string | null;
  password?: string | null;
  otp?: string | null;
  role: UserRole;
}

export interface RegisterPayload {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  referral_code?: string | null;
}

export interface SavedAddress {
  id: string | number;
  user_id?: number;
  label: string;
  address: string;
  latitude: number;
  longitude: number;
  created_at?: string;
}

export interface LocationSuggestion {
  id?: string;
  place_id?: string | null;
  label: string;
  name?: string;
  address: string;
  formatted_address?: string;
  latitude: number;
  longitude: number;
}

export interface GeocodeResponse {
  address: string;
  latitude: number;
  longitude: number;
  place_id?: string | null;
}

export interface ReverseGeocodeResponse {
  formatted_address: string;
  city: string;
  state: string;
  country: string;
  postal_code?: string | null;
  latitude: number;
  longitude: number;
}

export interface RouteInfo {
  route_id?: string;
  summary?: string;
  distance_km: number;
  duration_minutes: number;
  distance_meters?: number;
  duration_seconds?: number;
  polyline?: [number, number][];
  geometry?: [number, number][];
  provider?: string;
}

export interface VehicleCategory {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  capacity?: number;
  base_fare?: number;
  per_km_rate?: number;
  per_minute_rate?: number;
  minimum_fare?: number;
  estimated_fare?: number;
  eta_minutes?: number;
  image_url?: string;
}

export interface Vehicle {
  id: string;
  category_id?: string;
  category_name?: string;
  make: string;
  model: string;
  year: number;
  color: string;
  license_plate: string;
  verification_status?: "pending" | "approved" | "rejected";
  is_active?: boolean;
  is_available?: boolean;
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

export interface DriverSummary {
  id: string | number;
  full_name?: string;
  name?: string;
  phone?: string;
  rating?: number;
  avatar_url?: string;
  vehicle?: Vehicle;
  vehicle_model?: string | null;
  vehicle_plate?: string | null;
  current_latitude?: number;
  current_longitude?: number;
  latitude?: number;
  longitude?: number;
  distance_km?: number;
  is_online?: boolean;
  last_updated?: string | null;
}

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
  payment_status: "pending" | "paid" | "failed" | "refunded";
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
  id: string;
  customer_id?: string;
  customer_name?: string;
  customer_phone?: string;
  driver_id?: string;
  driver?: DriverSummary;
  pickup_address: string;
  pickup_latitude: number;
  pickup_longitude: number;
  dropoff_address: string;
  dropoff_latitude: number;
  dropoff_longitude: number;
  vehicle_category_id?: string;
  vehicle_category_name?: string;
  status: BookingStatus;
  estimated_fare?: number;
  final_fare?: number;
  discount_amount?: number;
  coupon_code?: string;
  distance_km?: number;
  duration_minutes?: number;
  otp?: string;
  payment_status?: "pending" | "paid" | "failed" | "refunded";
  is_shared?: boolean;
  shared_group_id?: number | null;
  fare_split_mode?: "equal" | "distance_proportional";
  seats_booked?: number;
  original_solo_fare?: number;
  shared_group?: SharedRideGroupSummary | null;
  family_member_id?: number | null;
  passenger_name?: string | null;
  passenger_phone?: string | null;
  women_driver_preferred?: boolean;
  senior_assistance_needed?: boolean;
  guardian_notes?: string | null;
  share_token?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface FareEstimateResponse {
  distance_km: number;
  duration_minutes: number;
  distance_meters?: number;
  duration_seconds?: number;
  base_fare?: number;
  distance_fare?: number;
  time_fare?: number;
  additional_charges?: number;
  discount?: number;
  final_fare?: number;
  currency?: string;
  vehicle_category?: VehicleCategory;
  coupon_applied?: string | null;
  categories?: VehicleCategory[];
  estimated_fare?: number;
  discount_amount?: number;
}

export interface BookingTrackDriver {
  id: string | number;
  name?: string | null;
  phone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  last_updated?: string | null;
  rating?: number | null;
  vehicle_model?: string | null;
  vehicle_plate?: string | null;
}

export interface BookingTrackResponse {
  booking: Booking & { route_polyline?: [number, number][] | null };
  driver?: BookingTrackDriver | null;
  eta_minutes?: number | null;
  driver_latitude?: number;
  driver_longitude?: number;
}

export interface DriverDocument {
  id: string;
  document_type: string;
  file_url?: string;
  status: "pending" | "approved" | "rejected";
  rejection_reason?: string;
  uploaded_at?: string;
}

export interface DriverProfile {
  id: string;
  user?: User;
  full_name?: string;
  email?: string;
  phone?: string;
  license_number?: string;
  verification_status: "pending" | "approved" | "rejected";
  is_online: boolean;
  rating?: number;
  total_rides?: number;
  documents?: DriverDocument[];
  vehicles?: Vehicle[];
}

export interface DriverEarnings {
  today: number;
  weekly: number;
  monthly: number;
  total: number;
  completed_rides: number;
  history?: Array<{
    id: string;
    date: string;
    amount: number;
    booking_id: string;
    pickup_address?: string;
    dropoff_address?: string;
  }>;
}

export interface PaymentTransaction {
  id: string;
  booking_id: string;
  amount: number;
  currency?: string;
  status: "pending" | "paid" | "failed" | "refunded";
  method?: string;
  order_id?: string;
  refund_status?: string;
  created_at: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  type?: string;
  notification_type?: string;
  reference_id?: string | null;
  created_at: string;
}

export interface Coupon {
  id: string;
  code: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  min_fare?: number;
  max_discount?: number;
  expires_at?: string;
  is_active: boolean;
}

export interface Review {
  id: string;
  booking_id: string;
  rating: number;
  comment?: string;
  reviewer_name?: string;
  driver_name?: string;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  subject: string;
  description: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority?: "low" | "medium" | "high";
  created_at: string;
}

export interface AdminDashboardStats {
  total_customers: number;
  total_drivers: number;
  active_rides: number;
  completed_rides: number;
  cancelled_rides: number;
  total_revenue: number;
  pending_driver_verifications?: number;
  revenue_series?: Array<{ label: string; revenue: number; rides: number }>;
  recent_bookings?: Booking[];
}

export interface PlatformSettings {
  base_fare: number;
  per_km_rate: number;
  per_minute_rate: number;
  cancellation_fee: number;
  free_cancellation_minutes: number;
  commission_percentage: number;
}
