import { getOrCreateUser } from "../domain/users.js";
import { runAgent } from "../agent/brain.js";
import { welcomeMessage } from "../agent/prompts.js";
import { getTranscriber } from "../transcription/index.js";
import { sendMessage, sendTyping, downloadFile } from "./client.js";

/** Shape of the bits of a Telegram Update we care about. */
type TelegramUpdate = {
  message?: {
    message_id: number;
    from?: { id: number; first_name?: string; username?: string };
    chat: { id: number };
    text?: string;
    caption?: string;
    voice?: { file_id: string; duration: number };
    audio?: { file_id: string };
  };
};

/**
 * Handle a single Telegram update. Called from the webhook route after the
 * secret has been verified. Any user-facing errors are caught and reported
 * gently in-chat so the bot never goes silent.
 */
export async function handleUpdate(update: TelegramUpdate): Promise<void> {
  const message = update.message;
  if (!message || !message.from) return;

  const chatId = message.chat.id;
  const user = await getOrCreateUser({
    telegramId: message.from.id,
    firstName: message.from.first_name,
    username: message.from.username,
  });

  try {
    // /start → onboarding greeting.
    if (message.text && message.text.trim().toLowerCase().startsWith("/start")) {
      await sendMessage(chatId, welcomeMessage(user.firstName));
      return;
    }

    // Resolve the text: either typed, or transcribed from a voice/audio note.
    let text = message.text ?? message.caption ?? "";
    const voiceFileId = message.voice?.file_id ?? message.audio?.file_id;

    if (voiceFileId) {
      const transcriber = getTranscriber();
      if (!transcriber) {
        await sendMessage(
          chatId,
          "I can't transcribe voice notes yet — voice transcription isn't configured. Please type it out for now. 🙏",
        );
        return;
      }
      await sendTyping(chatId);
      const audio = await downloadFile(voiceFileId);
      const transcript = await transcriber.transcribe(audio, "voice.ogg");
      if (!transcript) {
        await sendMessage(chatId, "Hmm, I couldn't make out that voice note. Mind sending it again?");
        return;
      }
      // Prepend any caption the user typed alongside the voice note.
      text = [text, transcript].filter(Boolean).join("\n").trim();
    }

    if (!text) {
      await sendMessage(chatId, "Send me a message or a voice note and I'll take it from there. 💪");
      return;
    }

    await sendTyping(chatId);
    const reply = await runAgent(user, text);
    await sendMessage(chatId, reply);
  } catch (err) {
    console.error("[webhook] handler error:", err);
    await sendMessage(
      chatId,
      "Something went wrong on my end just now — give it another go in a moment. 🛠️",
    );
  }
}
