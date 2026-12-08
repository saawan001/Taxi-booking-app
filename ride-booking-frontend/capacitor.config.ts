import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.rydr.taxiapp",
  appName: "Rydr",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
};

export default config;
