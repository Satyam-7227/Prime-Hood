// Sentry server-side initialization
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  debug: false,
  enabled: !!process.env.SENTRY_DSN,
  // Add structured context to all server errors
  beforeSend(event) {
    // Strip any PII from error context
    if (event.user) {
      delete event.user.ip_address;
      delete event.user.email; // Log user ID only, not email
    }
    return event;
  },
});
