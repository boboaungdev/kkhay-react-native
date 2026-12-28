import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { KkhayApiClient, KkhayApiError } from "../src/client.js";
import QRCode from "qrcode";

describe("KkhayApiClient for React Native", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("should initialize with API key and default baseUrl", () => {
    const client = new KkhayApiClient("test_pk_123");
    expect(client).toBeDefined();
    expect(client.apiKey).toBe("test_pk_123");
    expect(client.baseUrl).toBe("https://api.kkhay.com");
  });

  it("should strip trailing slashes in baseUrl", () => {
    const client = new KkhayApiClient("test_pk_123", "https://api.kkhay.com/");
    expect(client.baseUrl).toBe("https://api.kkhay.com");
  });

  it("should create invoice calling /v1/gateway/invoices", async () => {
    const mockResponse = {
      ok: true,
      invoice: {
        id: "inv_123",
        gatewayId: "gw_456",
        amount: 25.5,
        currency: "USD",
        status: "WAITING",
        hostedUrl: "https://kkhay.com/gateway/invoice/inv_123",
        checkoutUrl: "https://kkhay.com/gateway/invoice/inv_123",
        createdAt: "2026-10-26T00:00:00Z",
      },
    };

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const client = new KkhayApiClient("test_pk_secret");
    const result = await client.createInvoice({
      amount: 25.5,
      currency: "USD",
      title: "Test Order",
      payNetwork: "BASE",
      payToken: "usdc",
      customerName: "Alice",
      customerEmail: "alice@example.com",
      ipnCallbackUrl: "https://example.com/webhook",
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.kkhay.com/v1/gateway/invoices");
    expect(options.method).toBe("POST");
    expect(options.headers).toMatchObject({
      Accept: "application/json",
      "Content-Type": "application/json",
      "x-api-key": "test_pk_secret",
      "User-Agent": "@kkhay/react-native/1.0.5",
    });

    const parsedBody = JSON.parse(String(options.body)) as Record<string, unknown>;
    expect(parsedBody.amount).toBe(25.5);
    expect(parsedBody.currency).toBe("USD");
    expect(parsedBody.payNetwork).toBe("base");
    expect(parsedBody.payToken).toBe("USDC");
    expect(parsedBody.customerName).toBe("Alice");
    expect(parsedBody.customerEmail).toBe("alice@example.com");
    expect(parsedBody.ipnCallbackUrl).toBe("https://example.com/webhook");

    expect(result.id).toBe("inv_123");
    expect(result.gatewayId).toBe("gw_456");
    expect(result.status).toBe("WAITING");
    expect(result.hostedUrl).toBe("https://kkhay.com/gateway/invoice/inv_123");
    expect(result.checkoutUrl).toBe("https://kkhay.com/gateway/invoice/inv_123");
  });

  it("should get invoice calling /v1/gateway/invoices/:id", async () => {
    const mockResponse = {
      ok: true,
      data: {
        id: "inv_789",
        gateway_id: "gw_999",
        priceAmount: 50,
        priceCurrency: "USDT",
        status: "PAID",
        hostedUrl: "https://kkhay.com/gateway/invoice/inv_789",
        createdAt: "2026-10-26T00:00:00Z",
      },
    };

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const client = new KkhayApiClient("test_pk_secret");
    const result = await client.getInvoice("inv_789");

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.kkhay.com/v1/gateway/invoices/inv_789");
    expect(options.method).toBe("GET");
    expect(result.id).toBe("inv_789");
    expect(result.gatewayId).toBe("gw_999");
    expect(result.status).toBe("PAID");
    expect(result.amount).toBe(50);
    expect(result.currency).toBe("USDT");
    expect(result.checkoutUrl).toBe("https://kkhay.com/gateway/invoice/inv_789");
  });

  it("should perform health check calling /health", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: "ok" }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const client = new KkhayApiClient("test_pk_secret");
    const result = await client.checkHealth();

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.kkhay.com/health");
    expect(result.status).toBe("ok");
  });

  it("should compute QR code modules for vector rendering", () => {
    const qr = QRCode.create("https://kkhay.com/pay/inv_123", { errorCorrectionLevel: "H" });
    expect(qr.modules.size).toBeGreaterThan(20);
  });

  it("should throw KkhayApiError with retryAfter on HTTP 429", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      headers: new Headers({ "retry-after": "25" }),
      json: async () => ({ message: "Too many requests", retryAfter: 25 }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const client = new KkhayApiClient("test_pk_secret");
    await expect(client.getInvoice("inv_429")).rejects.toMatchObject({
      name: "KkhayApiError",
      status: 429,
      retryAfter: 25,
    });
    try {
      await client.getInvoice("inv_429");
    } catch (err) {
      expect(err).toBeInstanceOf(KkhayApiError);
    }
  });
});
