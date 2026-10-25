/**
 * @fileoverview Headless payment hook for @kkhay/react-native
 * @license MIT
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useKkhay } from "../components/KkhayProvider.js";
import type { CreateInvoiceOptions, InvoiceData, PaymentStatus } from "../types/index.js";

export interface UseKkhayPaymentOptions {
  pollingInterval?: number;
  onSuccess?: (invoice: InvoiceData) => void;
  onError?: (error: Error) => void;
}

export function useKkhayPayment(options: UseKkhayPaymentOptions = {}) {
  const { createInvoice: apiCreate, getInvoice: apiGet } = useKkhay();
  const [status, setStatus] = useState<PaymentStatus>("idle");
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [timeLeft, setTimeLeft] = useState<string>("15:00");

  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollingInterval = options.pollingInterval || 3000;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, []);

  const checkStatus = useCallback(async () => {
    if (!invoice?.id) return;
    try {
      const updated = await apiGet(invoice.id);
      const rawStatus = (updated.status || "").toString();
      const upper = rawStatus.toUpperCase();
      const lower = rawStatus.toLowerCase();

      setInvoice(updated);

      if (upper === "PAID" || lower === "paid" || lower === "confirmed") {
        setStatus("paid");
        if (pollingRef.current) clearInterval(pollingRef.current);
        if (countdownRef.current) clearInterval(countdownRef.current);
        options.onSuccess?.(updated);
      } else if (
        upper === "EXPIRED" ||
        lower === "expired" ||
        upper === "CANCELED" ||
        lower === "cancelled" ||
        lower === "canceled"
      ) {
        setStatus("expired");
        if (pollingRef.current) clearInterval(pollingRef.current);
      } else if (lower === "partial") {
        setStatus("partial");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn("K Khay status poll error:", message);
    }
  }, [invoice?.id, apiGet, options]);

  // Polling loop
  useEffect(() => {
    if (status === "pending" || status === "confirming") {
      pollingRef.current = setInterval(checkStatus, pollingInterval);
      return () => {
        if (pollingRef.current) clearInterval(pollingRef.current);
      };
    }
  }, [status, pollingInterval, checkStatus]);

  // Expiry countdown timer
  useEffect(() => {
    if (!invoice) return;

    const expiresAt = invoice.expiresAt
      ? new Date(invoice.expiresAt).getTime()
      : new Date(invoice.createdAt || Date.now()).getTime() + 15 * 60 * 1000;

    const formatDiff = (diff: number) => {
      const m = Math.floor(diff / 60)
        .toString()
        .padStart(2, "0");
      const s = (diff % 60).toString().padStart(2, "0");
      return `${m}:${s}`;
    };

    const initialDiff = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
    setTimeLeft(formatDiff(initialDiff));

    const interval = setInterval(() => {
      const diff = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      setTimeLeft(formatDiff(diff));
      if (diff <= 0) {
        setStatus("expired");
        clearInterval(interval);
      }
    }, 1000);

    countdownRef.current = interval;

    return () => {
      clearInterval(interval);
    };
  }, [invoice]);

  const startPayment = useCallback(
    async (createOptions: CreateInvoiceOptions): Promise<InvoiceData> => {
      setStatus("creating");
      setError(null);

      try {
        const inv = await apiCreate(createOptions);
        setInvoice(inv);
        setStatus("pending");
        return inv;
      } catch (err: unknown) {
        const errorObj = err instanceof Error ? err : new Error(String(err));
        setError(errorObj);
        setStatus("failed");
        options.onError?.(errorObj);
        throw errorObj;
      }
    },
    [apiCreate, options]
  );

  const reset = useCallback(() => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    setStatus("idle");
    setInvoice(null);
    setError(null);
    setTimeLeft("15:00");
  }, []);

  return {
    status,
    invoice,
    error,
    timeLeft,
    isPaid: status === "paid",
    isExpired: status === "expired",
    isLoading: status === "creating",
    startPayment,
    checkStatus,
    reset,
  };
}
