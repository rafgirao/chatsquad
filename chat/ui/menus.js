import { Markup } from 'telegraf';

/**
 * Main menu — persistent reply keyboard
 */
export function mainMenuKeyboard() {
  return Markup.keyboard([
    ['📋 Listar', '➕ Criar'],
    ['▶️ Executar', '📊 Status'],
    ['⚙️ Skills', '🤖 Agentes'],
    ['⚙️ Config'],
  ]).resize();
}

/**
 * Squad action buttons (inline)
 */
export function squadActionsButtons(squadCode) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('▶️ Executar', `sq:run:${squadCode}`),
      Markup.button.callback('✏️ Editar', `sq:edit:${squadCode}`),
      Markup.button.callback('📊 Status', `sq:status:${squadCode}`),
    ],
  ]);
}

/**
 * Squad picker (inline keyboard listing squads)
 */
export function squadPickerButtons(squads, action) {
  const rows = squads.map((s) => [
    Markup.button.callback(`${s.icon || '🎯'} ${s.name}`, `sq:${action}:${s.code}`),
  ]);
  rows.push([Markup.button.callback('❌ Cancelar', 'cancel')]);
  return Markup.inlineKeyboard(rows);
}

/**
 * Checkpoint buttons (inline)
 */
export function checkpointButtons(squadCode, stepIndex) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('👍 Aprovar', `cp:approve:${squadCode}:${stepIndex}`),
      Markup.button.callback('👎 Rejeitar', `cp:reject:${squadCode}:${stepIndex}`),
      Markup.button.callback('✏️ Modificar', `cp:modify:${squadCode}:${stepIndex}`),
    ],
  ]);
}

/**
 * Edit menu (inline)
 */
export function editMenuButtons(squadCode) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('🤖 Agentes', `ed:agents:${squadCode}`),
      Markup.button.callback('📋 Pipeline', `ed:pipeline:${squadCode}`),
    ],
    [
      Markup.button.callback('⚙️ Skills', `ed:skills:${squadCode}`),
      Markup.button.callback('📝 Config', `ed:config:${squadCode}`),
    ],
    [Markup.button.callback('◀️ Voltar', 'sq:list')],
  ]);
}

/**
 * Confirm/cancel buttons (inline)
 */
export function confirmButtons(prefix) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('✅ Sim', `${prefix}:yes`),
      Markup.button.callback('❌ Não', `${prefix}:no`),
    ],
  ]);
}

/**
 * Performance mode buttons (inline)
 */
export function performanceModeButtons() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🚀 Alta Performance', 'create:mode:alta-performance')],
    [Markup.button.callback('⚖️ Balanceado', 'create:mode:balanced')],
    [Markup.button.callback('💰 Econômico', 'create:mode:economical')],
  ]);
}
