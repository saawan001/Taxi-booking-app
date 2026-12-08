import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "@/store/authStore";
import type {
  AdminDashboardStats,
  AppNotification,
  Booking,
  Coupon,
  DriverEarnings,
  DriverProfile,
  LocationSuggestion,
  PaymentTransaction,
  PlatformSettings,
  Review,
  SavedAddress,
  SupportTicket,
  User,
  UserRole,
  Vehicle,
  VehicleCategory,
} from "@/types";

const DEMO_USER_PROFILE_KEY = "rydr_demo_user_profile";

export interface DemoUserDetails {
  full_name: string;
  phone: string;
  email?: string;
}

export function getStoredDemoProfile(): DemoUserDetails {
  try {
    const raw = localStorage.getItem(DEMO_USER_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoUserDetails>;
      return {
        full_name: parsed.full_name?.trim() || "",
        phone: parsed.phone?.trim() || "",
        email: parsed.email?.trim() || "",
      };
    }
  } catch {
    // ignore storage errors
  }
  return { full_name: "", phone: "", email: "" };
}

export function setStoredDemoProfile(details: DemoUserDetails): void {
  try {
    localStorage.setItem(
      DEMO_USER_PROFILE_KEY,
      JSON.stringify({
        full_name: details.full_name.trim(),
        phone: details.phone.trim(),
        email: details.email?.trim() || "",
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function isDemoSession(): boolean {
  const token = useAuthStore.getState().accessToken;
  return Boolean(token && token.startsWith("demo-access-"));
}

export function getDemoUser(role: UserRole, details?: DemoUserDetails): User {
  const stored = getStoredDemoProfile();
  const resolvedName =
    details?.full_name?.trim() ||
    stored.full_name ||
    (role === "rider" ? "Demo Driver" : role === "admin" ? "Demo Ops" : "Guest Rider");
  const resolvedPhone = details?.phone?.trim() || stored.phone || "";
  const resolvedEmail =
    details?.email?.trim() ||
    stored.email ||
    (role === "rider"
      ? "driver@rydr.demo"
      : role === "admin"
        ? "ops@rydr.demo"
        : "guest@rydr.demo");

  if (details?.full_name?.trim() || details?.phone?.trim()) {
    setStoredDemoProfile({
      full_name: resolvedName,
      phone: resolvedPhone,
      email: resolvedEmail,
    });
  }

  return {
    id: `demo-${role}-1`,
    email: resolvedEmail,
    phone: resolvedPhone,
    full_name: resolvedName,
    role,
    is_email_verified: false,
    is_phone_verified: false,
    created_at: new Date().toISOString(),
  };
}

const DEMO_LOCATIONS: LocationSuggestion[] = [
  {
    id: "loc-1",
    label: "Connaught Place",
    address: "Connaught Place, New Delhi, Delhi 110001",
    latitude: 28.6315,
    longitude: 77.2167,
  },
  {
    id: "loc-2",
    label: "Indira Gandhi International Airport (T3)",
    address: "Terminal 3, IGI Airport, New Delhi 110037",
    latitude: 28.5562,
    longitude: 77.1,
  },
  {
    id: "loc-3",
    label: "Cyber Hub, Gurugram",
    address: "DLF Cyber City, Phase 2, Gurugram, Haryana 122002",
    latitude: 28.495,
    longitude: 77.0895,
  },
  {
    id: "loc-4",
    label: "Hauz Khas Village",
    address: "Hauz Khas, South Delhi, New Delhi 110016",
    latitude: 28.5494,
    longitude: 77.2001,
  },
];

const DEMO_CATEGORIES: VehicleCategory[] = [
  {
    id: "cat-moto",
    name: "RydrMoto",
    description: "Quick two-wheeler",
    capacity: 1,
    base_fare: 20,
    per_km_rate: 7,
    estimated_fare: 115,
    eta_minutes: 2,
  },
  {
    id: "cat-auto",
    name: "RydrAuto",
    description: "Breezy 3-wheeler rides",
    capacity: 3,
    base_fare: 30,
    per_km_rate: 10,
    estimated_fare: 175,
    eta_minutes: 3,
  },
  {
    id: "cat-go",
    name: "RydrGo",
    description: "Affordable compact sedan",
    capacity: 4,
    base_fare: 45,
    per_km_rate: 12,
    estimated_fare: 245,
    eta_minutes: 3,
  },
  {
    id: "cat-ev",
    name: "RydrEV",
    description: "Quiet zero-emission electric",
    capacity: 4,
    base_fare: 50,
    per_km_rate: 13,
    estimated_fare: 260,
    eta_minutes: 4,
  },
  {
    id: "cat-prime",
    name: "RydrPrime",
    description: "Top-rated comfort sedan",
    capacity: 4,
    base_fare: 60,
    per_km_rate: 15,
    estimated_fare: 310,
    eta_minutes: 4,
  },
  {
    id: "cat-xl",
    name: "RydrXL",
    description: "Spacious 6-seater SUV",
    capacity: 6,
    base_fare: 75,
    per_km_rate: 18,
    estimated_fare: 390,
    eta_minutes: 5,
  },
  {
    id: "cat-premier",
    name: "RydrPremier",
    description: "Executive luxury sedan",
    capacity: 4,
    base_fare: 110,
    per_km_rate: 24,
    estimated_fare: 520,
    eta_minutes: 6,
  },
];

const demoBookings: Booking[] = [
  {
    id: "bk-1001-active",
    customer_id: "demo-customer-1",
    customer_name: "Aarav Sharma",
    customer_phone: "+91 98765 12345",
    driver_id: "demo-driver-1",
    driver: {
      id: "demo-driver-1",
      full_name: "Vikram Singh",
      phone: "+91 98765 43210",
      rating: 4.9,
      current_latitude: 28.618,
      current_longitude: 77.205,
      vehicle: {
        id: "veh-1",
        make: "Hyundai",
        model: "Aura",
        year: 2024,
        color: "Obsidian Black",
        license_plate: "DL 01 RT 4821",
        verification_status: "approved",
      },
    },
    pickup_address: "Connaught Place, New Delhi",
    pickup_latitude: 28.6315,
    pickup_longitude: 77.2167,
    dropoff_address: "IGI Airport Terminal 3, New Delhi",
    dropoff_latitude: 28.5562,
    dropoff_longitude: 77.1,
    vehicle_category_id: "cat-go",
    vehicle_category_name: "RydrGo",
    status: "in_progress",
    estimated_fare: 365,
    distance_km: 16.4,
    duration_minutes: 34,
    otp: "4829",
    payment_status: "pending",
    created_at: new Date(Date.now() - 18 * 60000).toISOString(),
  },
  {
    id: "bk-1002-pending",
    customer_id: "demo-customer-2",
    customer_name: "Priya Nair",
    customer_phone: "+91 98200 11223",
    pickup_address: "Hauz Khas Village, New Delhi",
    pickup_latitude: 28.5494,
    pickup_longitude: 77.2001,
    dropoff_address: "DLF Cyber Hub, Gurugram",
    dropoff_latitude: 28.495,
    dropoff_longitude: 77.0895,
    vehicle_category_id: "cat-go",
    vehicle_category_name: "RydrGo",
    status: "pending",
    estimated_fare: 280,
    distance_km: 14.2,
    duration_minutes: 28,
    created_at: new Date(Date.now() - 4 * 60000).toISOString(),
  },
  {
    id: "bk-1000-done",
    customer_id: "demo-customer-1",
    customer_name: "Aarav Sharma",
    driver_id: "demo-driver-1",
    pickup_address: "DLF Cyber Hub, Gurugram",
    pickup_latitude: 28.495,
    pickup_longitude: 77.0895,
    dropoff_address: "Connaught Place, New Delhi",
    dropoff_latitude: 28.6315,
    dropoff_longitude: 77.2167,
    vehicle_category_name: "RydrXL",
    status: "completed",
    estimated_fare: 490,
    final_fare: 490,
    distance_km: 24.5,
    duration_minutes: 45,
    payment_status: "paid",
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
];

const demoAddresses: SavedAddress[] = [
  {
    id: "addr-1",
    label: "Home",
    address: "Hauz Khas Enclave, New Delhi 110016",
    latitude: 28.5494,
    longitude: 77.2001,
  },
  {
    id: "addr-2",
    label: "Work",
    address: "DLF Cyber City, Phase 2, Gurugram",
    latitude: 28.495,
    longitude: 77.0895,
  },
];

const demoVehicles: Vehicle[] = [
  {
    id: "veh-1",
    category_id: "cat-go",
    category_name: "RydrGo",
    make: "Hyundai",
    model: "Aura",
    year: 2024,
    color: "Obsidian Black",
    license_plate: "DL 01 RT 4821",
    verification_status: "approved",
    is_active: true,
  },
];

let demoDriverOnline = true;

const demoDriverEarnings: DriverEarnings = {
  today: 1840,
  weekly: 11420,
  monthly: 46850,
  total: 184200,
  completed_rides: 342,
  history: [
    {
      id: "earn-1",
      date: new Date(Date.now() - 3600000).toISOString(),
      amount: 490,
      booking_id: "bk-1000-done",
      pickup_address: "DLF Cyber Hub",
      dropoff_address: "Connaught Place",
    },
    {
      id: "earn-2",
      date: new Date(Date.now() - 7200000).toISOString(),
      amount: 315,
      booking_id: "bk-0999-done",
      pickup_address: "Saket Select City",
      dropoff_address: "IGI Terminal 3",
    },
  ],
};

const demoPayments: PaymentTransaction[] = [
  {
    id: "pay-9001",
    booking_id: "bk-1000-done",
    amount: 490,
    currency: "INR",
    status: "paid",
    method: "UPI",
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
];

const demoNotifications: AppNotification[] = [
  {
    id: "notif-1",
    title: "Welcome to Rydr Demo Mode",
    message: "You are exploring the full platform with live interactive demo data (no backend required).",
    is_read: false,
    created_at: new Date().toISOString(),
  },
];

const demoCoupons: Coupon[] = [
  {
    id: "cpn-1",
    code: "RYDR20",
    discount_type: "percentage",
    discount_value: 20,
    is_active: true,
  },
  {
    id: "cpn-2",
    code: "FIRST50",
    discount_type: "fixed",
    discount_value: 50,
    is_active: true,
  },
];

const demoReviews: Review[] = [
  {
    id: "rev-1",
    booking_id: "bk-1000-done",
    rating: 5,
    comment: "Smooth drive and punctual pickup!",
    created_at: new Date(Date.now() - 82000000).toISOString(),
  },
];

const demoTickets: SupportTicket[] = [
  {
    id: "tkt-1",
    subject: "Receipt copy for airport ride",
    description: "Need GST invoice for my trip on Tuesday.",
    status: "open",
    priority: "medium",
    created_at: new Date(Date.now() - 43200000).toISOString(),
  },
];

let demoSettings: PlatformSettings = {
  base_fare: 45,
  per_km_rate: 12,
  per_minute_rate: 2,
  cancellation_fee: 30,
  free_cancellation_minutes: 3,
  commission_percentage: 20,
};

function ok<T>(config: InternalAxiosRequestConfig, data: T): AxiosResponse<T> {
  return {
    data,
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  };
}

export async function handleDemoRequest(
  config: InternalAxiosRequestConfig
): Promise<AxiosResponse> {
  await new Promise((r) => setTimeout(r, 180));

  const url = config.url || "";
  const method = (config.method || "get").toLowerCase();
  const body =
    typeof config.data === "string"
      ? (JSON.parse(config.data) as Record<string, unknown>)
      : ((config.data as Record<string, unknown>) || {});
  const currentUser = useAuthStore.getState().user ?? getDemoUser("customer");

  // Auth
  if (url.includes("/api/auth/me/")) return ok(config, currentUser);
  if (url.includes("/api/auth/logout/")) return ok(config, { message: "Logged out" });

  // Users & Profile
  if (url.includes("/api/users/profile/")) return ok(config, currentUser);
  if (url.includes("/api/v1/users/addresses/") || url.includes("/api/users/addresses/")) {
    if (method === "post") {
      const created: SavedAddress = {
        id: `addr-${Date.now()}`,
        label: String(body.label || "Saved"),
        address: String(body.address || ""),
        latitude: Number(body.latitude || 28.6139),
        longitude: Number(body.longitude || 77.209),
      };
      demoAddresses.push(created);
      return ok(config, created);
    }
    if (method === "delete") return ok(config, { deleted: true });
    return ok(config, demoAddresses);
  }

  // Locations & Routes
  if (url.includes("/api/v1/locations/autocomplete/") || url.includes("/api/locations/autocomplete/")) {
    const q = String(config.params?.q || "").toLowerCase();
    const matches = DEMO_LOCATIONS.filter(
      (l) => l.label.toLowerCase().includes(q) || l.address.toLowerCase().includes(q)
    );
    return ok(config, matches.length > 0 ? matches : DEMO_LOCATIONS);
  }
  if (url.includes("/api/v1/routes/calculate/") || url.includes("/api/routes/calculate/")) {
    return ok(config, {
      distance_km: 14.8,
      duration_minutes: 31,
      polyline: [
        [Number(body.pickup_latitude || 28.6315), Number(body.pickup_longitude || 77.2167)],
        [28.59, 77.16],
        [Number(body.dropoff_latitude || 28.5562), Number(body.dropoff_longitude || 77.1)],
      ],
    });
  }

  // Rider Vehicles (availability, update, delete)
  if (url.match(/\/api\/v1\/rider\/vehicles\/[^/]+\/availability/)) {
    const id = url.split("/api/v1/rider/vehicles/")[1]?.split("/")[0];
    const found = demoVehicles.find((v) => String(v.id) === String(id));
    if (found) {
      const next = Boolean(body.is_available ?? body.is_active);
      found.is_active = next;
      found.is_available = next;
    }
    return ok(config, found ?? { id, is_active: Boolean(body.is_available ?? body.is_active) });
  }
  if (url.match(/\/api\/v1\/rider\/vehicles\/[^/]+$/)) {
    const id = url.split("/api/v1/rider/vehicles/")[1];
    const idx = demoVehicles.findIndex((v) => String(v.id) === String(id));
    if (method === "delete") {
      if (idx >= 0) demoVehicles.splice(idx, 1);
      return ok(config, { deleted: true });
    }
    if (method === "put" && idx >= 0) {
      demoVehicles[idx] = {
        ...demoVehicles[idx],
        make: String(body.make ?? body.brand ?? demoVehicles[idx].make),
        model: String(body.model ?? demoVehicles[idx].model),
        year: Number(body.year ?? demoVehicles[idx].year),
        color: String(body.color ?? demoVehicles[idx].color),
        license_plate: String(body.license_plate ?? body.registration_number ?? demoVehicles[idx].license_plate),
      };
      return ok(config, demoVehicles[idx]);
    }
  }

  // Vehicles & Categories
  if (url.includes("/api/vehicles/categories/")) return ok(config, DEMO_CATEGORIES);
  if (url.includes("/api/vehicles/")) {
    if (method === "post") {
      const v: Vehicle = {
        id: `veh-${Date.now()}`,
        make: String(body.make ?? body.brand ?? "Maruti"),
        model: String(body.model || "Dzire"),
        year: Number(body.year || 2024),
        color: String(body.color || "White"),
        license_plate: String(body.license_plate ?? body.registration_number ?? "DL 01 XX 0001"),
        verification_status: "pending",
        is_active: true,
        is_available: true,
      };
      demoVehicles.push(v);
      return ok(config, v);
    }
    if (method === "delete") return ok(config, { deleted: true });
    return ok(config, demoVehicles);
  }

  // Bookings
  if (url.includes("/api/v1/bookings/estimate/") || url.includes("/api/bookings/estimate/")) {
    return ok(config, {
      distance_km: 14.8,
      duration_minutes: 31,
      categories: DEMO_CATEGORIES,
      discount_amount: body.coupon_code ? 45 : 0,
    });
  }
  if (url.match(/\/api\/(v1\/)?bookings\/[^/]+\/track\//)) {
    const b = demoBookings[0];
    return ok(config, {
      booking: b,
      driver_latitude: 28.618 + (Math.random() - 0.5) * 0.004,
      driver_longitude: 77.205 + (Math.random() - 0.5) * 0.004,
      eta_minutes: 12,
    });
  }
  if (url.match(/\/api\/(v1\/)?bookings\/[^/]+\/(accept|reject|cancel|status)\//)) {
    const id = url.split("/")[3];
    const found = demoBookings.find((b) => b.id === id) || demoBookings[0];
    if (url.includes("/accept/")) found.status = "accepted";
    if (url.includes("/reject/") || url.includes("/cancel/")) found.status = "cancelled";
    if (url.includes("/status/") && body.status) found.status = body.status as Booking["status"];
    return ok(config, found);
  }
  if (url.match(/\/api\/(v1\/)?bookings\/[^/]+\//)) {
    const id = url.split("/")[3];
    return ok(config, demoBookings.find((b) => b.id === id) || demoBookings[0]);
  }
  if (url.includes("/api/v1/bookings/") || url.includes("/api/bookings/")) {
    if (method === "post") {
      const created: Booking = {
        id: `bk-${Date.now().toString().slice(-4)}`,
        customer_id: currentUser.id,
        customer_name: currentUser.full_name,
        pickup_address: String(body.pickup_address || "Connaught Place"),
        pickup_latitude: Number(body.pickup_latitude || 28.6315),
        pickup_longitude: Number(body.pickup_longitude || 77.2167),
        dropoff_address: String(body.dropoff_address || "IGI Airport"),
        dropoff_latitude: Number(body.dropoff_latitude || 28.5562),
        dropoff_longitude: Number(body.dropoff_longitude || 77.1),
        vehicle_category_name: "RydrGo",
        status: "searching",
        estimated_fare: 245,
        distance_km: 14.8,
        duration_minutes: 31,
        otp: "7391",
        created_at: new Date().toISOString(),
      };
      demoBookings.unshift(created);
      return ok(config, created);
    }
    return ok(config, demoBookings);
  }

  // Rider Rides (requests, active, accept, reject)
  if (url.includes("/api/v1/rider/rides/requests")) {
    return ok(
      config,
      demoBookings.filter((b) => ["pending", "searching"].includes(b.status))
    );
  }
  if (url.includes("/api/v1/rider/rides/active")) {
    const active =
      demoBookings.find((b) =>
        ["accepted", "driver_assigned", "arrived", "in_progress"].includes(b.status)
      ) ?? null;
    return ok(config, active);
  }
  if (url.match(/\/api\/v1\/rider\/rides\/[^/]+\/(accept|reject)/)) {
    const id = url.split("/api/v1/rider/rides/")[1]?.split("/")[0];
    const found = demoBookings.find((b) => String(b.id) === String(id)) || demoBookings[0];
    if (url.includes("/accept") && found) {
      found.status = "accepted";
      found.driver = found.driver ?? demoBookings.find((b) => b.driver)?.driver ?? {
        id: "demo-driver-1",
        full_name: "Vikram Singh",
        phone: "+91 98765 43210",
        rating: 4.9,
      };
    }
    if (url.includes("/reject") && found) {
      found.status = "cancelled";
    }
    return ok(config, found);
  }

  // Driver endpoints
  if (url.includes("/api/drivers/availability/")) {
    demoDriverOnline = Boolean(body.is_online);
    return ok(config, { is_online: demoDriverOnline });
  }
  if (url.includes("/api/drivers/profile/")) {
    const dp: DriverProfile = {
      id: "demo-driver-1",
      full_name: "Vikram Singh",
      email: "driver@rydr.demo",
      phone: "+91 98765 43210",
      license_number: "DL-1420190088123",
      verification_status: "approved",
      is_online: demoDriverOnline,
      rating: 4.9,
      total_rides: 342,
      documents: [
        { id: "doc-1", document_type: "driving_license", status: "approved" },
        { id: "doc-2", document_type: "vehicle_registration", status: "approved" },
      ],
    };
    return ok(config, dp);
  }
  if (url.includes("/api/drivers/earnings/")) return ok(config, demoDriverEarnings);
  if (url.includes("/api/drivers/bookings/")) return ok(config, demoBookings);
  if (url.includes("/api/admin/drivers/")) {
    return ok(config, [
      {
        id: "demo-driver-1",
        full_name: "Vikram Singh",
        email: "driver@rydr.demo",
        phone: "+91 98765 43210",
        license_number: "DL-1420190088123",
        verification_status: "approved",
        is_online: demoDriverOnline,
        rating: 4.9,
        total_rides: 342,
      },
    ]);
  }

  // Payments
  if (url.includes("/api/payments/history/")) return ok(config, demoPayments);
  if (url.includes("/api/payments/create-order/")) {
    return ok(config, { order_id: `ord-${Date.now()}`, amount: Number(body.amount || 245) });
  }
  if (url.includes("/api/payments/verify/")) {
    return ok(config, { ...demoPayments[0], status: "paid" });
  }

  // Notifications, Coupons, Reviews, Support, Admin
  if (url.includes("/api/notifications/read-all/")) {
    demoNotifications.forEach((n) => {
      n.is_read = true;
    });
    return ok(config, { updated: demoNotifications.length });
  }
  if (url.match(/\/api\/notifications\/[^/]+\/read\//)) {
    const id = url.split("/api/notifications/")[1]?.split("/")[0];
    const found = demoNotifications.find((n) => n.id === id);
    if (found) found.is_read = true;
    return ok(config, found ?? { id, is_read: true });
  }
  if (url.includes("/api/notifications/")) return ok(config, demoNotifications);
  if (url.includes("/api/coupons/")) {
    if (method === "post") {
      const c: Coupon = {
        id: `cpn-${Date.now()}`,
        code: String(body.code || "PROMO"),
        discount_type: (body.discount_type as Coupon["discount_type"]) || "percentage",
        discount_value: Number(body.discount_value || 10),
        is_active: true,
      };
      demoCoupons.push(c);
      return ok(config, c);
    }
    return ok(config, demoCoupons);
  }
  if (url.includes("/api/reviews/")) return ok(config, demoReviews);
  if (url.includes("/api/support/tickets/")) {
    if (method === "post") {
      const t: SupportTicket = {
        id: `tkt-${Date.now()}`,
        subject: String(body.subject || "Support"),
        description: String(body.description || ""),
        status: "open",
        priority: (body.priority as SupportTicket["priority"]) || "medium",
        created_at: new Date().toISOString(),
      };
      demoTickets.unshift(t);
      return ok(config, t);
    }
    return ok(config, demoTickets);
  }
  if (url.includes("/api/admin/dashboard/")) {
    const stats: AdminDashboardStats = {
      total_customers: 1284,
      total_drivers: 318,
      active_rides: 27,
      completed_rides: 9412,
      cancelled_rides: 214,
      total_revenue: 2845900,
      pending_driver_verifications: 6,
      revenue_series: [
        { label: "Mon", revenue: 34200, rides: 142 },
        { label: "Tue", revenue: 38900, rides: 168 },
        { label: "Wed", revenue: 41200, rides: 175 },
        { label: "Thu", revenue: 46500, rides: 194 },
        { label: "Fri", revenue: 58100, rides: 241 },
        { label: "Sat", revenue: 64300, rides: 268 },
        { label: "Sun", revenue: 52800, rides: 219 },
      ],
      recent_bookings: demoBookings,
    };
    return ok(config, stats);
  }
  if (url.includes("/api/admin/customers/")) {
    return ok(config, [getDemoUser("customer")]);
  }
  if (url.includes("/api/admin/bookings/")) return ok(config, demoBookings);
  if (url.includes("/api/admin/settings/")) {
    if (method === "put") {
      demoSettings = { ...demoSettings, ...(body as Partial<PlatformSettings>) };
    }
    return ok(config, demoSettings);
  }

  return ok(config, {});
}
