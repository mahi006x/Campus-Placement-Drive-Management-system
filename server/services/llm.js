const REQUEST_TIMEOUT_MS = 20000;
const MAX_ATTEMPTS = 5;
const INITIAL_BACKOFF_MS = 2000;
const RETRYABLE_STATUSES = new Set([429, 503]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(headerValue) {
  if (!headerValue) return null;
  const trimmed = String(headerValue).trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.ceil(seconds * 1000);
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }
  return null;
}

function getConfig() {
  const baseUrl = (process.env.LLM_BASE_URL || '').trim().replace(/\/+$/, '');
  const apiKey = (process.env.LLM_API_KEY || '').trim();
  const embedModel = (process.env.EMBED_MODEL || '').trim();
  const chatModel = (process.env.CHAT_MODEL || '').trim();

  return { baseUrl, apiKey, embedModel, chatModel };
}

function isConfigured() {
  const { baseUrl, apiKey, embedModel, chatModel } = getConfig();
  return Boolean(baseUrl && apiKey && embedModel && chatModel);
}

async function requestJson(endpoint, body) {
  const { baseUrl, apiKey } = getConfig();
  if (!baseUrl || !apiKey) {
    throw new Error('LLM provider is not configured');
  }

  let lastError;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`${baseUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        const status = response.status;
        if (RETRYABLE_STATUSES.has(status) && attempt < MAX_ATTEMPTS) {
          const retryAfterMs = parseRetryAfterMs(response.headers?.get('retry-after'));
          const backoffMs = INITIAL_BACKOFF_MS * (2 ** (attempt - 1));
          const delayMs = retryAfterMs !== null ? retryAfterMs : backoffMs;
          console.warn(`LLM HTTP ${status} on attempt ${attempt}/${MAX_ATTEMPTS}; retrying in ${delayMs}ms`);
          await sleep(delayMs);
          continue;
        }
        throw new Error(`LLM request failed with HTTP status ${status}`);
      }

      return await response.json();
    } catch (error) {
      if (error.name === 'AbortError') {
        lastError = new Error(`LLM request timed out after ${REQUEST_TIMEOUT_MS}ms`);
      } else {
        // Never include API keys or raw upstream response bodies in errors
        lastError = new Error(error.message || 'LLM request failed');
      }
      throw lastError;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError || new Error('LLM request failed after retries');
}

/**
 * Embed a single text string using the configured OpenAI-compatible embeddings endpoint.
 * @param {string} text
 * @returns {Promise<number[]>}
 */
async function embed(text) {
  const embeddings = await embedMany([text]);
  return embeddings[0];
}

/**
 * Embed multiple texts in batches using the configured OpenAI-compatible embeddings endpoint.
 * @param {string[]} texts
 * @param {number} [batchSize=32]
 * @returns {Promise<number[][]>}
 */
async function embedMany(texts, batchSize = 32) {
  const { embedModel } = getConfig();
  if (!embedModel) {
    throw new Error('EMBED_MODEL is not configured');
  }
  if (!Array.isArray(texts) || texts.length === 0) {
    return [];
  }

  const results = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const payload = await requestJson('/embeddings', {
      model: embedModel,
      input: batch,
    });

    if (!payload || !Array.isArray(payload.data) || payload.data.length !== batch.length) {
      throw new Error('LLM embeddings response had an unexpected shape');
    }

    const sorted = [...payload.data].sort((a, b) => (a.index || 0) - (b.index || 0));
    for (const item of sorted) {
      if (!Array.isArray(item.embedding)) {
        throw new Error('LLM embeddings response missing embedding vector');
      }
      results.push(item.embedding);
    }
  }

  return results;
}

/**
 * Send a chat completion request to the configured OpenAI-compatible endpoint.
 * @param {Array<{role: string, content: string}>} messages
 * @param {{temperature?: number, maxTokens?: number}} [options]
 * @returns {Promise<string>}
 */
async function chat(messages, { temperature = 0.2, maxTokens = 600 } = {}) {
  const { chatModel } = getConfig();
  if (!chatModel) {
    throw new Error('CHAT_MODEL is not configured');
  }

  const payload = await requestJson('/chat/completions', {
    model: chatModel,
    messages,
    temperature,
    max_tokens: maxTokens,
  });

  const content = payload && payload.choices && payload.choices[0] && payload.choices[0].message
    ? payload.choices[0].message.content
    : null;

  if (typeof content !== 'string') {
    throw new Error('LLM chat response had an unexpected shape');
  }

  return content.trim();
}

module.exports = {
  isConfigured,
  embed,
  embedMany,
  chat,
};
