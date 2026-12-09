import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";

export type NotificationTone = "new_ride_request" | "booking_confirmed" | "status_update";

const SOUND_ASSETS: Record<NotificationTone, number> = {
  new_ride_request: require("../../assets/sounds/new_ride_request.wav"),
  booking_confirmed: require("../../assets/sounds/booking_confirmed.wav"),
  status_update: require("../../assets/sounds/status_update.wav"),
};

const COOLDOWN_MS = 1200;
const lastPlayedAt: Partial<Record<NotificationTone, number>> = {};
const cachedPlayers: Partial<Record<NotificationTone, AudioPlayer>> = {};
let audioConfigured = false;

async function ensureAudioMode(): Promise<void> {
  if (audioConfigured) return;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "mixWithOthers",
    });
    audioConfigured = true;
  } catch {
    // Ignore audio session configuration errors on unsupported simulators
  }
}

export async function playNotificationTone(tone: NotificationTone): Promise<void> {
  const now = Date.now();
  if (lastPlayedAt[tone] && now - (lastPlayedAt[tone] ?? 0) < COOLDOWN_MS) {
    return;
  }
  lastPlayedAt[tone] = now;

  try {
    if (tone === "new_ride_request") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else if (tone === "booking_confirmed") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  } catch {
    // Ignore haptic errors on devices without vibrator
  }

  try {
    await ensureAudioMode();
    let player = cachedPlayers[tone];
    if (!player) {
      player = createAudioPlayer(SOUND_ASSETS[tone]);
      cachedPlayers[tone] = player;
    }
    await player.seekTo(0);
    player.play();
  } catch {
    // Ignore playback errors so UI flow is never disrupted
  }
}

export function playToneForBookingStatus(status?: string | null): void {
  const normalized = (status ?? "").toLowerCase();
  if (normalized === "accepted" || normalized === "driver_assigned" || normalized === "completed") {
    void playNotificationTone("booking_confirmed");
  } else if (normalized) {
    void playNotificationTone("status_update");
  }
}
