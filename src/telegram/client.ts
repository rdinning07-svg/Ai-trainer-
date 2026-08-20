import { config } from "../config.js";

const API_BASE = `https://api.telegram.org/bot${config.telegram.botToken}`;
const FILE_BASE = `https://api.telegram.org/file/bot${config.telegram.botToken}`;

/**
 * Minimal Telegram Bot API client — just the handful of methods this agent
 * needs. Kept dependency-free (uses global fetch) so it's easy to read and to
 * swap for a fuller library later if you want.
 */

type TelegramResponse<T> = {
  ok: boolean;
  result?: T;
  description?: string;
};

async function call<T>(method: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${API_BASE}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as TelegramResponse<T>;
  if (!data.ok) {
    throw new Error(`Telegram ${method} failed: ${data.description ?? res.statusText}`);
  }
  return data.result as T;
}

/** Send a plain text (Markdown) message to a chat. */
export async function sendMessage(chatId: number | string, text: string): Promise<void> {
  // Telegram caps messages at 4096 chars; chunk anything longer.
  const chunks = splitForTelegram(text);
  for (const chunk of chunks) {
    await call("sendMessage", {
      chat_id: chatId,
      text: chunk,
      parse_mode: "Markdown",
      disable_web_page_preview: true,
    });
  }
}

/** Show the "typing…" indicator so the user knows the agent is working. */
export async function sendTyping(chatId: number | string): Promise<void> {
  try {
    await call("sendChatAction", { chat_id: chatId, action: "typing" });
  } catch {
    // Non-critical; ignore failures.
  }
}

/** Resolve a Telegram file_id to a temporary download URL. */
export async function getFileUrl(fileId: string): Promise<string> {
  const file = await call<{ file_path: string }>("getFile", { file_id: fileId });
  return `${FILE_BASE}/${file.file_path}`;
}

/** Download a Telegram file's bytes (e.g. a voice note). */
export async function downloadFile(fileId: string): Promise<Buffer> {
  const url = await getFileUrl(fileId);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to download Telegram file: ${res.statusText}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

/** Register this server's webhook URL with Telegram. */
export async function setWebhook(url: string, secretToken: string): Promise<void> {
  await call("setWebhook", {
    url,
    secret_token: secretToken,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });
}

function splitForTelegram(text: string, limit = 4000): string[] {
  if (text.length <= limit) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > limit) {
    // Prefer to break on a newline near the limit for readability.
    let cut = remaining.lastIndexOf("\n", limit);
    if (cut < limit * 0.5) cut = limit;
    chunks.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut);
  }
  chunks.push(remaining);
  return chunks;
}
