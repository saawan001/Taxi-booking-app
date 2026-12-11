import api from "./api";
import type { Booking } from "@/types";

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
  senior_assistance_needed?:any;
  relation?:any;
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

export const familyService = {
  getMembers: () => api.get<FamilyMember[]>("/api/family/members/"),
  createMember: (payload: {
    full_name: string;
    phone: string;
    relationship_type: "parent" | "child" | "spouse" | "other";
    profile_type: "senior_citizen" | "child" | "women_safety" | "standard";
    age?: number | null;
    require_otp?: boolean;
    auto_share_trip?: boolean;
    women_driver_preferred?: boolean;
    assistance_needed?: boolean;
    senior_assistance_needed?:any;
    max_fare_limit?: number | null;
    notes?: string | null;
  }) => api.post<FamilyMember>("/api/family/members/", payload),
  deleteMember: (id: number) => api.delete(`/api/family/members/${id}/`),

  getEmergencyContacts: () => api.get<EmergencyContact[]>("/api/family/emergency-contacts/"),
  createEmergencyContact: (payload: {
    name: string;
    phone: string;
    relationship: string;
    is_primary: boolean;
  }) => api.post<EmergencyContact>("/api/family/emergency-contacts/", payload),
  deleteEmergencyContact: (id: number) => api.delete(`/api/family/emergency-contacts/${id}/`),

  getFamilyRides: () => api.get<{ results: Booking[] }>("/api/family/rides/"),
  triggerSos: (payload: {
    booking_id?: number;
    latitude?: number;
    longitude?: number;
    message?: string;
  }) =>
    api.post<{
      alert_id: number;
      status: string;
      contacts_notified: number;
      emergency_contacts: Array<{ id: number; name: string; phone: string; relationship: string }>;
    }>("/api/family/sos/", payload),
};
