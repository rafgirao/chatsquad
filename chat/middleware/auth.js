import { t } from '../i18n.js';

export function authMiddleware(adminIds) {
  return (ctx, next) => {
    if (adminIds.length === 0) return next();

    const userId = ctx.from?.id;
    if (!userId || !adminIds.includes(userId)) {
      return ctx.reply(`⛔ ${t('unauthorized', { id: userId || 'unknown' })}`);
    }
    return next();
  };
}
