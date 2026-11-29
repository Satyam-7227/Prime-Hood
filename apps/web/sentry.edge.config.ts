// Sentry Edge Runtime initialization (middleware, edge routes)
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: 0.05,
  debug: false,
  enabled: !!process.env.SENTRY_DSN,
});
