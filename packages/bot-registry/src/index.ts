import { z } from 'zod';
import {
  BotIntentSchema,
  PolicyActionSchema,
  type BotIntent,
  type PolicyAction,
} from '@aitrafficgravity/shared-types';
import rawRegistry from '../data/registry.json';

export const BotRegistryEntrySchema = z.object({
  id: z.string().min(1),
  token: z.string().min(1),
  operator: z.string().min(1),
  intent: BotIntentSchema,
  asnOrg: z.string().min(1),
  officialFeedUrl: z.string().url(),
  sampleCidrs: z.array(z.string().min(3)).min(1),
  signatureAgentSupported: z.boolean(),
  defaultPolicy: PolicyActionSchema,
  lockedNotice: z.string().optional(),
  description: z.string().min(1),
});

export type BotRegistryEntry = z.infer<typeof BotRegistryEntrySchema>;

export const BotRegistryFileSchema = z.object({
  schemaVersion: z.number().int().positive(),
  updatedAt: z.string().min(1),
  bots: z.array(BotRegistryEntrySchema).min(1),
});

export const OFFICIAL_JSON_FEEDS = {
  'oai-searchbot': 'https://openai.com/searchbot.json',
  'chatgpt-user': 'https://openai.com/chatgpt-user.json',
  gptbot: 'https://openai.com/gptbot.json',
  perplexitybot: 'https://www.perplexity.ai/perplexitybot.json',
  'perplexity-user': 'https://www.perplexity.ai/perplexity-user.json',
  googlebot: 'https://developers.google.com/static/crawling/ipranges/common-crawlers.json',
  'applebot-extended': 'https://search.developer.apple.com/applebot.json',
} as const;

export const REGISTRY_METADATA = BotRegistryFileSchema.parse(rawRegistry);
export const BOT_REGISTRY: BotRegistryEntry[] = REGISTRY_METADATA.bots;

export const DEFAULT_POLICY_ACTIONS: Record<string, PolicyAction> = Object.fromEntries(
  BOT_REGISTRY.map((entry) => [entry.id, entry.defaultPolicy]),
);

export function findBotByToken(
  userAgent: string,
  registry: BotRegistryEntry[] = BOT_REGISTRY,
): BotRegistryEntry | null {
  const uaLower = userAgent.toLowerCase();
  return registry.find((entry) => uaLower.includes(entry.token.toLowerCase())) ?? null;
}

export function getBotsByIntent(
  intent: BotIntent,
  registry: BotRegistryEntry[] = BOT_REGISTRY,
): BotRegistryEntry[] {
  return registry.filter((entry) => entry.intent === intent);
}
