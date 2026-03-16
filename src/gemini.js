import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * GeminiClient
 * - One persistent chat session per WhatsApp number (conversation memory)
 * - Falls back gracefully if the API key is missing
 */
export class GeminiClient {
  constructor(apiKey, persona) {
    if (!apiKey) {
      throw new Error(
        '❌ GEMINI_API_KEY is not set. Get a free key at https://aistudio.google.com/app/apikey'
      );
    }

    this.genAI = new GoogleGenerativeAI(apiKey);
    this.persona = persona || 'You are a helpful and friendly assistant. Keep replies concise and conversational.';

    // Map: phoneNumber -> Gemini ChatSession
    this.sessions = new Map();

    console.log('[Gemini] Client initialized ✅');
  }

  /**
   * Get or create a chat session for a given phone number.
   * Each number gets its own isolated conversation history.
   */
  getSession(phoneNumber) {
    if (!this.sessions.has(phoneNumber)) {
      const model = this.genAI.getGenerativeModel({
        model: 'gemini-2.5-flash', // Free tier model
        systemInstruction: this.persona,
      });

      const chat = model.startChat({
        history: [],
        generationConfig: {
          maxOutputTokens: 500,
          temperature: 0.9,
        },
      });

      this.sessions.set(phoneNumber, chat);
      console.log(`[Gemini] New session created for ${phoneNumber}`);
    }

    return this.sessions.get(phoneNumber);
  }

  /**
   * Send a message and get a reply.
   * Maintains full conversation history per user.
   */
  async chat(phoneNumber, userMessage) {
    const session = this.getSession(phoneNumber);
    const result = await session.sendMessage(userMessage);
    const response = await result.response;
    return response.text().trim();
  }

  /**
   * Clear conversation history for a user (e.g. if they send "reset" or "forget")
   */
  clearSession(phoneNumber) {
    this.sessions.delete(phoneNumber);
    console.log(`[Gemini] Session cleared for ${phoneNumber}`);
  }

  /** How many active sessions are open */
  get activeSessionCount() {
    return this.sessions.size;
  }
}
