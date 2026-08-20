# Personal Trainer Agent 🏋️

A personal trainer in your pocket, over **Telegram**. Talk to it (or send a
**voice note**) and it will:

- **Track & build workouts** — “Did push day: bench 3×8 @ 60kg, then 20 min bike”
- **Remind & motivate you** — “Remind me to train at 6pm”, plus a daily nudge
- **Log food & calories** — “Chicken, rice and broccoli for lunch” (it estimates macros)
- **Journal mood & diary entries** — send a voice note about your day

It's a small **Node + TypeScript** service. [Claude](https://www.anthropic.com/claude)
is the brain (understanding messages and calling tools); **OpenAI Whisper**
turns voice notes into text; **Postgres** (via Prisma) stores everything.

---

## How it works

```
Telegram  ──►  /telegram/webhook  ──►  transcribe voice (Whisper)  ──►  Claude agent (tool use)
                                                                          │
                          ┌───────────────────────────────────────────────┤
                          ▼               ▼               ▼               ▼
                     log_workout      log_food        log_mood       set_reminder / get_summary
                          │               │               │               │
                          └────────────────  Postgres (Prisma)  ───────────┘

Scheduler ──► POST /jobs/reminders ──► due reminders + daily motivation nudge
```

- **`src/telegram/`** — Bot API client + webhook handler.
- **`src/transcription/`** — speech-to-text behind a swappable `Transcriber` interface (Whisper by default).
- **`src/agent/`** — the Claude tool-use loop (`brain.ts`), tool schemas (`tools.ts`), persona/prompt (`prompts.ts`).
- **`src/domain/`** — workouts, food, mood, reminders, summaries (all the DB writes).
- **`src/jobs/reminders.ts`** — one-off reminders + daily nudges.

## Prerequisites

- Node.js 20+
- A Postgres database (free tiers: [Neon](https://neon.tech), [Supabase](https://supabase.com), [Railway](https://railway.app))
- A Telegram bot token from [@BotFather](https://t.me/BotFather)
- An [Anthropic API key](https://console.anthropic.com/settings/keys)
- An [OpenAI API key](https://platform.openai.com/api-keys) (for voice transcription; optional if you only type)

## Setup

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env      # then fill in the values

# 3. Create the database tables
npx prisma migrate dev --name init

# 4. Run locally
npm run dev
```

To receive Telegram messages your server needs a **public HTTPS URL**. For local
dev, tunnel with something like [ngrok](https://ngrok.com):

```bash
ngrok http 3000
# set PUBLIC_URL in .env to the https URL ngrok prints, then:
npm run set-webhook
```

Message your bot on Telegram, send `/start`, and you're off.

## Reminders

The daily nudge and one-off reminders are delivered by hitting `POST /jobs/reminders`
on a schedule. Point any scheduler at it with the `CRON_SECRET` bearer token:

```bash
curl -X POST https://your-app/jobs/reminders \
  -H "Authorization: Bearer $CRON_SECRET"
```

Run it **hourly** — the job figures out who is due. Options: Vercel Cron, a
GitHub Actions scheduled workflow, [cron-job.org](https://cron-job.org), or your
host's scheduler. A user gets a daily nudge at their `reminderHour` (which the
agent sets when they ask, e.g. “nudge me at 8am”).

## Deploying

Any Node host works (Railway, Render, Fly.io, a VPS, or Vercel with a Node
server). After deploy:

1. Set all env vars from `.env.example` in the host.
2. Run `npx prisma migrate deploy`.
3. Set `PUBLIC_URL` to the deployed URL and run `npm run set-webhook`.
4. Schedule `POST /jobs/reminders` hourly.

## Environment variables

See [`.env.example`](./.env.example) for the full annotated list.

## Swapping the voice provider

Whisper is the default. To use another (Deepgram, self-hosted whisper.cpp, …),
implement the `Transcriber` interface in `src/transcription/` and register it in
`src/transcription/index.ts`. No other code changes needed.

## Roadmap ideas

- Weekly progress charts / PRs (personal records) per exercise
- Barcode / photo food logging
- Adaptive workout programme generation
- Apple Health / Google Fit import
