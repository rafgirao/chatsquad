const flows = new Map();

/**
 * Register a conversation flow definition
 */
export function registerFlow(flow) {
  flows.set(flow.name, flow);
}

/**
 * Start a new conversation flow for a user
 */
export function startConversation(session, flowName, initialData = {}) {
  const flow = flows.get(flowName);
  if (!flow) throw new Error(`Flow '${flowName}' not found`);

  session.flow = flowName;
  session.step = flow.steps[0].id;
  session.data = { ...initialData };
}

/**
 * Get the current step definition
 */
export function getCurrentStep(session) {
  if (!session.flow || !session.step) return null;

  const flow = flows.get(session.flow);
  if (!flow) return null;

  return flow.steps.find((s) => s.id === session.step) || null;
}

/**
 * Advance to the next step, applying the transition logic
 */
export function advanceStep(session, answer) {
  const flow = flows.get(session.flow);
  if (!flow) return null;

  const currentStep = flow.steps.find((s) => s.id === session.step);
  if (!currentStep) return null;

  // Store answer in data
  if (currentStep.dataKey) {
    session.data[currentStep.dataKey] = answer;
  }

  // Determine next step
  let nextId;
  if (typeof currentStep.next === 'function') {
    nextId = currentStep.next(answer, session.data);
  } else {
    nextId = currentStep.next;
  }

  if (!nextId) {
    // End of flow
    session.flow = null;
    session.step = null;
    return null;
  }

  session.step = nextId;
  return flows.get(session.flow)?.steps.find((s) => s.id === nextId) || null;
}

/**
 * Send the prompt for the current step
 */
export async function sendStepPrompt(ctx, step) {
  const prompt = typeof step.prompt === 'function'
    ? step.prompt(ctx.session.data)
    : step.prompt;

  const extra = {};
  if (step.parseMode) extra.parse_mode = step.parseMode;

  if (step.keyboard) {
    const keyboard = typeof step.keyboard === 'function'
      ? step.keyboard(ctx.session.data)
      : step.keyboard;
    await ctx.reply(prompt, { ...extra, ...keyboard });
  } else {
    await ctx.reply(prompt, extra);
  }
}

/**
 * Handle an incoming text message in an active conversation
 * Returns true if the message was handled, false otherwise
 */
export async function handleConversationMessage(ctx, text) {
  const step = getCurrentStep(ctx.session);
  if (!step) return false;

  if (step.type !== 'text') {
    // This step expects a button click, not text
    await ctx.reply('⬆️ Por favor, use os botões acima para responder.');
    return true;
  }

  // Validate if needed
  if (step.validate) {
    const error = step.validate(text, ctx.session.data);
    if (error) {
      await ctx.reply(`⚠️ ${error}`);
      return true;
    }
  }

  // Advance
  const nextStep = advanceStep(ctx.session, text);

  if (nextStep) {
    if (nextStep.type === 'action') {
      // Execute the action
      await nextStep.action(ctx, ctx.session.data);
      // After action, check if there's a next step
      const afterAction = advanceStep(ctx.session, null);
      if (afterAction) {
        await sendStepPrompt(ctx, afterAction);
      }
    } else {
      await sendStepPrompt(ctx, nextStep);
    }
  } else {
    // Flow completed — the action step handles the final message
  }
  return true;
}

/**
 * Handle a callback query in an active conversation
 * Returns true if handled
 */
export async function handleConversationCallback(ctx, data) {
  const step = getCurrentStep(ctx.session);
  if (!step) return false;

  if (step.type !== 'choice') return false;

  // Check if this callback matches the expected prefix
  if (step.callbackPrefix && !data.startsWith(step.callbackPrefix)) {
    return false;
  }

  const answer = step.callbackPrefix
    ? data.slice(step.callbackPrefix.length + 1)
    : data;

  const nextStep = advanceStep(ctx.session, answer);

  if (nextStep) {
    if (nextStep.type === 'action') {
      await nextStep.action(ctx, ctx.session.data);
      const afterAction = advanceStep(ctx.session, null);
      if (afterAction) {
        await sendStepPrompt(ctx, afterAction);
      }
    } else {
      await sendStepPrompt(ctx, nextStep);
    }
  }
  return true;
}

/**
 * Check if user has an active conversation
 */
export function hasActiveConversation(session) {
  return session?.flow != null && session?.step != null;
}

/**
 * Cancel the current conversation
 */
export function cancelConversation(session) {
  if (session) {
    session.flow = null;
    session.step = null;
    session.data = {};
  }
}
