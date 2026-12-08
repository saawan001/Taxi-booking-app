import { z } from "zod";

export const profileSchema = z.object({
  full_name: z.string().min(2, "Name is required"),
  phone: z.string().min(10, "Valid phone number is required"),
  email: z.string().email("Valid email is required"),
});

export const savedAddressSchema = z.object({
  label: z.string().min(1, "Label is required (e.g. Home, Work)"),
  address: z.string().min(3, "Address is required"),
  latitude: z.number(),
  longitude: z.number(),
});

export const vehicleSchema = z.object({
  make: z.string().min(2, "Vehicle make is required"),
  model: z.string().min(1, "Vehicle model is required"),
  year: z.coerce.number().min(1995, "Enter a valid year").max(2030),
  color: z.string().min(2, "Color is required"),
  license_plate: z.string().min(4, "License plate is required"),
  category_id: z.string().optional(),
});

export const couponSchema = z.object({
  code: z.string().min(3, "Coupon code must be at least 3 characters").toUpperCase(),
  discount_type: z.enum(["percentage", "fixed"]),
  discount_value: z.coerce.number().positive("Value must be positive"),
  min_fare: z.coerce.number().nonnegative().optional(),
  max_discount: z.coerce.number().nonnegative().optional(),
  is_active: z.boolean().default(true),
});

export const supportTicketSchema = z.object({
  subject: z.string().min(4, "Subject is required"),
  description: z.string().min(10, "Please describe your issue in detail"),
  priority: z.enum(["low", "medium", "high"]),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;
export type SavedAddressFormValues = z.infer<typeof savedAddressSchema>;
export type VehicleFormValues = z.infer<typeof vehicleSchema>;
export type CouponFormValues = z.infer<typeof couponSchema>;
export type SupportTicketFormValues = z.infer<typeof supportTicketSchema>;
