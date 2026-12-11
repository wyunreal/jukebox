import type { PotMessage, PotToastContent } from "./types";

export function formatTime(seconds: number | string | null | undefined): string {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) return "0:00";
  const total = Math.floor(value);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

export function potToastText(
  message: PotMessage | null | undefined,
): PotToastContent | null {
  if (!message || !message.type) return null;
  if (message.type === "balance") {
    const pan = Math.max(-1, Math.min(1, Number(message.pan) || 0));
    const amount = Math.round(Math.abs(pan) * 100);
    const value = amount < 2 ? "C" : `${pan < 0 ? "L" : "R"} ${amount}`;
    return { label: "Balance", value, unit: "" };
  }
  if (message.type === "bass" || message.type === "treble") {
    const max = Math.abs(Number(message.max)) || 8;
    const db = Math.max(-max, Math.min(max, Number(message.db) || 0));
    return {
      label: message.type === "bass" ? "Graves" : "Agudos",
      value: `${db > 0 ? "+" : ""}${db.toFixed(1)}`,
      unit: "dB",
    };
  }
  return null;
}
