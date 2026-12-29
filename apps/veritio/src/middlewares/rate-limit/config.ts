/**
 * Rate limit configurations by tier.
 * Early stage limits - generous to support growth.
 */

import type { RateLimitTier, RateLimitConfig } from './types'

export const RATE_LIMIT_CONFIG: Record<RateLimitTier, RateLimitConfig> = {
  // Public REST API (/api/v1), keyed per credential rather than per IP so one
  // noisy integration cannot exhaust a whole office's shared address.
  'api-read': {
    points: 600, // 600 requests per minute
    duration: 60,
    blockDuration: 0, // capacity frees up as the window rolls; no punitive block
  },

  'api-write': {
    points: 120, // 120 requests per minute
    duration: 60,
    blockDuration: 0,
  },

  // Exports, insight reports, full results reads: expensive server-side and
  // rarely wanted in bulk.
  'api-heavy': {
    points: 20, // 20 requests per minute
    duration: 60,
    blockDuration: 0,
  },

  // Authenticated users - read operations
  'authenticated-read': {
    points: 300, // 300 requests per minute
    duration: 60,
    blockDuration: 60, // 1 minute block
  },

  // Authenticated users - mutations (create, update, delete)
  'authenticated-mutation': {
    points: 60, // 60 requests per minute
    duration: 60,
    blockDuration: 120, // 2 minute block
  },

  // Authenticated users - heavy operations (PDF, analysis, transcription)
  'authenticated-heavy': {
    points: 10, // 10 requests per minute
    duration: 60,
    blockDuration: 300, // 5 minute block
  },

  // Participants - read operations (fetching study data)
  'participant-read': {
    points: 120, // 120 requests per minute
    duration: 60,
    blockDuration: 60,
  },

  // Participants - mutations (submitting responses)
  'participant-mutation': {
    points: 30, // 30 requests per minute
    duration: 60,
    blockDuration: 120,
  },

  // Public endpoints - read operations (get study by share code)
  'public-read': {
    points: 60, // 60 requests per minute per IP
    duration: 60,
    blockDuration: 60,
  },

  // Public endpoints - mutations (create participant)
  'public-mutation': {
    points: 20, // 20 requests per minute per IP
    duration: 60,
    blockDuration: 120,
  },

  // Password-protected public results: keep the IP budget tight to slow a
  // single attacker, while the token budget stops distributed guessing.
  'public-results-password-ip': {
    points: 10,
    duration: 15 * 60,
    blockDuration: 15 * 60,
  },

  'public-results-password-token': {
    points: 25,
    duration: 15 * 60,
    blockDuration: 15 * 60,
  },

  // AI follow-up quotas use one point per estimated 100 model tokens. They are
  // consumed only when a request reaches the paid provider.
  // ~7 points per call with study context, so 400 covers two probes on each
  // of ~25 questions for one participant in an hour.
  'ai-followup-participant': {
    points: 400,
    duration: 60 * 60,
    blockDuration: 60 * 60,
  },

  'ai-followup-study': {
    points: 3000,
    duration: 60 * 60,
    blockDuration: 15 * 60,
  },

  'ai-followup-organization': {
    points: 12000,
    duration: 60 * 60,
    blockDuration: 15 * 60,
  },

  // AI interviews: new interviews from one address. High, because a whole
  // classroom or office can share one.
  'interview-start-ip': {
    points: 200, // 200 per hour
    duration: 60 * 60,
    blockDuration: 0,
  },

  'interview-start-study': {
    points: 500, // 500 per day
    duration: 24 * 60 * 60,
    blockDuration: 0,
  },

  // Answers and button presses in one interview.
  'interview-step': {
    points: 40, // 40 per minute
    duration: 60,
    blockDuration: 0,
  },

  // One and the same step, sent again. Only one of them is taken, but each asks
  // the AI model. A bad connection needs three.
  'interview-same-step': {
    points: 5, // 5 per minute
    duration: 60,
    blockDuration: 0,
  },

  // What the AI model may read and write for one study, in tokens. Enough for
  // hundreds of interviews. A script with the link would use it up instead of
  // running up our bill.
  'interview-ai-study': {
    points: 25_000_000, // 25 million per day
    duration: 24 * 60 * 60,
    blockDuration: 0,
  },

  // Once that is used up, the AI model is only asked whether someone may need
  // help. A short question, so this is enough for thousands of answers.
  'interview-ai-safety': {
    points: 5_000_000, // 5 million per day
    duration: 24 * 60 * 60,
    blockDuration: 0,
  },

  // A researcher trying their own interview.
  'interview-test': {
    points: 50, // 50 per day
    duration: 24 * 60 * 60,
    blockDuration: 0,
  },

  // Interview guides written by the AI.
  'interview-draft': {
    points: 30, // 30 per hour
    duration: 60 * 60,
    blockDuration: 0,
  },

  // Global limit - overall cap per IP regardless of auth status
  'global': {
    points: 600, // 600 requests per minute per IP
    duration: 60,
    blockDuration: 60,
  },

  // Outbound notification email - per-study cap to avoid inbox spam / provider abuse
  'email': {
    points: 10, // 10 emails per hour per study
    duration: 3600,
    blockDuration: 0, // no extra block: capacity frees up as the window rolls
  },
}
