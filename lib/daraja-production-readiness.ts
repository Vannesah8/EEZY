import "server-only";

/**
 * Pure, non-routable production evidence checker. NOT a Daraja API client,
 * NOT proof of source authentication, and NOT a settlement or renewal action.
 * The evidence adapter must first retrieve the merchant record independently
 * using an authenticated provider channel. Never construct it from a callback,
 * customer-submitted receipt number, or an STK status response alone.
 */
type LiveIntent = Readonly<{
  environment: "production";
  provider: "daraja";
  purpose: "platform_subscription";
  intentId: string;
  businessId: string;
  checkoutId: string;
  merchantRequestId: string;
  accountReference: string;
  receivingTill: string;
  amountKes: 200 | 500;
  currency: "KES";
}>;

type VerifiedMerchantEvidence = Readonly<{
  /** Actual authenticated merchant settlement record, not a label on untrusted input. */
  environment: "production";
  provider: "daraja";
  status: "settled" | "reversed" | "pending" | "unknown";
  checkoutId: string;
  merchantRequestId: string;
  accountReference: string;
  receivingTill: string;
  amountKes: number;
  currency: "KES";
  receipt: string;
}>;

export type Assessment =
  | { state: "awaiting_query" }
  | { state: "awaiting_merchant_evidence" }
  | { state: "cancelled" }
  | { state: "review"; reason: "invalid_intent" | "query_mismatch" | "unknown_query_result" | "conflicting_evidence" | "merchant_mismatch" }
  | { state: "candidate"; intentId: string; businessId: string; receipt: string; amountKes: 200 | 500; currency: "KES"; idempotencyKey: string };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const providerId = /^[A-Za-z0-9_-]{1,128}$/;
const reference = /^[A-Za-z0-9]{1,12}$/;
const till = /^[0-9]{5,7}$/;
const receipt = /^[A-Z0-9]{8,20}$/;
const matches = (value: unknown, pattern: RegExp): value is string => typeof value === "string" && pattern.test(value);
const code = (value: unknown, expected: string) => value === expected || (typeof value === "number" && Number.isInteger(value) && String(value) === expected);

export function assessLiveSettlement(
  intent: LiveIntent,
  query: Readonly<Record<string, unknown>> | null,
  merchant: VerifiedMerchantEvidence | null
): Assessment {
  if (intent.environment !== "production" || intent.provider !== "daraja" ||
      intent.purpose !== "platform_subscription" || !matches(intent.intentId,uuid) ||
      !matches(intent.businessId,uuid) || !matches(intent.checkoutId,providerId) ||
      !matches(intent.merchantRequestId,providerId) || !matches(intent.accountReference,reference) ||
      !matches(intent.receivingTill,till) || intent.receivingTill === "174379" ||
      ![200, 500].includes(intent.amountKes) || intent.currency !== "KES") {
    return {state:"review",reason:"invalid_intent"};
  }
  if (!query) return {state:"awaiting_query"};
  if (!code(query.ResponseCode,"0") || query.CheckoutRequestID !== intent.checkoutId ||
      query.MerchantRequestID !== intent.merchantRequestId) {
    return {state:"review",reason:"query_mismatch"};
  }
  if (code(query.ResultCode,"1032")) {
    return merchant ? {state:"review",reason:"conflicting_evidence"} : {state:"cancelled"};
  }
  if (!code(query.ResultCode,"0")) return {state:"review",reason:"unknown_query_result"};
  if (!merchant) return {state:"awaiting_merchant_evidence"};
  if (merchant.status !== "settled") return {state:"review",reason:"conflicting_evidence"};
  if (merchant.environment !== "production" || merchant.provider !== "daraja" ||
      merchant.checkoutId !== intent.checkoutId ||
      merchant.merchantRequestId !== intent.merchantRequestId ||
      merchant.accountReference !== intent.accountReference ||
      merchant.receivingTill !== intent.receivingTill ||
      merchant.amountKes !== intent.amountKes || merchant.currency !== intent.currency ||
      typeof merchant.receipt !== "string" || !matches(merchant.receipt,receipt)) {
    return {state:"review",reason:"merchant_mismatch"};
  }
  // Stable across repeat evidence. The settlement transaction MUST still lock the
  // intent and enforce global unique receipt and intent constraints in PostgreSQL.
  return {
    state:"candidate",intentId:intent.intentId,businessId:intent.businessId,
    receipt:merchant.receipt,amountKes:intent.amountKes,currency:"KES",
    idempotencyKey:"daraja:production:"+merchant.receipt
  };
}
