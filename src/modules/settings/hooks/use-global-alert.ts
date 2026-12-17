"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { useCallback, useEffect, useState } from "react";

const ALERT_VISIBLE_MS = KAKIOKI_CONFIG.ui.toastDuration;
const ALERT_CLEANUP_MS = KAKIOKI_CONFIG.ui.alertCleanupDurationMs;

export type TimedAlert = {
  error: string | null;
  success: boolean;
  visible: boolean;
  showError: (message: string) => void;
  showSuccess: () => void;
  reset: () => void;
};

export function useTimedAlert(): TimedAlert {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!visible) {
      return;
    }

    const timer = window.setTimeout(() => {
      setVisible(false);
    }, ALERT_VISIBLE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [visible]);

  useEffect(() => {
    if (visible || (!error && !success)) {
      return;
    }

    const cleanupTimer = window.setTimeout(() => {
      setError(null);
      setSuccess(false);
    }, ALERT_CLEANUP_MS);

    return () => {
      window.clearTimeout(cleanupTimer);
    };
  }, [visible, error, success]);

  const showError = useCallback((message: string) => {
    setError(message);
    setSuccess(false);
    setVisible(true);
  }, []);

  const showSuccess = useCallback(() => {
    setSuccess(true);
    setError(null);
    setVisible(true);
  }, []);

  const reset = useCallback(() => {
    setError(null);
    setSuccess(false);
    setVisible(false);
  }, []);

  return { error, success, visible, showError, showSuccess, reset };
}
