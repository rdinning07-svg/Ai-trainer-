/**
 * A speech-to-text provider. Anthropic models can't transcribe audio, so voice
 * notes are routed through one of these. Implement this interface to add a new
 * provider (Deepgram, self-hosted whisper.cpp, etc.) and wire it up in
 * `./index.ts`.
 */
export interface Transcriber {
  readonly name: string;
  /**
   * Transcribe an audio buffer to text.
   * @param audio    Raw audio bytes (Telegram voice notes are OGG/Opus).
   * @param filename A filename hint including extension, e.g. "voice.ogg".
   */
  transcribe(audio: Buffer, filename: string): Promise<string>;
}
