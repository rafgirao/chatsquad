/**
 * Base ChatAdapter — interface that all chat vendors must implement.
 *
 * To add a new vendor (WhatsApp, Slack, Discord, etc.):
 * 1. Create a new file in chat/adapters/ (e.g., whatsapp.js)
 * 2. Extend ChatAdapter and implement all methods
 * 3. Register it in chat/adapters/index.js
 * 4. Add the vendor name to chat/config.js
 */
export class ChatAdapter {
  constructor(config) {
    this.config = config;
  }

  /**
   * Send a text message to a chat
   * @param {string|number} chatId
   * @param {string} text - Plain text (no platform-specific formatting)
   * @param {object} [options]
   * @param {Array} [options.buttons] - Inline buttons: [{ label, callbackData }] or [[row1], [row2]]
   * @param {Array} [options.menu] - Persistent menu buttons: [{ label }] or [[row1], [row2]]
   * @returns {Promise<{ messageId: string|number }>}
   */
  async sendMessage(chatId, text, options = {}) {
    throw new Error('sendMessage() not implemented');
  }

  /**
   * Edit an existing message
   * @param {string|number} chatId
   * @param {string|number} messageId
   * @param {string} text
   * @param {object} [options] - Same as sendMessage options
   * @returns {Promise<void>}
   */
  async editMessage(chatId, messageId, text, options = {}) {
    throw new Error('editMessage() not implemented');
  }

  /**
   * Send a document/file to a chat
   * @param {string|number} chatId
   * @param {string} filePath - Absolute path to the file
   * @param {string} [caption]
   * @returns {Promise<void>}
   */
  async sendDocument(chatId, filePath, caption = '') {
    throw new Error('sendDocument() not implemented');
  }

  /**
   * Register a command handler (e.g., /start, /listar)
   * @param {string} command - Command name without slash
   * @param {function} handler - async (ctx) => void
   */
  onCommand(command, handler) {
    throw new Error('onCommand() not implemented');
  }

  /**
   * Register a text pattern handler (e.g., menu button text)
   * @param {string|RegExp} pattern
   * @param {function} handler - async (ctx) => void
   */
  onText(pattern, handler) {
    throw new Error('onText() not implemented');
  }

  /**
   * Register a handler for any text message
   * @param {function} handler - async (ctx) => void
   */
  onMessage(handler) {
    throw new Error('onMessage() not implemented');
  }

  /**
   * Register a callback/button click handler
   * @param {function} handler - async (ctx, callbackData) => void
   */
  onCallback(handler) {
    throw new Error('onCallback() not implemented');
  }

  /**
   * Start the bot/adapter
   * @returns {Promise<void>}
   */
  async start() {
    throw new Error('start() not implemented');
  }

  /**
   * Stop the bot/adapter gracefully
   * @returns {Promise<void>}
   */
  async stop() {
    throw new Error('stop() not implemented');
  }
}

/**
 * Normalized context object passed to all handlers.
 * Each adapter wraps its native context into this shape.
 *
 * @typedef {object} ChatContext
 * @property {string|number} chatId - Chat/conversation ID
 * @property {string|number} userId - User ID
 * @property {string} userName - User display name
 * @property {string} text - Message text (for text messages)
 * @property {string} callbackData - Callback data (for button clicks)
 * @property {object} session - Session data (injected by session middleware)
 * @property {object} config - App config
 * @property {function} reply - async (text, options?) => { messageId }
 * @property {function} editReply - async (messageId, text, options?) => void
 * @property {function} answerCallback - async (text?) => void  (acknowledge button click)
 * @property {object} _raw - Raw platform-specific context (escape hatch)
 */
