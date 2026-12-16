import { supabase } from "@/integrations/supabase/client";
import { isInternalEmail } from "@/services/whatsappAuthService";
import type { signupPeriod } from "@/services/signupsCount";
import type { LocationFilter } from "@/services/salesAnalyticsService";

export const MARKETING_DETAILS_PAGE_SIZE = 50;

export interface MarketingDetailsPage<T> {
  rows: T[];
  total: number;
}

export interface SignupDetail {
  id: string;
  name: string;
  contact: string;
  createdAt: string;
}

export interface CouponOrderDetail {
  id: string;
  customer: string;
  whatsapp: string;
  code: string;
  createdAt: string;
  coupon: string;
  discount: number;
}

export interface CouponOrderDetailsFilters {
  startDate: string;
  endDate: string;
  source: string | null;
  campaign: string | null;
  location: LocationFilter | null;
}

export function signupContact(phone?: string | null, email?: string | null): string {
  const whatsapp = phone?.trim();
  if (whatsapp) return whatsapp;
  const cleanEmail = email?.trim();
  return cleanEmail && !isInternalEmail(cleanEmail) ? cleanEmail : "—";
}

export function couponOrderCode(id: string, shortCode?: string | null): string {
  return shortCode?.trim() || id.slice(0, 6) || "—";
}

export function couponDiscount(value?: number | null): number {
  const discount = Number(value ?? 0);
  return Number.isFinite(discount) ? discount : 0;
}

const pageRange = (page: number) => {
  const safePage = Math.max(0, Math.floor(page));
  const offset = safePage * MARKETING_DETAILS_PAGE_SIZE;
  return { offset, end: offset + MARKETING_DETAILS_PAGE_SIZE - 1 };
};

export async function fetchSignupDetails(
  period: NonNullable<ReturnType<typeof signupPeriod>>,
  page: number,
): Promise<MarketingDetailsPage<SignupDetail>> {
  const { offset, end } = pageRange(page);
  const { data, error, count } = await supabase
    .from("users")
    .select("id, name, phone, email, created_at", { count: "exact" })
    .gte("created_at", period.p_start)
    .lte("created_at", period.p_end)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, end);

  if (error) throw new Error(error.message);
  return {
    rows: (data ?? []).map(row => ({
      id: row.id,
      name: row.name?.trim() || "Cliente sem nome",
      contact: signupContact(row.phone, row.email),
      createdAt: row.created_at,
    })),
    total: count ?? 0,
  };
}

export async function fetchCouponOrderDetails(
  filters: CouponOrderDetailsFilters,
  page: number,
): Promise<MarketingDetailsPage<CouponOrderDetail>> {
  const startIso = new Date(`${filters.startDate}T00:00:00`).toISOString();
  const endIso = new Date(`${filters.endDate}T23:59:59.999`).toISOString();
  const { offset, end } = pageRange(page);
  let query = supabase
    .from("pedidos_sabor_delivery")
    .select("id, nome_cliente, telefone_cliente, codigo_curto, data_criacao, cupom_desconto, desconto", { count: "exact" })
    .gte("data_criacao", startIso)
    .lte("data_criacao", endIso)
    .neq("status_atual", "cancelled")
    .not("cupom_desconto", "is", null)
    .neq("cupom_desconto", "")
    .order("data_criacao", { ascending: false })
    .order("id", { ascending: false });

  if (filters.source) query = query.eq("utm_source", filters.source);
  if (filters.campaign) query = query.eq("utm_campaign", filters.campaign);
  if (filters.location?.value) query = query.eq(filters.location.field, filters.location.value);

  const { data, error, count } = await query.range(offset, end);
  if (error) throw new Error(error.message);
  return {
    rows: (data ?? []).map(row => ({
      id: row.id,
      customer: row.nome_cliente?.trim() || "Cliente sem nome",
      whatsapp: row.telefone_cliente?.trim() || "—",
      code: couponOrderCode(row.id, row.codigo_curto),
      createdAt: row.data_criacao ?? "",
      coupon: row.cupom_desconto?.trim() || "—",
      discount: couponDiscount(row.desconto),
    })),
    total: count ?? 0,
  };
}
