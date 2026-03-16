# 🤖 WhatsApp Gemini Bot

Auto-reply to selected WhatsApp numbers using **Baileys** + **Google Gemini AI**.  
Each contact gets their own persistent conversation context.

---

## Features

- ✅ Scan QR code once — stays connected automatically
- ✅ Reply only to numbers you specify (or everyone if left blank)
- ✅ Per-user conversation memory (Gemini remembers the chat history)
- ✅ Typing indicator while generating reply
- ✅ Auto-reconnects on disconnect
- ✅ Free to run (Gemini free tier + Railway/Render free tier)

---

## Quick Start (Local)

### 1. Clone & Install

```bash
git clone https://github.com/sleiman777/whatsapp-gemini-bot
cd whatsapp-gemini-bot
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
GEMINI_API_KEY=your_key_here        # from https://aistudio.google.com/app/apikey
ALLOWED_NUMBERS=15551234567,447911123456  # comma-separated, no + sign
BOT_PERSONA=You are a helpful assistant. Keep replies short and friendly.
```

**Number format:** Use international format without `+`.  
Examples: `15551234567` (US), `447911123456` (UK), `96171234567` (Lebanon)

Leave `ALLOWED_NUMBERS` empty to reply to **all** incoming messages.

### 3. Run

```bash
npm start
```

A QR code will appear in your terminal. Scan it with WhatsApp:  
**WhatsApp → Settings → Linked Devices → Link a Device**

The bot is now live! ✅

---

## Deploy for Free

### Option A: Railway (Recommended)

1. Push your code to GitHub (make sure `auth_session/` and `.env` are in `.gitignore`)
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Add environment variables in the Railway dashboard (Variables tab):
   - `GEMINI_API_KEY`
   - `ALLOWED_NUMBERS`
   - `BOT_PERSONA`
4. Deploy — open the logs and scan the QR code from there

> **Important:** After scanning the QR, Railway saves the session. You won't need to scan again unless you log out.

### Option B: Render.com

1. Push to GitHub
2. Go to [render.com](https://render.com) → New → Web Service
3. Connect your repo, set build command to `npm install`, start to `npm start`
4. Add env vars in the Render dashboard
5. Deploy and scan QR from the logs

---

## Project Structure

```
whatsapp-gemini-bot/
├── src/
│   ├── index.js      # Main bot — Baileys connection & message handling
│   ├── gemini.js     # Gemini AI client with per-user chat sessions
│   └── utils.js      # Number extraction & allow-list filtering
├── .env.example      # Environment variables template
├── railway.toml      # Railway deployment config
├── render.yaml       # Render.com deployment config
└── package.json
```

---

## Customization

### Change the AI Persona

Edit `BOT_PERSONA` in `.env`:

```env
BOT_PERSONA=You are a customer support agent for Acme Store. Be professional and helpful. Only answer questions about our products.
```

### Reply to Group Messages

In `src/index.js`, find this block and remove or comment it out:

```js
if (!senderJid || senderJid.endsWith('@g.us')) {
  continue; // ← remove this block to enable group replies
}
```

### Reset a User's Conversation

The bot will reset a user's Gemini session if they send `!reset`:

Add this inside the message handler after extracting `incomingText`:

```js
if (incomingText.toLowerCase() === '!reset') {
  gemini.clearSession(senderNumber);
  await sock.sendMessage(senderJid, { text: 'Conversation reset! How can I help you?' });
  continue;
}
```

---

## Important Notes

- **Baileys** uses the WhatsApp Web multi-device protocol. It is unofficial and not affiliated with Meta/WhatsApp.
- Use a **secondary/dedicated WhatsApp number** for the bot — not your personal number.
- The Gemini `gemini-1.5-flash` model is free up to generous daily limits.
- Session credentials are saved in `auth_session/` — keep this folder private and never commit it.
