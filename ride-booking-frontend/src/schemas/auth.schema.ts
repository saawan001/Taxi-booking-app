import { z } from "zod";

const NAME_REGEX = /^[A-Za-z\s'-]+$/;
const PHONE_REGEX = /^[0-9]{10}$/;
const REFERRAL_REGEX = /^[A-Za-z0-9_-]*$/;
const NO_WHITESPACE_REGEX = /^\S+$/;

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email address is required")
  .max(254, "Email address is too long")
  .email("Please enter a valid email address");

const phoneField = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s()-]/g, ""))
  .refine((val) => PHONE_REGEX.test(val), {
    message: "Phone number must be exactly 10 digits",
  });

export const loginSchema = z
  .object({
    mode: z.enum(["email", "phone"]),
    authMethod: z.enum(["password", "otp"]),
    email: z.string().trim().optional(),
    phone: z.string().trim().optional(),
    password: z.string().optional(),
    otp: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "email") {
      const result = emailField.safeParse(data.email ?? "");
      if (!result.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: result.error.issues[0]?.message || "Please enter a valid email address",
          path: ["email"],
        });
      }
    } else {
      const result = phoneField.safeParse(data.phone ?? "");
      if (!result.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: result.error.issues[0]?.message || "Please enter a valid phone number",
          path: ["phone"],
        });
      }
    }

    if (data.authMethod === "otp") {
      const otpVal = (data.otp ?? "").trim();
      if (!/^[0-9]{4,6}$/.test(otpVal)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "OTP must be 4 to 6 digits",
          path: ["otp"],
        });
      }
      return;
    }

    const pw = data.password ?? "";
    if (pw.length < 6 || pw.length > 64) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Password must be 6 to 64 characters",
        path: ["password"],
      });
    } else if (!NO_WHITESPACE_REGEX.test(pw)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Password cannot contain spaces",
        path: ["password"],
      });
    }
  });

export const registerSchema = z
  .object({
    first_name: z
      .string()
      .trim()
      .min(2, "First name must be at least 2 characters")
      .max(20, "First name must be at most 20 characters")
      .regex(NAME_REGEX, "First name can only contain letters, spaces, hyphens, or apostrophes"),
    last_name: z
      .string()
      .trim()
      .min(2, "Last name must be at least 2 characters")
      .max(20, "Last name must be at most 20 characters")
      .regex(NAME_REGEX, "Last name can only contain letters, spaces, hyphens, or apostrophes"),
    email: emailField,
    phone: phoneField,
    password: z
      .string()
      .min(6, "Password must be 6 to 64 characters")
      .max(64, "Password must be 6 to 64 characters")
      .regex(NO_WHITESPACE_REGEX, "Password cannot contain spaces")
      .regex(/[A-Z]/, "Password must include at least 1 uppercase letter")
      .regex(/[a-z]/, "Password must include at least 1 lowercase letter")
      .regex(/[0-9]/, "Password must include at least 1 number"),
    confirm_password: z
      .string()
      .min(1, "Please confirm your password")
      .max(64, "Password must be 6 to 64 characters"),
    referral_code: z
      .string()
      .trim()
      .max(20, "Referral code must be at most 20 characters")
      .regex(REFERRAL_REGEX, "Referral code can only contain letters, numbers, - or _")
      .optional()
      .or(z.literal("")),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export const riderRegisterSchema = registerSchema;

export const forgotPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(4, "Reset token is required"),
    password: z.string().min(6, "Password must be at least 6 characters").max(64, "Password must be at most 64 characters"),
    confirm_password: z.string().min(6, "Please confirm your password").max(64, "Password must be at most 64 characters"),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export const otpSchema = z.object({
  otp: z.string().min(4, "Enter the verification code").max(8),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type RiderRegisterFormValues = z.infer<typeof riderRegisterSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
export type OtpFormValues = z.infer<typeof otpSchema>;
