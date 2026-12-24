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
  ts: z.string(),
  path: z.string().startsWith('/'),
  method: z.enum(['GET', 'HEAD', 'POST']),
  status: z.number().int().min(100).max(599),
  userAgent: z.string().max(512),
  referer: z.string().max(1024).optional(),
  ipHashDaily: z.string().min(16).max(128),
  signatureAgent: z.string().max(512).optional(),
  latencyMs: z.number().nonnegative(),
  bytes: z.number().int().nonnegative(),
});
export type TelemetryEvent = z.infer<typeof TelemetryEventSchema>;
