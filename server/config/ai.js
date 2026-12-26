// AI provider settings. Keep the key server-side only.
module.exports = {
  apiKey: process.env.AI_API_KEY || '',
  provider: process.env.AI_PROVIDER || 'auto', // 'auto' | 'gemini' | 'openai'
  model: process.env.AI_MODEL || '',
  baseUrl: process.env.AI_BASE_URL || '',
  maxTokens: Number(process.env.AI_MAX_TOKENS || 900),
};
