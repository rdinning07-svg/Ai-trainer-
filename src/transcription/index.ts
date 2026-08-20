import { config } from "../config.js";
import type { Transcriber } from "./types.js";
import { WhisperTranscriber } from "./whisper.js";

let cached: Transcriber | null = null;

/**
 * Returns the configured transcriber, or null if voice transcription isn't
 * set up (so the bot can gracefully ask the user to type instead of crashing).
 */
export function getTranscriber(): Transcriber | null {
  if (cached) return cached;
  try {
    switch (config.transcription.provider) {
      case "whisper":
        cached = new WhisperTranscriber();
        break;
      // Add more providers here (e.g. "deepgram") behind the Transcriber interface.
      default:
        console.warn(
          `[transcription] Unknown provider "${config.transcription.provider}"; voice notes disabled.`,
        );
        return null;
    }
  } catch (err) {
    console.warn(`[transcription] Not configured: ${(err as Error).message}`);
    return null;
  }
  return cached;
}

export type { Transcriber };
