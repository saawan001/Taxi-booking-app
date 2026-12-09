export type AppLanguage = "en" | "hi" | "pa";

export const LANGUAGE_OPTIONS: Array<{ code: AppLanguage; label: string; short: string }> = [
  { code: "en", label: "English", short: "EN" },
  { code: "hi", label: "हिन्दी", short: "हिं" },
  { code: "pa", label: "ਪੰਜਾਬੀ", short: "ਪੰ" },
];

export interface MobileTranslations {
  // Welcome / RoleSelect
  tagline: string;
  heroTitle: string;
  heroSub: string;
  passengerBtn: string;
  passengerSub: string;
  guestBtn: string;
  driverBtn: string;
  driverSub: string;
  // Auth
  backToHome: string;
  driverPartner: string;
  passengerBadge: string;
  driverSignIn: string;
  welcomeBack: string;
  becomeDriver: string;
  createAccount: string;
  signIn: string;
  signUp: string;
  firstName: string;
  lastName: string;
  emailPlaceholder: string;
  phoneOptional: string;
  phonePlaceholder: string;
  passwordPlaceholder: string;
  otpPlaceholder: string;
  passwordMode: string;
  otpMode: string;
  sendOtp: string;
  keepSignedIn: string;
  continueWithGoogle: string;
  terms: string;
  privacy: string;
  support: string;
  selectCountryCode: string;
  // Validation & Auth Alerts
  errFirstName: string;
  errLastName: string;
  errEmail: string;
  errPhone: string;
  errPassword: string;
  errOtp: string;
  errMissingContact: string;
  otpSentTitle: string;
  otpSentBody: string;
  authFailed: string;
  googleNotConfiguredTitle: string;
  googleNotConfiguredBody: string;
  // Tabs
  tabBook: string;
  tabRides: string;
  tabWallet: string;
  tabAccount: string;
  tabCockpit: string;
  tabRequests: string;
  tabActive: string;
  tabEarnings: string;
  // Passenger Book
  guestSignInPill: string;
  aiPlaceholder: string;
  pickupPlaceholder: string;
  dropoffPlaceholder: string;
  calculatingRoute: string;
  rideModeTitle: string;
  soloMode: string;
  shareMode: string;
  splitLabel: string;
  equalSplit: string;
  byDistanceSplit: string;
  seatsLabel: string;
  seatOne: string;
  seatTwo: string;
  confirmRide: string;
  signInToBook: string;
  incompleteRideTitle: string;
  incompleteRideBody: string;
  // Tracking
  cancelRide: string;
  cancelConfirmTitle: string;
  cancelConfirmBody: string;
  keepRide: string;
  payWallet: string;
  processing: string;
  rateTrip: string;
  feedbackPlaceholder: string;
  submitRating: string;
  shareOtpLabel: string;
  // Profile & Language
  languageTitle: string;
  languageSub: string;
  signOut: string;
  switchToDriver: string;
  // Driver
  driverCockpit: string;
  onlineReady: string;
  offline: string;
  viewRequests: string;
  rideRequests: string;
  noRequests: string;
  decline: string;
  acceptRide: string;
  rideAcceptedTitle: string;
  rideAcceptedBody: string;
  noActiveRide: string;
  noActiveRideSub: string;
  refresh: string;
  navigate: string;
  markArrived: string;
  startRide: string;
  completeTrip: string;
  otpRequiredTitle: string;
  otpRequiredBody: string;
}

export const TRANSLATIONS: Record<AppLanguage, MobileTranslations> = {
  en: {
    tagline: "CITY RIDES · LIVE TRACKING",
    heroTitle: "Move seamlessly across your city.",
    heroSub: "Book solo or shared rides with transparent fares, live GPS tracking, and verified drivers.",
    passengerBtn: "Ride as Passenger",
    passengerSub: "Sign in or create an account",
    guestBtn: "Explore Fares as Guest",
    driverBtn: "Drive & Earn with Rydr",
    driverSub: "Driver partner login & onboarding",
    backToHome: "Back to Home",
    driverPartner: "DRIVER PARTNER",
    passengerBadge: "PASSENGER",
    driverSignIn: "Driver Sign In",
    welcomeBack: "Welcome back",
    becomeDriver: "Become a Rydr Driver",
    createAccount: "Create account",
    signIn: "Sign In",
    signUp: "Sign Up",
    firstName: "First name",
    lastName: "Last name",
    emailPlaceholder: "Email address",
    phoneOptional: "Phone (optional)",
    phonePlaceholder: "Phone number",
    passwordPlaceholder: "Password (6+ chars)",
    otpPlaceholder: "Enter OTP",
    passwordMode: "Password",
    otpMode: "OTP Login",
    sendOtp: "Send OTP",
    keepSignedIn: "Keep me signed in",
    continueWithGoogle: "Continue with Google",
    terms: "Terms",
    privacy: "Privacy Policy",
    support: "Contact Support",
    selectCountryCode: "Select Country Code",
    errFirstName: "First name is required",
    errLastName: "Last name is required",
    errEmail: "Enter a valid email address",
    errPhone: "Enter a valid phone number",
    errPassword: "Password must be at least 6 characters",
    errOtp: "Enter your 4–6 digit OTP",
    errMissingContact: "Enter your phone number or email first.",
    otpSentTitle: "OTP Sent",
    otpSentBody: "Check your phone or email for the verification code.",
    authFailed: "Authentication failed",
    googleNotConfiguredTitle: "Google Sign-In Setup",
    googleNotConfiguredBody:
      "Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (and Android/iOS Client IDs) to enable Google OAuth.",
    tabBook: "Book",
    tabRides: "Rides",
    tabWallet: "Wallet",
    tabAccount: "Account",
    tabCockpit: "Cockpit",
    tabRequests: "Requests",
    tabActive: "Active",
    tabEarnings: "Earnings",
    guestSignInPill: "Guest Mode · Sign In",
    aiPlaceholder: "Ask AI: From Railway Station to Model Town under ₹150",
    pickupPlaceholder: "Pickup location",
    dropoffPlaceholder: "Where to?",
    calculatingRoute: "Calculating route & fares...",
    rideModeTitle: "Ride Mode & Fare Split",
    soloMode: "Solo",
    shareMode: "Share & Split",
    splitLabel: "Split",
    equalSplit: "Equal",
    byDistanceSplit: "By Distance",
    seatsLabel: "Seats",
    seatOne: "1 Seat",
    seatTwo: "2 Seats",
    confirmRide: "Confirm",
    signInToBook: "Sign In to Book",
    incompleteRideTitle: "Incomplete ride",
    incompleteRideBody: "Select pickup, destination, and a vehicle.",
    cancelRide: "Cancel Ride",
    cancelConfirmTitle: "Cancel Ride?",
    cancelConfirmBody: "Are you sure you want to cancel this ride?",
    keepRide: "Keep Ride",
    payWallet: "Pay with Rydr Wallet",
    processing: "Processing...",
    rateTrip: "Rate your trip",
    feedbackPlaceholder: "Optional feedback...",
    submitRating: "Submit Rating",
    shareOtpLabel: "Share Ride OTP with Driver",
    languageTitle: "App Language",
    languageSub: "Switch instantly between English, हिन्दी, and ਪੰਜਾਬੀ",
    signOut: "Sign Out",
    switchToDriver: "Switch to Driver Portal",
    driverCockpit: "DRIVER COCKPIT",
    onlineReady: "Online · Ready for Rides",
    offline: "Offline",
    viewRequests: "View Incoming Ride Requests",
    rideRequests: "Ride Requests",
    noRequests: "No open ride requests right now. Pull to refresh.",
    decline: "Decline",
    acceptRide: "Accept Ride",
    rideAcceptedTitle: "Ride Accepted",
    rideAcceptedBody: "Navigate to pickup location.",
    noActiveRide: "No Active Ride",
    noActiveRideSub: "Accept a ride from the Requests tab to start driving.",
    refresh: "Refresh",
    navigate: "Navigate",
    markArrived: "Mark Arrived at Pickup",
    startRide: "Start Ride",
    completeTrip: "Complete Trip",
    otpRequiredTitle: "OTP Required",
    otpRequiredBody: "Enter the passenger's 4-digit ride OTP to start.",
  },
  hi: {
    tagline: "शहरी राइड्स · लाइव ट्रैकिंग",
    heroTitle: "अपने शहर में आसानी से सफ़र करें।",
    heroSub: "पारदर्शी किराए, लाइव GPS ट्रैकिंग और सत्यापित ड्राइवरों के साथ सोलो या शेयर्ड राइड बुक करें।",
    passengerBtn: "यात्री के रूप में राइड लें",
    passengerSub: "साइन इन करें या नया खाता बनाएं",
    guestBtn: "गेस्ट के रूप में किराया देखें",
    driverBtn: "Rydr के साथ ड्राइव करें और कमाएं",
    driverSub: "ड्राइवर पार्टनर लॉगिन और पंजीकरण",
    backToHome: "होम पर वापस",
    driverPartner: "ड्राइवर पार्टनर",
    passengerBadge: "यात्री",
    driverSignIn: "ड्राइवर साइन इन",
    welcomeBack: "वापसी पर स्वागत है",
    becomeDriver: "Rydr ड्राइवर बनें",
    createAccount: "नया खाता बनाएं",
    signIn: "साइन इन",
    signUp: "साइन अप",
    firstName: "पहला नाम",
    lastName: "अंतिम नाम",
    emailPlaceholder: "ईमेल पता",
    phoneOptional: "फ़ोन (वैकल्पिक)",
    phonePlaceholder: "फ़ोन नंबर",
    passwordPlaceholder: "पासवर्ड (कम से कम 6 अक्षर)",
    otpPlaceholder: "OTP दर्ज करें",
    passwordMode: "पासवर्ड",
    otpMode: "OTP लॉगिन",
    sendOtp: "OTP भेजें",
    keepSignedIn: "मुझे साइन इन रखें",
    continueWithGoogle: "Google के साथ जारी रखें",
    terms: "सेवा की शर्तें",
    privacy: "गोपनीयता नीति",
    support: "सहायता",
    selectCountryCode: "देश का कोड चुनें",
    errFirstName: "पहला नाम आवश्यक है",
    errLastName: "अंतिम नाम आवश्यक है",
    errEmail: "कृपया सही ईमेल पता दर्ज करें",
    errPhone: "कृपया सही फ़ोन नंबर दर्ज करें",
    errPassword: "पासवर्ड कम से कम 6 अक्षरों का होना चाहिए",
    errOtp: "4–6 अंकों का OTP दर्ज करें",
    errMissingContact: "पहले अपना फ़ोन नंबर या ईमेल दर्ज करें।",
    otpSentTitle: "OTP भेजा गया",
    otpSentBody: "सत्यापन कोड के लिए अपना फ़ोन या ईमेल देखें।",
    authFailed: "लॉगिन विफल",
    googleNotConfiguredTitle: "Google साइन-इन सेटअप",
    googleNotConfiguredBody:
      "Google OAuth चालू करने के लिए EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (और Android/iOS Client IDs) जोड़ें।",
    tabBook: "बुक करें",
    tabRides: "राइड्स",
    tabWallet: "वॉलेट",
    tabAccount: "खाता",
    tabCockpit: "कॉकपिट",
    tabRequests: "अनुरोध",
    tabActive: "सक्रिय",
    tabEarnings: "कमाई",
    guestSignInPill: "गेस्ट मोड · साइन इन",
    aiPlaceholder: "AI से पूछें: रेलवे स्टेशन से मॉडल टाउन ₹150 के अंदर",
    pickupPlaceholder: "पिकअप स्थान",
    dropoffPlaceholder: "कहाँ जाना है?",
    calculatingRoute: "रूट और किराया निकाला जा रहा है...",
    rideModeTitle: "राइड मोड और किराया विभाजन",
    soloMode: "सोलो",
    shareMode: "शेयर और स्प्लिट",
    splitLabel: "विभाजन",
    equalSplit: "बराबर",
    byDistanceSplit: "दूरी के अनुसार",
    seatsLabel: "सीटें",
    seatOne: "1 सीट",
    seatTwo: "2 सीटें",
    confirmRide: "बुक करें",
    signInToBook: "बुक करने के लिए साइन इन करें",
    incompleteRideTitle: "अधूरी जानकारी",
    incompleteRideBody: "कृपया पिकअप, गंतव्य और वाहन चुनें।",
    cancelRide: "राइड रद्द करें",
    cancelConfirmTitle: "राइड रद्द करें?",
    cancelConfirmBody: "क्या आप वाकई यह राइड रद्द करना चाहते हैं?",
    keepRide: "राइड जारी रखें",
    payWallet: "Rydr वॉलेट से भुगतान करें",
    processing: "प्रक्रिया जारी है...",
    rateTrip: "अपनी यात्रा को रेट करें",
    feedbackPlaceholder: "वैकल्पिक सुझाव...",
    submitRating: "रेटिंग सबमिट करें",
    shareOtpLabel: "ड्राइवर को राइड OTP बताएं",
    languageTitle: "ऐप की भाषा",
    languageSub: "English, हिन्दी और ਪੰਜਾਬੀ के बीच तुरंत बदलें",
    signOut: "साइन आउट",
    switchToDriver: "ड्राइवर पोर्टल पर जाएं",
    driverCockpit: "ड्राइवर कॉकपिट",
    onlineReady: "ऑनलाइन · राइड के लिए तैयार",
    offline: "ऑफ़लाइन",
    viewRequests: "नई राइड अनुरोध देखें",
    rideRequests: "राइड अनुरोध",
    noRequests: "अभी कोई खुला राइड अनुरोध नहीं है। रिफ्रेश करने के लिए नीचे खींचें।",
    decline: "अस्वीकार करें",
    acceptRide: "राइड स्वीकार करें",
    rideAcceptedTitle: "राइड स्वीकार की गई",
    rideAcceptedBody: "पिकअप स्थान की ओर जाएं।",
    noActiveRide: "कोई सक्रिय राइड नहीं",
    noActiveRideSub: "ड्राइविंग शुरू करने के लिए अनुरोध टैब से राइड स्वीकार करें।",
    refresh: "रिफ्रेश",
    navigate: "नेविगेट करें",
    markArrived: "पिकअप पर पहुँच गए",
    startRide: "राइड शुरू करें",
    completeTrip: "यात्रा पूरी करें",
    otpRequiredTitle: "OTP आवश्यक है",
    otpRequiredBody: "यात्रा शुरू करने के लिए यात्री का 4-अंकों का OTP दर्ज करें।",
  },
  pa: {
    tagline: "ਸ਼ਹਿਰੀ ਰਾਈਡਜ਼ · ਲਾਈਵ ਟਰੈਕਿੰਗ",
    heroTitle: "ਆਪਣੇ ਸ਼ਹਿਰ ਵਿੱਚ ਬੇਫ਼ਿਕਰ ਸਫ਼ਰ ਕਰੋ।",
    heroSub: "ਸਾਫ਼ ਕਿਰਾਏ, ਲਾਈਵ GPS ਟਰੈਕਿੰਗ ਅਤੇ ਤਸਦੀਕਸ਼ੁਦਾ ਡਰਾਈਵਰਾਂ ਨਾਲ ਸੋਲੋ ਜਾਂ ਸ਼ੇਅਰਡ ਰਾਈਡ ਬੁੱਕ ਕਰੋ।",
    passengerBtn: "ਯਾਤਰੀ ਵਜੋਂ ਸਫ਼ਰ ਕਰੋ",
    passengerSub: "ਸਾਈਨ ਇਨ ਕਰੋ ਜਾਂ ਨਵਾਂ ਖਾਤਾ ਬਣਾਓ",
    guestBtn: "ਮਹਿਮਾਨ ਵਜੋਂ ਕਿਰਾਇਆ ਦੇਖੋ",
    driverBtn: "Rydr ਨਾਲ ਡਰਾਈਵ ਕਰੋ ਅਤੇ ਕਮਾਓ",
    driverSub: "ਡਰਾਈਵਰ ਪਾਰਟਨਰ ਲੌਗਇਨ ਅਤੇ ਰਜਿਸਟ੍ਰੇਸ਼ਨ",
    backToHome: "ਹੋਮ 'ਤੇ ਵਾਪਸ",
    driverPartner: "ਡਰਾਈਵਰ ਪਾਰਟਨਰ",
    passengerBadge: "ਯਾਤਰੀ",
    driverSignIn: "ਡਰਾਈਵਰ ਸਾਈਨ ਇਨ",
    welcomeBack: "ਜੀ ਆਇਆਂ ਨੂੰ",
    becomeDriver: "Rydr ਡਰਾਈਵਰ ਬਣੋ",
    createAccount: "ਨਵਾਂ ਖਾਤਾ ਬਣਾਓ",
    signIn: "ਸਾਈਨ ਇਨ",
    signUp: "ਸਾਈਨ ਅੱਪ",
    firstName: "ਪਹਿਲਾ ਨਾਮ",
    lastName: "ਆਖਰੀ ਨਾਮ",
    emailPlaceholder: "ਈਮੇਲ ਪਤਾ",
    phoneOptional: "ਫ਼ੋਨ (ਵਿਕਲਪਿਕ)",
    phonePlaceholder: "ਫ਼ੋਨ ਨੰਬਰ",
    passwordPlaceholder: "ਪਾਸਵਰਡ (ਘੱਟੋ-ਘੱਟ 6 ਅੱਖਰ)",
    otpPlaceholder: "OTP ਦਰਜ ਕਰੋ",
    passwordMode: "ਪਾਸਵਰਡ",
    otpMode: "OTP ਲੌਗਇਨ",
    sendOtp: "OTP ਭੇਜੋ",
    keepSignedIn: "ਮੈਨੂੰ ਸਾਈਨ ਇਨ ਰੱਖੋ",
    continueWithGoogle: "Google ਨਾਲ ਜਾਰੀ ਰੱਖੋ",
    terms: "ਸ਼ਰਤਾਂ",
    privacy: "ਗੋਪਨੀਯਤਾ ਨੀਤੀ",
    support: "ਸਹਾਇਤਾ",
    selectCountryCode: "ਦੇਸ਼ ਦਾ ਕੋਡ ਚੁਣੋ",
    errFirstName: "ਪਹਿਲਾ ਨਾਮ ਜ਼ਰੂਰੀ ਹੈ",
    errLastName: "ਆਖਰੀ ਨਾਮ ਜ਼ਰੂਰੀ ਹੈ",
    errEmail: "ਕਿਰਪਾ ਕਰਕੇ ਸਹੀ ਈਮੇਲ ਪਤਾ ਦਰਜ ਕਰੋ",
    errPhone: "ਕਿਰਪਾ ਕਰਕੇ ਸਹੀ ਫ਼ੋਨ ਨੰਬਰ ਦਰਜ ਕਰੋ",
    errPassword: "ਪਾਸਵਰਡ ਘੱਟੋ-ਘੱਟ 6 ਅੱਖਰਾਂ ਦਾ ਹੋਣਾ ਚਾਹੀਦਾ ਹੈ",
    errOtp: "4–6 ਅੰਕਾਂ ਦਾ OTP ਦਰਜ ਕਰੋ",
    errMissingContact: "ਪਹਿਲਾਂ ਆਪਣਾ ਫ਼ੋਨ ਨੰਬਰ ਜਾਂ ਈਮੇਲ ਦਰਜ ਕਰੋ।",
    otpSentTitle: "OTP ਭੇਜਿਆ ਗਿਆ",
    otpSentBody: "ਪੁਸ਼ਟੀਕਰਨ ਕੋਡ ਲਈ ਆਪਣਾ ਫ਼ੋਨ ਜਾਂ ਈਮੇਲ ਦੇਖੋ।",
    authFailed: "ਲੌਗਇਨ ਅਸਫਲ",
    googleNotConfiguredTitle: "Google ਸਾਈਨ-ਇਨ ਸੈੱਟਅੱਪ",
    googleNotConfiguredBody:
      "Google OAuth ਚਾਲੂ ਕਰਨ ਲਈ EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (ਅਤੇ Android/iOS Client IDs) ਸ਼ਾਮਲ ਕਰੋ।",
    tabBook: "ਬੁੱਕ ਕਰੋ",
    tabRides: "ਰਾਈਡਜ਼",
    tabWallet: "ਵਾਲਿਟ",
    tabAccount: "ਖਾਤਾ",
    tabCockpit: "ਕਾਕਪਿਟ",
    tabRequests: "ਬੇਨਤੀਆਂ",
    tabActive: "ਸਰਗਰਮ",
    tabEarnings: "ਕਮਾਈ",
    guestSignInPill: "ਗੈਸਟ ਮੋਡ · ਸਾਈਨ ਇਨ",
    aiPlaceholder: "AI ਨੂੰ ਪੁੱਛੋ: ਰੇਲਵੇ ਸਟੇਸ਼ਨ ਤੋਂ ਮਾਡਲ ਟਾਊਨ ₹150 ਦੇ ਅੰਦਰ",
    pickupPlaceholder: "ਪਿਕਅੱਪ ਟਿਕਾਣਾ",
    dropoffPlaceholder: "ਕਿੱਥੇ ਜਾਣਾ ਹੈ?",
    calculatingRoute: "ਰਸਤਾ ਅਤੇ ਕਿਰਾਇਆ ਗਿਣਿਆ ਜਾ ਰਿਹਾ ਹੈ...",
    rideModeTitle: "ਰਾਈਡ ਮੋਡ ਅਤੇ ਕਿਰਾਇਆ ਵੰਡ",
    soloMode: "ਸੋਲੋ",
    shareMode: "ਸ਼ੇਅਰ ਅਤੇ ਸਪਲਿਟ",
    splitLabel: "ਵੰਡ",
    equalSplit: "ਬਰਾਬਰ",
    byDistanceSplit: "ਦੂਰੀ ਅਨੁਸਾਰ",
    seatsLabel: "ਸੀਟਾਂ",
    seatOne: "1 ਸੀਟ",
    seatTwo: "2 ਸੀਟਾਂ",
    confirmRide: "ਪੁਸ਼ਟੀ ਕਰੋ",
    signInToBook: "ਬੁੱਕ ਕਰਨ ਲਈ ਸਾਈਨ ਇਨ ਕਰੋ",
    incompleteRideTitle: "ਅਧੂਰੀ ਜਾਣਕਾਰੀ",
    incompleteRideBody: "ਕਿਰਪਾ ਕਰਕੇ ਪਿਕਅੱਪ, ਮੰਜ਼ਿਲ ਅਤੇ ਵਾਹਨ ਚੁਣੋ।",
    cancelRide: "ਰਾਈਡ ਰੱਦ ਕਰੋ",
    cancelConfirmTitle: "ਰਾਈਡ ਰੱਦ ਕਰੀਏ?",
    cancelConfirmBody: "ਕੀ ਤੁਸੀਂ ਵਾਕਈ ਇਹ ਰਾਈਡ ਰੱਦ ਕਰਨਾ ਚਾਹੁੰਦੇ ਹੋ?",
    keepRide: "ਰਾਈਡ ਜਾਰੀ ਰੱਖੋ",
    payWallet: "Rydr ਵਾਲਿਟ ਨਾਲ ਭੁਗਤਾਨ ਕਰੋ",
    processing: "ਪ੍ਰਕਿਰਿਆ ਜਾਰੀ ਹੈ...",
    rateTrip: "ਆਪਣੇ ਸਫ਼ਰ ਨੂੰ ਰੇਟ ਕਰੋ",
    feedbackPlaceholder: "ਵਿਕਲਪਿਕ ਸੁਝਾਅ...",
    submitRating: "ਰੇਟਿੰਗ ਭੇਜੋ",
    shareOtpLabel: "ਡਰਾਈਵਰ ਨਾਲ ਰਾਈਡ OTP ਸਾਂਝਾ ਕਰੋ",
    languageTitle: "ਐਪ ਦੀ ਭਾਸ਼ਾ",
    languageSub: "English, हिन्दी ਅਤੇ ਪੰਜਾਬੀ ਵਿੱਚ ਤੁਰੰਤ ਬਦਲੋ",
    signOut: "ਸਾਈਨ ਆਊਟ",
    switchToDriver: "ਡਰਾਈਵਰ ਪੋਰਟਲ 'ਤੇ ਜਾਓ",
    driverCockpit: "ਡਰਾਈਵਰ ਕਾਕਪਿਟ",
    onlineReady: "ਆਨਲਾਈਨ · ਰਾਈਡ ਲਈ ਤਿਆਰ",
    offline: "ਆਫ਼ਲਾਈਨ",
    viewRequests: "ਆਉਣ ਵਾਲੀਆਂ ਰਾਈਡ ਬੇਨਤੀਆਂ ਦੇਖੋ",
    rideRequests: "ਰਾਈਡ ਬੇਨਤੀਆਂ",
    noRequests: "ਇਸ ਸਮੇਂ ਕੋਈ ਖੁੱਲ੍ਹੀ ਰਾਈਡ ਬੇਨਤੀ ਨਹੀਂ ਹੈ। ਰਿਫ੍ਰੈਸ਼ ਕਰਨ ਲਈ ਹੇਠਾਂ ਖਿੱਚੋ।",
    decline: "ਨਾਂਹ ਕਰੋ",
    acceptRide: "ਸਵੀਕਾਰ ਕਰੋ",
    rideAcceptedTitle: "ਰਾਈਡ ਸਵੀਕਾਰ ਕੀਤੀ ਗਈ",
    rideAcceptedBody: "ਪਿਕਅੱਪ ਟਿਕਾਣੇ ਵੱਲ ਜਾਓ।",
    noActiveRide: "ਕੋਈ ਸਰਗਰਮ ਰਾਈਡ ਨਹੀਂ",
    noActiveRideSub: "ਡਰਾਈਵਿੰਗ ਸ਼ੁਰੂ ਕਰਨ ਲਈ ਬੇਨਤੀਆਂ ਟੈਬ ਤੋਂ ਰਾਈਡ ਸਵੀਕਾਰ ਕਰੋ।",
    refresh: "ਰਿਫ੍ਰੈਸ਼",
    navigate: "ਨੈਵੀਗੇਟ ਕਰੋ",
    markArrived: "ਪਿਕਅੱਪ 'ਤੇ ਪਹੁੰਚ ਗਏ",
    startRide: "ਰਾਈਡ ਸ਼ੁਰੂ ਕਰੋ",
    completeTrip: "ਸਫ਼ਰ ਪੂਰਾ ਕਰੋ",
    otpRequiredTitle: "OTP ਜ਼ਰੂਰੀ ਹੈ",
    otpRequiredBody: "ਸਫ਼ਰ ਸ਼ੁਰੂ ਕਰਨ ਲਈ ਯਾਤਰੀ ਦਾ 4-ਅੰਕਾਂ ਵਾਲਾ OTP ਦਰਜ ਕਰੋ।",
  },
};
