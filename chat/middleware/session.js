const sessions = new Map();

function getKey(ctx) {
  return `${ctx.chat?.id}:${ctx.from?.id}`;
}

export function sessionMiddleware(timeout) {
  // Cleanup expired sessions every 5 minutes
  setInterval(() => {
    const now = Date.now();
    for (const [key, session] of sessions) {
      if (now - session.lastActivityAt > timeout) {
        sessions.delete(key);
      }
    }
  }, 300000);

  return (ctx, next) => {
    const key = getKey(ctx);
    if (!sessions.has(key)) {
      sessions.set(key, {
        chatId: ctx.chat?.id,
        userId: ctx.from?.id,
        flow: null,
        step: null,
        data: {},
        lastActivityAt: Date.now(),
      });
    }
    ctx.session = sessions.get(key);
    ctx.session.lastActivityAt = Date.now();
    return next();
  };
}

export function getSession(chatId, userId) {
  return sessions.get(`${chatId}:${userId}`);
}

export function clearSession(chatId, userId) {
  const key = `${chatId}:${userId}`;
  const session = sessions.get(key);
  if (session) {
    session.flow = null;
    session.step = null;
    session.data = {};
  }
}
