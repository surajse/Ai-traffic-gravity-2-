import { z } from 'zod';

export const BotIntentSchema = z.enum([
  'Training',
  'Retrieval',
  'User-Fetch',
  'Core Search',
]);
export type BotIntent = z.infer<typeof BotIntentSchema>;

export const VerificationStatusSchema = z.enum([
  'Signature-Agent Verified',
  'IP/CIDR Verified',
  'Spoofed / Unverified UA',
]);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const BotIdentitySchema = z.object({
  isKnownBot: z.boolean(),
  operator: z.string().min(1),
  botName: z.string().min(1),
  intent: BotIntentSchema.nullable(),
  asnOrg: z.string().nullable(),
  verificationStatus: z.union([VerificationStatusSchema, z.literal('Not a Bot')]),
  matchedCidr: z.string().nullable(),
});
export type BotIdentity = z.infer<typeof BotIdentitySchema>;

export const PolicyActionSchema = z.enum(['allow', 'rate-limit', 'block', 'rsl-paid']);
export type PolicyAction = z.infer<typeof PolicyActionSchema>;

export const AuditCheckStatusSchema = z.enum(['pass', 'warn', 'fail']);
export type AuditCheckStatus = z.infer<typeof AuditCheckStatusSchema>;

export const AuditCheckSchema = z.object({
  id: z.string(),
  label: z.string(),
  status: AuditCheckStatusSchema,
  detail: z.string(),
  recommendation: z.string(),
});
export type AuditCheck = z.infer<typeof AuditCheckSchema>;

export const AuditResultSchema = z.object({
  domain: z.string(),
  auditedUrl: z.string().url(),
  mode: z.enum(['live', 'demo-preview']),
  score: z.number().int().min(0).max(100),
  latencyMs: z.number().nonnegative(),
  checkedAt: z.string(),
  summary: z.string(),
  httpStatus: z.number().int().nullable(),
  ssrTextChars: z.number().int().nonnegative(),
  checks: z.array(AuditCheckSchema),
  note: z.string().optional(),
});
export type AuditResult = z.infer<typeof AuditResultSchema>;

export const PolicyConfigSchema = z.object({
  domain: z.string().min(1),
  rslRatePer1kUsd: z.number().min(0).max(100),
  blockSpoofers: z.boolean(),
  serveMarkdownToRetrieval: z.boolean(),
  actions: z.record(z.string(), PolicyActionSchema),
});
export type PolicyConfig = z.infer<typeof PolicyConfigSchema>;

export const TelemetryEventSchema = z.object({
  ts: z.string().min(1),
  path: z.string().startsWith('/').max(2048),
  method: z.enum(['GET', 'HEAD', 'POST']),
  status: z.number().int().min(100).max(599),
  userAgent: z.string().max(512),
  referer: z.string().max(1024).optional(),
  /** Daily-salted SHA-256 hex digest only — never a raw IP address. */
  ipHashDaily: z.string().regex(/^[a-f0-9]{16,128}$/i),
  signatureAgent: z.string().max(512).optional(),
  utmSource: z.string().max(128).optional(),
  latencyMs: z.number().nonnegative().max(120_000),
  bytes: z.number().int().nonnegative(),
  samplingWeight: z.number().int().min(1).max(1000).default(1),
});
export type TelemetryEvent = z.infer<typeof TelemetryEventSchema>;

export const MAX_INGEST_BATCH_EVENTS = 50;
export const MAX_INGEST_PAYLOAD_BYTES = 32 * 1024;

export const IngestBatchSchema = z.object({
  siteId: z.string().uuid().optional(),
  events: z.array(TelemetryEventSchema).min(1).max(MAX_INGEST_BATCH_EVENTS),
});
export type IngestBatch = z.infer<typeof IngestBatchSchema>;

export const EngineMetricSummarySchema = z.object({
  engine: z.string().min(1),
  operator: z.string().min(1),
  verifiedCrawls: z.number().int().nonnegative(),
  spoofedAttempts: z.number().int().nonnegative(),
  humanReferrals: z.number().int().nonnegative(),
  darkAiEstimated: z.number().int().nonnegative(),
  avgStatus: z.number().int().min(100).max(599),
  attributedRevenueUsd: z.number().nonnegative(),
});
export type EngineMetricSummary = z.infer<typeof EngineMetricSummarySchema>;

export const MetricsResponseSchema = z.object({
  siteId: z.string().min(1),
  range: z.enum(['24h', '7d', '30d', '90d']),
  totalBotHits: z.number().int().nonnegative(),
  verifiedPct: z.number().min(0).max(100),
  spoofedHits: z.number().int().nonnegative(),
  humanAiReferrals: z.number().int().nonnegative(),
  crawlToReferRatio: z.number().nonnegative().nullable(),
  byEngine: z.array(EngineMetricSummarySchema),
  generatedAt: z.string(),
});
export type MetricsResponse = z.infer<typeof MetricsResponseSchema>;

export const ApiErrorSchema = z.object({
  error: z.string().min(1),
  code: z.string().optional(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;
