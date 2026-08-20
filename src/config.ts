import "dotenv/config";

/**
 * Central, validated configuration. Reading env vars through this module means
 * a missing/typo'd variable fails loudly at startup instead of deep inside a
 * request handler.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string, fallback = ""): string {
  return process.env[name] ?? fallback;
}

export const config = {
  telegram: {
    botToken: required("TELEGRAM_BOT_TOKEN"),
    webhookSecret: optional("TELEGRAM_WEBHOOK_SECRET", "change-me"),
  },
  anthropic: {
    apiKey: required("ANTHROPIC_API_KEY"),
    model: optional("AGENT_MODEL", "claude-sonnet-5"),
  },
  transcription: {
    provider: optional("TRANSCRIPTION_PROVIDER", "whisper"),
    openaiApiKey: optional("OPENAI_API_KEY"),
    whisperModel: optional("WHISPER_MODEL", "whisper-1"),
  },
  server: {
    port: parseInt(optional("PORT", "3000"), 10),
    publicUrl: optional("PUBLIC_URL"),
  },
  cronSecret: optional("CRON_SECRET", "change-me"),
} as const;

export type Config = typeof config;
