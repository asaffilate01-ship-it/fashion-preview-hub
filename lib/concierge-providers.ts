/** Public provider identifiers only; no credentials or model configuration. */
export const conciergeProviders = ["openai", "claude", "gemini"] as const;
export type ConciergeProvider = typeof conciergeProviders[number];
export const conciergeProviderLabels: Record<ConciergeProvider,string> = {
  openai: "OpenAI", claude: "Claude (Anthropic)", gemini: "Gemini (Google)",
};
