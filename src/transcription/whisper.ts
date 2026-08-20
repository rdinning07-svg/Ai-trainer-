import { config } from "../config.js";
import type { Transcriber } from "./types.js";

/**
 * OpenAI Whisper transcriber. Uses the hosted `/audio/transcriptions` endpoint.
 * Dependency-free: builds a multipart form with the global FormData/Blob.
 */
export class WhisperTranscriber implements Transcriber {
  readonly name = "openai-whisper";
  private apiKey: string;
  private model: string;

  constructor() {
    if (!config.transcription.openaiApiKey) {
      throw new Error("OPENAI_API_KEY is required for the Whisper transcriber.");
    }
    this.apiKey = config.transcription.openaiApiKey;
    this.model = config.transcription.whisperModel;
  }

  async transcribe(audio: Buffer, filename: string): Promise<string> {
    const form = new FormData();
    // Telegram voice notes are OGG/Opus; Whisper accepts ogg directly.
    const blob = new Blob([new Uint8Array(audio)], { type: "audio/ogg" });
    form.append("file", blob, filename);
    form.append("model", this.model);
    // Slightly steer the model toward fitness/food vocabulary.
    form.append(
      "prompt",
      "Fitness and nutrition context: exercises, sets, reps, kilograms, calories, protein, mood.",
    );

    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}` },
      body: form,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => res.statusText);
      throw new Error(`Whisper transcription failed (${res.status}): ${detail}`);
    }

    const data = (await res.json()) as { text?: string };
    return (data.text ?? "").trim();
  }
}
