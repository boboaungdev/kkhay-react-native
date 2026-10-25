/**
 * @fileoverview Lightweight API client for @kkhay/react-native
 * @license MIT
 */

import type { CreateInvoiceOptions, InvoiceData } from "./types/index.js";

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
      payNetwork: options.payNetwork,
      payToken: options.payToken,
      title: options.title || "Mobile Checkout",
      description: options.description,
      customer: options.customer,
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
        "User-Agent": "@kkhay/react-native/1.0.4",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || data?.error || `Failed to create invoice (${res.status})`);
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
        "User-Agent": "@kkhay/react-native/1.0.4",
      },
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || data?.error || `Failed to fetch invoice (${res.status})`);
    }

    const raw = data.invoice || data.data || data;
    return normalizeInvoice(raw);
  }

  public async checkHealth(): Promise<{ status: string }> {
    const res = await fetch(this.buildUrl("/health"), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "@kkhay/react-native/1.0.4",
      },
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || data?.error || `Health check failed (${res.status})`);
    }

    return (data.data || data) as { status: string };
  }
}
