import { Telegraf, Markup } from 'telegraf';
import { ChatAdapter } from './base.js';

/**
 * Telegram adapter using Telegraf.
 */
export class TelegramAdapter extends ChatAdapter {
  constructor(config) {
    super(config);
    this.bot = new Telegraf(config.token);
    this._messageHandler = null;
    this._callbackHandler = null;
  }

  async sendMessage(chatId, text, options = {}) {
    const extra = {};

    if (options.buttons) {
      const rows = Array.isArray(options.buttons[0])
        ? options.buttons
        : [options.buttons];
      extra.reply_markup = Markup.inlineKeyboard(
        rows.map((row) =>
          row.map((btn) => Markup.button.callback(btn.label, btn.callbackData))
        )
      ).reply_markup;
    }

    if (options.menu) {
      const rows = Array.isArray(options.menu[0])
        ? options.menu
        : [options.menu];
      extra.reply_markup = Markup.keyboard(
        rows.map((row) => row.map((btn) => btn.label || btn))
      ).resize().reply_markup;
    }

    if (options.html) {
      extra.parse_mode = 'HTML';
    }

    const sent = await this.bot.telegram.sendMessage(chatId, text, extra);
    return { messageId: sent.message_id };
  }

  async editMessage(chatId, messageId, text, options = {}) {
    const extra = {};
    if (options.html) extra.parse_mode = 'HTML';

    if (options.buttons) {
      const rows = Array.isArray(options.buttons[0])
        ? options.buttons
        : [options.buttons];
      extra.reply_markup = Markup.inlineKeyboard(
        rows.map((row) =>
          row.map((btn) => Markup.button.callback(btn.label, btn.callbackData))
        )
      ).reply_markup;
    }

    await this.bot.telegram.editMessageText(chatId, messageId, null, text, extra);
  }

  async sendDocument(chatId, filePath, caption = '') {
    await this.bot.telegram.sendDocument(chatId, { source: filePath }, { caption });
  }

  onCommand(command, handler) {
    this.bot.command(command, (ctx) => handler(this._wrapContext(ctx)));
  }

  onText(pattern, handler) {
    this.bot.hears(pattern, (ctx) => handler(this._wrapContext(ctx)));
  }

  onMessage(handler) {
    this._messageHandler = handler;
  }

  onCallback(handler) {
    this._callbackHandler = handler;
  }

  async start() {
    // Register the catch-all text handler
    if (this._messageHandler) {
      this.bot.on('text', (ctx) => this._messageHandler(this._wrapContext(ctx)));
    }

    // Register the callback handler
    if (this._callbackHandler) {
      this.bot.on('callback_query', async (ctx) => {
        const data = ctx.callbackQuery?.data;
        if (!data) return;
        await this._callbackHandler(this._wrapContext(ctx), data);
      });
    }

    this.bot.catch((err) => {
      console.error('❌ Bot error:', err.message);
    });

    process.once('SIGINT', () => this.bot.stop('SIGINT'));
    process.once('SIGTERM', () => this.bot.stop('SIGTERM'));

    await this.bot.launch();
  }

  async stop() {
    this.bot.stop();
  }

  /**
   * Wrap Telegraf context into a normalized ChatContext
   */
  _wrapContext(ctx) {
    return {
      chatId: ctx.chat?.id,
      userId: ctx.from?.id,
      userName: ctx.from?.first_name || '',
      text: ctx.message?.text || '',
      callbackData: ctx.callbackQuery?.data || '',
      session: ctx.session || {},
      config: this.config,
      reply: async (text, options = {}) => {
        const extra = {};
        if (options.html) extra.parse_mode = 'HTML';

        if (options.buttons) {
          const rows = Array.isArray(options.buttons[0])
            ? options.buttons
            : [options.buttons];
          extra.reply_markup = Markup.inlineKeyboard(
            rows.map((row) =>
              row.map((btn) => Markup.button.callback(btn.label, btn.callbackData))
            )
          ).reply_markup;
        }

        if (options.menu) {
          const rows = Array.isArray(options.menu[0])
            ? options.menu
            : [options.menu];
          extra.reply_markup = Markup.keyboard(
            rows.map((row) => row.map((btn) => btn.label || btn))
          ).resize().reply_markup;
        }

        const sent = await ctx.reply(text, extra);
        return { messageId: sent.message_id };
      },
      editReply: async (messageId, text, options = {}) => {
        const extra = {};
        if (options.html) extra.parse_mode = 'HTML';
        await ctx.telegram.editMessageText(ctx.chat.id, messageId, null, text, extra);
      },
      answerCallback: async (text) => {
        if (ctx.answerCbQuery) await ctx.answerCbQuery(text);
      },
      _raw: ctx,
    };
  }
}
