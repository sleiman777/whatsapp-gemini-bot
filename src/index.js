import 'dotenv/config';
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import qrcode from 'qrcode-terminal';
import pino from 'pino';
import { GeminiClient } from './gemini.js';
import { shouldReply, extractNumber } from './utils.js';

// ── Logging (silent Baileys internal noise) ──────────────────────────────────
const logger = pino({ level: 'silent' });
const log = (msg, data = '') => console.log(`[Bot] ${msg}`, data);

// ── Gemini client ─────────────────────────────────────────────────────────────
const gemini = new GeminiClient(
  process.env.GEMINI_API_KEY,
  process.env.BOT_PERSONA
);

// ── Allowed numbers set ───────────────────────────────────────────────────────
const ALLOWED_NUMBERS = (process.env.ALLOWED_NUMBERS || '')
  .split(',')
  .map(n => n.trim())
  .filter(Boolean);

log(
  ALLOWED_NUMBERS.length > 0
    ? `Watching ${ALLOWED_NUMBERS.length} number(s): ${ALLOWED_NUMBERS.join(', ')}`
    : 'No ALLOWED_NUMBERS set — replying to ALL incoming messages'
);

// ── Main connect function ─────────────────────────────────────────────────────
async function connectToWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState('auth_session');
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger),
    },
    printQRInTerminal: false, // we handle QR ourselves
    browser: ['WhatsApp Gemini Bot', 'Chrome', '1.0.0'],
    generateHighQualityLinkPreview: false,
    syncFullHistory: false,
  });

  // ── Auth & QR ──────────────────────────────────────────────────────────────
  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log('\n📱 Scan this QR code with WhatsApp (Linked Devices):\n');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'open') {
      log('✅ Connected to WhatsApp!');
    }

    if (connection === 'close') {
      const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;
      log(`Connection closed. Code: ${code}. Reconnecting: ${shouldReconnect}`);
      if (shouldReconnect) {
        setTimeout(connectToWhatsApp, 3000);
      } else {
        log('❌ Logged out. Delete the auth_session folder and restart.');
      }
    }
  });

  // ── Save credentials whenever updated ─────────────────────────────────────
  sock.ev.on('creds.update', saveCreds);

  // ── Incoming messages ──────────────────────────────────────────────────────
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      // Skip if no message content or it's from us
      if (!msg.message || msg.key.fromMe) continue;

      // Extract sender's number (strip @s.whatsapp.net)
      const senderJid = msg.key.remoteJid;
      if (!senderJid || senderJid.endsWith('@g.us')) {
        // Skip group messages (change this if you want group support)
        continue;
      }

      const senderNumber = extractNumber(senderJid);

      // Check if this number is in our allowed list
      if (!shouldReply(senderNumber, ALLOWED_NUMBERS)) {
        log(`⏭  Skipping message from unlisted number: ${senderNumber}`);
        continue;
      }

      // Extract text content
      const incomingText =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        msg.message.imageMessage?.caption ||
        null;

      if (!incomingText) {
        log(`ℹ️  Non-text message from ${senderNumber}, skipping.`);
        continue;
      }

      log(`📩 Message from ${senderNumber}: "${incomingText}"`);

      // Show typing indicator
      await sock.sendPresenceUpdate('composing', senderJid);

      try {
        const reply = await gemini.chat(senderNumber, incomingText);

        await sock.sendMessage(senderJid, { text: reply });
        log(`📤 Replied to ${senderNumber}: "${reply.slice(0, 60)}..."`);
      } catch (err) {
        console.error(`[Bot] Gemini error for ${senderNumber}:`, err.message);
        await sock.sendMessage(senderJid, {
          text: "Sorry, I'm having trouble right now. Please try again in a moment.",
        });
      } finally {
        await sock.sendPresenceUpdate('paused', senderJid);
      }
    }
  });

  return sock;
}

// ── Kick it off ───────────────────────────────────────────────────────────────
connectToWhatsApp().catch(err => {
  console.error('[Bot] Fatal error:', err);
  process.exit(1);
});
