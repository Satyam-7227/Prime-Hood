// Sentry client-side initialization
// This file is auto-loaded by @sentry/nextjs for browser errors

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN ?? process.env.SENTRY_DSN,
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  debug: false,
  // Do not send errors from localhost
  enabled: process.env.NODE_ENV === "production",
  // Sanitize sensitive data before sending
  beforeSend(event) {
    // Remove any headers that might contain auth tokens
    if (event.request?.headers) {
      delete event.request.headers["Authorization"];
      delete event.request.headers["Cookie"];
    }
    return event;
  },
});
