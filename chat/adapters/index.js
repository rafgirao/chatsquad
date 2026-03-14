import { TelegramAdapter } from './telegram.js';

/**
 * Adapter registry.
 *
 * To add a new vendor:
 * 1. Create chat/adapters/yourvendor.js extending ChatAdapter
 * 2. Import and register it here
 * 3. Add CHAT_VENDOR=yourvendor to .env
 */
const adapters = {
  telegram: TelegramAdapter,
  // whatsapp: WhatsAppAdapter,
  // slack: SlackAdapter,
  // discord: DiscordAdapter,
};

/**
 * Create an adapter instance by vendor name
 * @param {string} vendor - e.g. "telegram", "whatsapp", "slack"
 * @param {object} config - Adapter-specific config
 * @returns {ChatAdapter}
 */
export function createAdapter(vendor, config) {
  const AdapterClass = adapters[vendor];
  if (!AdapterClass) {
    const available = Object.keys(adapters).join(', ');
    throw new Error(`Unknown chat vendor "${vendor}". Available: ${available}`);
  }
  return new AdapterClass(config);
}
