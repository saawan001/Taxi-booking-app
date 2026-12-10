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

  confirmCash: (payload: { booking_id: string | number; amount_received?: number; notes?: string }) =>
    api.post<{
      booking_id: number;
      transaction_id: number;
      order_id: string;
      amount: number;
      platform_commission: number;
      driver_earning: number;
      status: string;
      confirmed_at?: string;
    }>("/api/payments/confirm-cash/", {
      ...payload,
      booking_id: Number(payload.booking_id) || payload.booking_id,
    }),

  getDriverSummary: () =>
    api.get<{
      completed_rides: number;
      daily_earnings: number;
      weekly_earnings: number;
      monthly_earnings: number;
      total_cash_collected: number;
      total_online_earnings: number;
      total_commission_payable: number;
      outstanding_commission: number;
      wallet_balance: number;
      commission_rate: number;
      fuel_expenses: number;
      maintenance_expenses: number;
      other_expenses: number;
      total_expenses: number;
      net_profit: number;
      pending_cash_rides: Array<{
        booking_id: number;
        pickup_address: string;
        dropoff_address: string;
        final_fare: number;
        status: string;
        payment_status: string;
      }>;
      expenses: Array<{
        id: number;
        category: "fuel" | "maintenance" | "other";
        amount: number;
        notes?: string;
        expense_date: string;
        created_at: string;
      }>;
      settlements: Array<{
        id: number;
        driver_id: number;
        amount: number;
        method: string;
        reference_id?: string;
        status: string;
        notes?: string;
        created_at: string;
      }>;
      recent_transactions: Array<{
        id: number;
        booking_id: number;
        amount: number;
        platform_commission: number;
        driver_earning: number;
        method: string;
        gateway: string;
        status: string;
        confirmed_at?: string;
        created_at: string;
      }>;
    }>("/api/payments/driver/summary/"),

  addDriverExpense: (payload: { category: "fuel" | "maintenance" | "other"; amount: number; notes?: string }) =>
    api.post("/api/payments/driver/expenses/", payload),

  deleteDriverExpense: (expenseId: number) =>
    api.delete(`/api/payments/driver/expenses/${expenseId}/`),

  settleDriverCommission: (payload: {
    amount: number;
    method: string;
    reference_id?: string;
    notes?: string;
  }) => api.post("/api/payments/driver/settle/", payload),

  getAdminOverview: () =>
    api.get<{
      commission_rate: number;
      total_ride_revenue: number;
      total_online_payments: number;
      total_cash_payments: number;
      total_platform_commission: number;
      total_driver_earnings: number;
      total_outstanding_commissions: number;
      status_counts: { pending: number; paid: number; failed: number; refunded: number };
      driver_reports: Array<{
        driver_id: number;
        driver_name: string;
        email: string;
        phone: string;
        completed_rides: number;
        cash_collected: number;
        online_earnings: number;
        commission_payable: number;
        outstanding_commission: number;
        wallet_balance: number;
      }>;
      daily_reports: Array<{
        date: string;
        revenue: number;
        commission: number;
        cash: number;
        online: number;
      }>;
      settlements: Array<{
        id: number;
        driver_id: number;
        driver_name: string;
        amount: number;
        method: string;
        reference_id?: string;
        status: string;
        notes?: string;
        created_at: string;
      }>;
      audit_logs: Array<{
        id: number;
        actor_id?: number;
        driver_id?: number;
        booking_id?: number;
        transaction_id?: number;
        settlement_id?: number;
        action: string;
        amount: number;
        details?: string;
        created_at: string;
      }>;
    }>("/api/payments/admin/overview/"),

  adminSettleDriver: (payload: {
    driver_id: number;
    amount: number;
    method: string;
    reference_id?: string;
    notes?: string;
  }) => api.post("/api/payments/admin/settle-driver/", payload),
};
