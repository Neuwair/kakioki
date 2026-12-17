import * as Sentry from "@sentry/nextjs";
import { KAKIOKI_CONFIG } from "./src/config/kakioki-config";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN,
  tracesSampleRate: KAKIOKI_CONFIG.sentry.tracesSampleRate,
  debug: false
});
