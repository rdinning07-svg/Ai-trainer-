import Anthropic from "@anthropic-ai/sdk";
import type { User } from "@prisma/client";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { buildSystemPrompt } from "./prompts.js";
import { TOOLS, executeTool } from "./tools.js";

const anthropic = new Anthropic({ apiKey: config.anthropic.apiKey });

// How many past turns to feed back as short-term memory.
const HISTORY_LIMIT = 20;
// Safety cap on tool-use round-trips per message.
const MAX_STEPS = 6;

/**
 * Run one user message through the agent: load history, let Claude think and
 * call tools in a loop, persist the exchange, and return the final reply text.
 */
export async function runAgent(user: User, userText: string): Promise<string> {
  const history = await loadHistory(user.id);

  const messages: Anthropic.MessageParam[] = [
    ...history,
    { role: "user", content: userText },
  ];

  let finalText = "";

  for (let step = 0; step < MAX_STEPS; step++) {
    const response = await anthropic.messages.create({
      model: config.anthropic.model,
      max_tokens: 1024,
      system: buildSystemPrompt(user),
      tools: TOOLS,
      messages,
    });

    // Collect any text the model produced this turn.
    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    if (text) finalText = text;

    const toolUses = response.content.filter(
      (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
    );

    // No tools requested → the model is done talking.
    if (toolUses.length === 0 || response.stop_reason !== "tool_use") {
      break;
    }

    // Run each requested tool and feed the results back.
    messages.push({ role: "assistant", content: response.content });
    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const tool of toolUses) {
      let result: unknown;
      try {
        result = await executeTool(user, tool.name, tool.input as Record<string, unknown>);
      } catch (err) {
        result = { ok: false, error: (err as Error).message };
      }
      toolResults.push({
        type: "tool_result",
        tool_use_id: tool.id,
        content: JSON.stringify(result),
      });
    }
    messages.push({ role: "user", content: toolResults });
  }

  if (!finalText) {
    finalText = "Got it. 💪";
  }

  await persistExchange(user.id, userText, finalText);
  return finalText;
}

/** Load recent conversation turns as Anthropic message params. */
async function loadHistory(userId: string): Promise<Anthropic.MessageParam[]> {
  const rows = await prisma.message.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: HISTORY_LIMIT,
  });
  return rows
    .reverse()
    .map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }));
}

/** Store the user message and assistant reply for future context. */
async function persistExchange(userId: string, userText: string, assistantText: string) {
  await prisma.message.createMany({
    data: [
      { userId, role: "user", content: userText },
      { userId, role: "assistant", content: assistantText },
    ],
  });
}
