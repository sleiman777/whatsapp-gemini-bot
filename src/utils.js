/**
 * Extract the plain phone number from a WhatsApp JID.
 * e.g. "15551234567@s.whatsapp.net" → "15551234567"
 */
export function extractNumber(jid) {
  return jid.split('@')[0];
}

/**
 * Decide whether to reply to a given sender number.
 *
 * @param {string} senderNumber - plain number string, e.g. "15551234567"
 * @param {string[]} allowedNumbers - array of allowed numbers from .env
 * @returns {boolean}
 */
export function shouldReply(senderNumber, allowedNumbers) {
  // If no allowed list configured → reply to everyone
  if (!allowedNumbers || allowedNumbers.length === 0) return true;

  // Normalize both sides (strip any leading zeros or spaces)
  const normalized = senderNumber.replace(/\D/g, '');
  return allowedNumbers.some(n => n.replace(/\D/g, '') === normalized);
}
