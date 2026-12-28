/**
 * @fileoverview Lightweight API client for @kkhay/react-native
 * @license MIT
 */

import type { CreateInvoiceOptions, InvoiceData } from "./types/index.js";

/**
 * Structured API error returned by K Khay Gateway endpoints.
 */
export class KkhayApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly retryAfter?: number;

  constructor(status: number, message: string, code?: string, retryAfter?: number) {
    super(message);
    this.name = "KkhayApiError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
    Object.setPrototypeOf(this, KkhayApiError.prototype);
  }
}

function buildApiError(res: Response, data: Record<string, unknown>, fallback: string): KkhayApiError {
  const message =
    (typeof data?.message === "string" ? data.message : undefined) ||
    (typeof data?.error === "string" ? data.error : undefined) ||
    `${fallback} (${res.status})`;
  const code = typeof data?.code === "string" ? data.code : undefined;
  let retryAfter: number | undefined;
  if (res.status === 429) {
    const headerVal = res.headers?.get?.("retry-after");
    const parsedHeader = headerVal ? Number(headerVal) : NaN;
    if (Number.isFinite(parsedHeader) && parsedHeader > 0) {
      retryAfter = parsedHeader;
    } else if (typeof data?.retryAfter === "number" && data.retryAfter > 0) {
      retryAfter = data.retryAfter;
    }
  }
  return new KkhayApiError(res.status, message, code, retryAfter);
}

function normalizeInvoice(raw: unknown): InvoiceData {
  const inv = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const hostedUrl = typeof inv.hostedUrl === "string" ? inv.hostedUrl : (typeof inv.checkoutUrl === "string" ? inv.checkoutUrl : undefined);
  const checkoutUrl = hostedUrl || "https://kkhay.com/pay";
  const amount = Number(inv.amount ?? inv.priceAmount ?? 0);
  const currency = String(inv.currency ?? inv.priceCurrency ?? "USD").toUpperCase();

  return {
    ...inv,
    id: String(inv.id || ""),
    gatewayId: (inv.gatewayId || inv.gateway_id) ? String(inv.gatewayId || inv.gateway_id) : undefined,
    gateway_id: (inv.gateway_id || inv.gatewayId) ? String(inv.gateway_id || inv.gatewayId) : undefined,
    orderId: inv.orderId ? String(inv.orderId) : undefined,
    amount,
    currency,
    priceAmount: inv.priceAmount !== undefined ? Number(inv.priceAmount) : amount,
    priceCurrency: inv.priceCurrency !== undefined ? String(inv.priceCurrency).toUpperCase() : currency,
    payAmount: inv.payAmount !== undefined ? String(inv.payAmount) : undefined,
    payToken: inv.payToken !== undefined ? String(inv.payToken) : undefined,
    payNetwork: inv.payNetwork !== undefined ? String(inv.payNetwork) : undefined,
    status: (inv.status as InvoiceData["status"]) || "WAITING",
    checkoutUrl,
    hostedUrl,
    depositAddress: typeof inv.depositAddress === "string" ? inv.depositAddress : undefined,
    network: typeof inv.network === "string" ? inv.network : (typeof inv.payNetwork === "string" ? inv.payNetwork : undefined),
    amountPaid: inv.amountPaid !== undefined ? Number(inv.amountPaid) : undefined,
    txHash: typeof inv.txHash === "string" ? inv.txHash : undefined,
    createdAt: typeof inv.createdAt === "string" ? inv.createdAt : new Date().toISOString(),
    expiresAt: typeof inv.expiresAt === "string" ? inv.expiresAt : undefined,
  };
}

export class KkhayApiClient {
  readonly apiKey: string;
  readonly baseUrl: string;

  constructor(apiKey: string, baseUrl: string = "https://api.kkhay.com") {
    this.apiKey = apiKey.trim();
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  private buildUrl(path: string): string {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    if (this.baseUrl.endsWith("/api") || this.baseUrl.includes("api.")) {
      return `${this.baseUrl}${cleanPath}`;
    }
    return `${this.baseUrl}/api${cleanPath}`;
  }

  public async createInvoice(options: CreateInvoiceOptions): Promise<InvoiceData> {
    const payload = {
      orderId: options.orderId || `rn_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      amount: options.amount ?? options.priceAmount,
      currency: (options.currency || options.priceCurrency || "USD").toUpperCase(),
      priceAmount: options.priceAmount ?? options.amount,
      priceCurrency: (options.priceCurrency || options.currency || "USD").toUpperCase(),
      payNetwork: options.payNetwork ? options.payNetwork.toLowerCase() : undefined,
      payToken: options.payToken ? options.payToken.toUpperCase() : undefined,
      title: options.title || "Mobile Checkout",
      description: options.description,
      customerName: options.customerName || options.customer?.name,
      customerEmail: options.customerEmail || options.customer?.email,
      customer: options.customer,
      ipnCallbackUrl: options.ipnCallbackUrl,
      metadata: {
        source: "react-native-sdk",
        ...options.metadata,
      },
      returnUrl: options.returnUrl || options.redirectUrl,
      redirectUrl: options.redirectUrl || options.returnUrl,
      cancelUrl: options.cancelUrl,
    };

    const res = await fetch(this.buildUrl("/v1/gateway/invoices"), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "User-Agent": "@kkhay/react-native/1.0.5",
      },
      body: JSON.stringify(payload),
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      throw buildApiError(res, data, "Failed to create invoice");
    }

    const raw = data.invoice || data.data || data;
    return normalizeInvoice(raw);
  }

  public async getInvoice(id: string): Promise<InvoiceData> {
    const res = await fetch(this.buildUrl(`/v1/gateway/invoices/${encodeURIComponent(id.trim())}`), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "x-api-key": this.apiKey,
        "User-Agent": "@kkhay/react-native/1.0.5",
      },
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      throw buildApiError(res, data, "Failed to fetch invoice");
    }

    const raw = data.invoice || data.data || data;
    return normalizeInvoice(raw);
  }

  public async checkHealth(): Promise<{ status: string }> {
    const res = await fetch(this.buildUrl("/health"), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "@kkhay/react-native/1.0.5",
      },
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      throw buildApiError(res, data, "Health check failed");
    }

    return (data.data || data) as { status: string };
  }
}
