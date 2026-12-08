import api from "./api";
import { API_ENDPOINTS } from "@/constants";
import type { PaymentTransaction } from "@/types";

export const paymentService = {
  createOrder: (payload: { booking_id: string | number; amount?: number; method?: string }) =>
    api.post<{ order_id: string; amount: number; currency?: string }>(
      API_ENDPOINTS.PAYMENTS.CREATE_ORDER,
      {
        ...payload,
        booking_id: Number(payload.booking_id) || payload.booking_id,
        method: payload.method ?? "cash",
      }
    ),

  verify: (payload: {
    booking_id: string | number;
    order_id: string;
    payment_id?: string;
    signature?: string;
  }) =>
    api.post<PaymentTransaction>(API_ENDPOINTS.PAYMENTS.VERIFY, {
      ...payload,
      booking_id: Number(payload.booking_id) || payload.booking_id,
    }),

  getHistory: (params?: { page?: number; status?: string }) =>
    api.get<PaymentTransaction[] | { results: PaymentTransaction[]; count: number }>(
      API_ENDPOINTS.PAYMENTS.HISTORY,
      { params }
    ),

  initiateRefund: (payload: { payment_id: string; reason?: string }) =>
    api.post<PaymentTransaction>(API_ENDPOINTS.PAYMENTS.REFUND, payload),

  topupWallet: (amount: number) =>
    api.post<{ wallet_balance: number; added_amount: number; currency: string }>(
      "/api/payments/wallet/topup/",
      { amount }
    ),

  getReceipt: (transactionId: string | number) =>
    api.get<{
      transaction_id: number;
      order_id: string;
      payment_id?: string | null;
      booking_id: number;
      customer_name: string;
      driver_name?: string | null;
      pickup_address: string;
      dropoff_address: string;
      distance_km: number;
      duration_minutes: number;
      base_fare: number;
      additional_charges: number;
      discount: number;
      amount_paid: number;
      currency: string;
      method: string;
      gateway: string;
      status: string;
      paid_at: string;
    }>(`/api/payments/${transactionId}/receipt/`),
};
