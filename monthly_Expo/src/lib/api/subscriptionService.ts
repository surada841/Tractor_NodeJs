import type {
  BusinessSubscription,
  SubscriptionPlan,
  SubscriptionPlanCode,
} from "@/lib/tractor/types";
import { apiGet, apiPost } from "./client";

export interface CheckoutOrderResponse {
  razorpayOrderId: string;
  razorpayKeyId: string;
  razorpayAccountName: string;
  amountInr: number;
  planCode: SubscriptionPlanCode;
}

export const subscriptionService = {
  plans: () => apiGet<SubscriptionPlan[]>("/subscriptions/plans"),
  current: () => apiGet<BusinessSubscription | null>("/subscriptions/current"),
  createOrder: (planCode: SubscriptionPlanCode) =>
    apiPost<CheckoutOrderResponse, { planCode: SubscriptionPlanCode }>("/subscriptions/checkout", {
      planCode,
    }),
  verifyPayment: (payload: {
    planCode: SubscriptionPlanCode;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => apiPost<BusinessSubscription, typeof payload>("/subscriptions/verify", payload),
};
