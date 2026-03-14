export function loadConfig() {
  const vendor = process.env.CHAT_VENDOR || 'telegram';
  const token = process.env.CHAT_TOKEN || process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    const envVar = vendor === 'telegram' ? 'TELEGRAM_BOT_TOKEN' : 'CHAT_TOKEN';
    throw new Error(`${envVar} is required. Set it in your .env file.`);
  }

  const projectDir = process.env.OPENSQUAD_PROJECT_DIR || process.cwd();
  const adminIds = (process.env.CHAT_ADMIN_ID || process.env.TELEGRAM_ADMIN_ID || '')
    .split(',').map(Number).filter(Boolean);
  const locale = process.env.CHAT_LOCALE || process.env.TELEGRAM_LOCALE || 'pt-BR';
  const pollInterval = Number(process.env.CHAT_POLL_INTERVAL || process.env.TELEGRAM_POLL_INTERVAL) || 3000;
  const sessionTimeout = Number(process.env.CHAT_SESSION_TIMEOUT || process.env.TELEGRAM_SESSION_TIMEOUT) || 1800000;
  const anthropicKey = process.env.ANTHROPIC_API_KEY || '';

  return { vendor, token, projectDir, adminIds, locale, pollInterval, sessionTimeout, anthropicKey };
}
