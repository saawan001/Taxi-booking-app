import { create } from "zustand";

export type AppLanguage = "en" | "hi" | "pa";

export const LANGUAGE_OPTIONS: Array<{ code: AppLanguage; label: string; native: string }> = [
  { code: "en", label: "English", native: "EN" },
  { code: "hi", label: "हिन्दी", native: "हिं" },
  { code: "pa", label: "ਪੰਜਾਬੀ", native: "ਪੰ" },
];

export const AUTH_COPY: Record<
  AppLanguage,
  {
    backToHome: string;
    emailTab: string;
    phoneTab: string;
    emailLabel: string;
    phoneLabel: string;
    passwordLabel: string;
    otpLabel: string;
    rememberMe: string;
    forgotPassword: string;
    continueWithGoogle: string;
    orContinueWith: string;
    terms: string;
    privacy: string;
    contactSupport: string;
  }
> = {
  en: {
    backToHome: "Back to home",
    emailTab: "Email",
    phoneTab: "Phone",
    emailLabel: "Email address",
    phoneLabel: "Phone number",
    passwordLabel: "Password",
    otpLabel: "One-Time Passcode (OTP)",
    rememberMe: "Keep me signed in",
    forgotPassword: "Forgot password?",
    continueWithGoogle: "Continue with Google",
    orContinueWith: "Or",
    terms: "Terms of Service",
    privacy: "Privacy Policy",
    contactSupport: "Contact Support",
  },
  hi: {
    backToHome: "होम पर वापस जाएं",
    emailTab: "ईमेल",
    phoneTab: "फ़ोन",
    emailLabel: "ईमेल पता",
    phoneLabel: "फ़ोन नंबर",
    passwordLabel: "पासवर्ड",
    otpLabel: "वन-टाइम पासकोड (OTP)",
    rememberMe: "मुझे साइन इन रखें",
    forgotPassword: "पासवर्ड भूल गए?",
    continueWithGoogle: "Google के साथ जारी रखें",
    orContinueWith: "या",
    terms: "सेवा की शर्तें",
    privacy: "गोपनीयता नीति",
    contactSupport: "सहायता से संपर्क करें",
  },
  pa: {
    backToHome: "ਹੋਮ 'ਤੇ ਵਾਪਸ ਜਾਓ",
    emailTab: "ਈਮੇਲ",
    phoneTab: "ਫ਼ੋਨ",
    emailLabel: "ਈਮੇਲ ਪਤਾ",
    phoneLabel: "ਫ਼ੋਨ ਨੰਬਰ",
    passwordLabel: "ਪਾਸਵਰਡ",
    otpLabel: "ਵਨ-ਟਾਈਮ ਪਾਸਕੋਡ (OTP)",
    rememberMe: "ਮੈਨੂੰ ਸਾਈਨ ਇਨ ਰੱਖੋ",
    forgotPassword: "ਪਾਸਵਰਡ ਭੁੱਲ ਗਏ?",
    continueWithGoogle: "Google ਨਾਲ ਜਾਰੀ ਰੱਖੋ",
    orContinueWith: "ਜਾਂ",
    terms: "ਸੇਵਾ ਦੀਆਂ ਸ਼ਰਤਾਂ",
    privacy: "ਗੋਪਨੀਯਤਾ ਨੀਤੀ",
    contactSupport: "ਸਹਾਇਤਾ ਨਾਲ ਸੰਪਰਕ ਕਰੋ",
  },
};

export interface WebNavTranslations {
  bookRide: string;
  dashboard: string;
  myRides: string;
  payments: string;
  alerts: string;
  support: string;
  profile: string;
  home: string;
  requests: string;
  active: string;
  earnings: string;
  rewards: string;
  history: string;
  vehicles: string;
  docs: string;
  safetySos: string;
  signOut: string;
  driverBadge: string;
}

export const WEB_NAV_COPY: Record<AppLanguage, WebNavTranslations> = {
  en: {
    bookRide: "Book Ride",
    dashboard: "Dashboard",
    myRides: "My Rides",
    payments: "Payments",
    alerts: "Alerts",
    support: "Support",
    profile: "Profile",
    home: "Home",
    requests: "Requests",
    active: "Active",
    earnings: "Earnings",
    rewards: "Rewards",
    history: "History",
    vehicles: "Vehicles",
    docs: "Docs",
    safetySos: "Safety & SOS",
    signOut: "Sign out",
    driverBadge: "Driver",
  },
  hi: {
    bookRide: "राइड बुक करें",
    dashboard: "डैशबोर्ड",
    myRides: "मेरी राइड्स",
    payments: "भुगतान",
    alerts: "अलर्ट्स",
    support: "सहायता",
    profile: "प्रोफ़ाइल",
    home: "होम",
    requests: "अनुरोध",
    active: "सक्रिय",
    earnings: "कमाई",
    rewards: "इनाम",
    history: "इतिहास",
    vehicles: "वाहन",
    docs: "दस्तावेज़",
    safetySos: "सुरक्षा और SOS",
    signOut: "साइन आउट",
    driverBadge: "ड्राइवर",
  },
  pa: {
    bookRide: "ਰਾਈਡ ਬੁੱਕ ਕਰੋ",
    dashboard: "ਡੈਸ਼ਬੋਰਡ",
    myRides: "ਮੇਰੀਆਂ ਰਾਈਡਜ਼",
    payments: "ਭੁਗਤਾਨ",
    alerts: "ਅਲਰਟ",
    support: "ਸਹਾਇਤਾ",
    profile: "ਪ੍ਰੋਫ਼ਾਈਲ",
    home: "ਹੋਮ",
    requests: "ਬੇਨਤੀਆਂ",
    active: "ਸਰਗਰਮ",
    earnings: "ਕਮਾਈ",
    rewards: "ਇਨਾਮ",
    history: "ਇਤਿਹਾਸ",
    vehicles: "ਵਾਹਨ",
    docs: "ਦਸਤਾਵੇਜ਼",
    safetySos: "ਸੁਰੱਖਿਆ ਅਤੇ SOS",
    signOut: "ਸਾਈਨ ਆਊਟ",
    driverBadge: "ਡਰਾਈਵਰ",
  },
};

const STORAGE_KEY = "rydr_language";

function readInitialLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "hi" || saved === "pa") return saved;
  } catch {
    // ignore storage errors
  }
  return "en";
}

interface LanguageState {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
}

export const useLanguageStore = create<LanguageState>((set) => ({
  language: readInitialLanguage(),
  setLanguage: (language) => {
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // ignore
    }
    set({ language });
  },
}));
