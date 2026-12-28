# @kkhay/react-native

[![npm version](https://img.shields.io/npm/v/@kkhay/react-native.svg?style=flat-square&color=10b981)](https://www.npmjs.com/package/@kkhay/react-native)
[![npm downloads](https://img.shields.io/npm/dm/@kkhay/react-native.svg?style=flat-square&color=6366f1)](https://www.npmjs.com/package/@kkhay/react-native)
[![license](https://img.shields.io/npm/l/@kkhay/react-native.svg?style=flat-square)](./LICENSE)
[![CI Status](https://img.shields.io/github/actions/workflow/status/boboaungdev/kkhay-react-native/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/boboaungdev/kkhay-react-native/actions)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg?style=flat-square)](https://www.typescriptlang.org/)
[![Expo](https://img.shields.io/badge/Expo-Compatible-black?style=flat-square&logo=expo)](https://expo.dev)

Official React Native & Expo mobile payment gateway SDK for **K Khay Gateway** — the sovereign cryptocurrency payment gateway. Accept **USDT, USDC, BTC, ETH, SOL, TON, BNB, TRX, DOGE, XRP, LTC** natively on iOS and Android across 190+ blockchain networks with instant mobile wallet deep linking.

---

## ⚡ Highlights

- 📱 **Expo & Bare React Native**: 100% compatible with Expo Go and Bare React Native CLI. Zero native C++/CocoaPods compilation required.
- 🌐 **190+ Blockchain Networks**: Native support for EVM (BNB Chain, Polygon, Arbitrum, Base, Ethereum), Solana, TON, Tron, Bitcoin, XRPL, Dogecoin, and Litecoin.
- 🎨 **Modern SaaS / Native Design**: Sleek dark, light, and system-adaptive checkout bottom sheets and buttons.
- 📐 **Vector SVG QR Code**: Pure SVG QR code powered by `react-native-svg` with mathematically excavated center emblem. Razor-sharp on Retina and high-DPI Android screens.
- 🔗 **One-Tap Wallet Deep Linking**: Automatically detects and opens MetaMask, Trust Wallet, Phantom, Coinbase Wallet, or Rainbow.
- 🔄 **Reactive Headless Hook**: `useKkhayPayment` handles automatic status polling, countdown timer, and state transitions.
- 🛡️ **End-to-End TypeScript**: Complete type definitions for invoices, multi-chain configurations, and callbacks.

---

## 📦 Installation

```bash
# Expo
npx expo install @kkhay/react-native react-native-svg

# npm
npm install @kkhay/react-native react-native-svg

# yarn
yarn add @kkhay/react-native react-native-svg

# pnpm
pnpm add @kkhay/react-native react-native-svg
```

> **Note:** `react-native-svg` is a peer dependency for high-resolution vector QR code rendering. In Expo projects, `npx expo install react-native-svg` ensures the matched version is installed.

---

## 🚀 Quick Start

### 1. Wrap your app with `KkhayProvider`

```tsx
import React from "react";
import { SafeAreaView, View, Text } from "react-native";
import { KkhayProvider, KkhayPayButton } from "@kkhay/react-native";

export default function App() {
  return (
    <KkhayProvider
      apiKey="your_publishable_api_key"
      theme="system" // "dark" | "light" | "system"
    >
      <SafeAreaView style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text style={{ fontSize: 20, marginBottom: 20 }}>Order Total: $49.00 USD</Text>

        <KkhayPayButton
          amount={49.0}
          currency="USD"
          title="Pro Plan Subscription"
          onSuccess={(invoice) => {
            console.log("Payment confirmed!", invoice.txHash);
          }}
          onError={(error) => {
            console.error("Payment failed or cancelled", error);
          }}
        />
      </SafeAreaView>
    </KkhayProvider>
  );
}
```

---

## 🛠️ Usage Patterns

### Pattern A: Direct Checkout Modal (`KkhayModal`)

Use `KkhayModal` if you create invoices on your backend server and want to present the mobile checkout sheet:

```tsx
import React, { useState } from "react";
import { View, Button } from "react-native";
import { KkhayModal, InvoiceData } from "@kkhay/react-native";

export function CheckoutScreen() {
  const [isOpen, setIsOpen] = useState(false);
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);

  const startCheckout = async () => {
    // Fetch invoice from your secure backend API
    const res = await fetch("https://api.yourstore.com/create-kkhay-invoice", {
      method: "POST",
      body: JSON.stringify({ amount: 99.0, currency: "USD" }),
    });
    const data = await res.json();
    setInvoice(data.invoice);
    setIsOpen(true);
  };

  return (
    <View>
      <Button title="Pay with Crypto" onPress={startCheckout} />

      <KkhayModal
        isOpen={isOpen}
        invoice={invoice}
        theme="dark"
        onClose={() => setIsOpen(false)}
        onSuccess={(completedInvoice) => {
          setIsOpen(false);
          alert(`Paid! Tx: ${completedInvoice.txHash}`);
        }}
      />
    </View>
  );
}
```

---

### Pattern B: Headless Hook (`useKkhayPayment`)

Build completely custom payment experiences using the headless hook:

```tsx
import React from "react";
import { View, Text, Button, Linking } from "react-native";
import { useKkhayPayment, KkhayQRCode } from "@kkhay/react-native";

export function CustomPaymentView() {
  const { status, invoice, timeLeft, isPaid, isExpired, startPayment } = useKkhayPayment({
    onSuccess: (data) => console.log("Payment confirmed:", data.txHash),
  });

  if (!invoice) {
    return (
      <Button
        title="Generate Invoice ($25 USD)"
        onPress={() => startPayment({ amount: 25, currency: "USD", title: "Mobile Top-up" })}
      />
    );
  }

  return (
    <View style={{ alignItems: "center", padding: 24 }}>
      <Text style={{ fontSize: 18, fontWeight: "bold" }}>
        Pay ${invoice.amount} {invoice.currency}
      </Text>

      {/* Pure SVG QR Code */}
      <View style={{ marginVertical: 20 }}>
        <KkhayQRCode value={invoice.hostedUrl || invoice.checkoutUrl} size={200} />
      </View>

      <Text>Expires in: {timeLeft}</Text>
      <Text>Status: {status}</Text>

      {/* Deep Link to Wallet */}
      <Button
        title="Open Mobile Wallet"
        onPress={() => Linking.openURL(invoice.hostedUrl || invoice.checkoutUrl)}
      />
    </View>
  );
}
```

---

### Pattern C: Vector QR Code Component (`KkhayQRCode`)

Render standalone SVG vector QR codes with high-contrast borders and excavated center branding:

```tsx
import React from "react";
import { View } from "react-native";
import { KkhayQRCode } from "@kkhay/react-native";

export function WalletQR({ address }: { address: string }) {
  return (
    <View style={{ padding: 16, backgroundColor: "#09090b", borderRadius: 16 }}>
      <KkhayQRCode
        value={address}
        size={240}
        centerLogo={true}
      />
    </View>
  );
}
```

---

## ⚙️ Component Props

### `<KkhayPayButton />`

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `amount` | `number` | **Required** | Fiat or crypto payment amount. |
| `currency` | `string` | `'USD'` | Invoice currency code (USD, EUR, GBP, MMK, THB, etc.). |
| `title` | `string` | `undefined` | Optional purchase title. |
| `description` | `string` | `undefined` | Optional purchase description. |
| `orderId` | `string` | `undefined` | Custom order reference ID. |
| `customer` | `CustomerInfo` | `undefined` | Customer name and email. |
| `variant` | `'default' \| 'outline' \| 'ghost'` | `'default'` | Visual button styling. |
| `size` | `'sm' \| 'default' \| 'lg'` | `'default'` | Button sizing. |
| `label` | `string` | `undefined` | Custom button label text. |
| `onSuccess` | `(invoice: InvoiceData) => void` | `undefined` | Callback fired on payment confirmation. |
| `onError` | `(err: Error) => void` | `undefined` | Callback fired on error or expiration. |

---

### `<KkhayModal />`

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `isOpen` | `boolean` | **Required** | Controls visibility of the modal bottom sheet. |
| `onClose` | `() => void` | **Required** | Callback when user dismisses the modal. |
| `invoice` | `InvoiceData \| null` | `null` | Pre-existing invoice, or null to generate one. |
| `invoiceOptions` | `CreateInvoiceOptions` | `undefined` | Parameters for generating invoice on open. |
| `onSuccess` | `(invoice: InvoiceData) => void` | `undefined` | Callback on confirmed payment. |
| `onError` | `(error: Error) => void` | `undefined` | Callback on error or expiration. |
| `theme` | `'dark' \| 'light' \| 'system'` | `'system'` | Visual theme override. |

---

### `<KkhayQRCode />`

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `value` | `string` | **Required** | Crypto address or checkout payment URI. |
| `size` | `number` | `200` | Width and height in points. |
| `centerLogo` | `boolean` | `true` | Whether to render the excavated center emblem. |

---

## 🌐 Supported Cryptocurrencies & Networks

Default network/token: **`base` / `USDC`**. EVM chains (185+) support native coins + ERC-20/BEP-20 tokens (`USDC`, `USDT`, etc.). Non-EVM chains (**Solana, TON, Tron, Bitcoin, XRPL, Dogecoin, Litecoin, Bitcoin Cash**) accept **native coins only**.

| Ecosystem | Networks | Supported Assets |
| :--- | :--- | :--- |
| **Base (Default)** | Base Mainnet, Base Sepolia | USDC, ETH, and Base tokens |
| **BNB Smart Chain** | BSC Mainnet, BSC Testnet | USDT, USDC, BNB, and BEP-20 tokens |
| **Polygon** | Polygon PoS, Amoy Testnet | USDT, USDC, POL, and ERC-20 tokens |
| **Arbitrum** | Arbitrum One, Nova, Sepolia | USDT, USDC, ETH, ARB |
| **Ethereum** | Ethereum Mainnet, Sepolia | USDT, USDC, ETH, and ERC-20 tokens |
| **Solana** | Solana Mainnet, Devnet | SOL (native only) |
| **TON** | TON Mainnet, Testnet | TON (native only) |
| **Tron** | Tron Mainnet, Shasta | TRX (native only) |
| **Bitcoin** | Bitcoin Mainnet, Testnet | BTC (native only) |
| **XRPL** | XRP Ledger Mainnet, Testnet | XRP (native only) |
| **Dogecoin** | Dogecoin Mainnet | DOGE (native only) |
| **Litecoin** | Litecoin Mainnet | LTC (native only) |

---

## 🔒 Security & Architecture

1. **Sovereign Non-Custodial Architecture**: K Khay never holds private keys. Funds settle directly into your gateway settlement wallet.
2. **Publishable API Keys**: Use your **Publishable API Key** in mobile client applications. Keep Secret API Keys strictly on your backend servers.
3. **Idempotency**: All invoice creations use deterministic reference IDs to prevent duplicate payments.

---

## 📄 License

MIT © [K Khay](https://kkhay.com)
