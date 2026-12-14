import { differenceInCalendarDays } from "date-fns";
import { customerStatus, type CustomerLtvRow } from "./customerLtvAggregation";

type RpcResult = { data: unknown; error: { message: string } | null };
type RpcCall<T> = (args: T) => PromiseLike<RpcResult>;
type CustomerAggregate = Omit<CustomerLtvRow, "avgTicket" | "daysSinceLastOrder" | "status">;

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

export async function readCustomerLtv(rpc: RpcCall<Record<string, never>>, now = new Date()) {
  const { data, error } = await rpc({});
  if (error) throw new Error(error.message);
  if (!record(data) || !Array.isArray(data.customers) || !Number.isInteger(data.unidentifiedOrders)) {
    throw new Error("Resposta inválida do LTV de clientes.");
  }
  const customers: CustomerLtvRow[] = data.customers.map((value: unknown) => {
    if (!record(value) || !["phone", "name", "email", "source", "campaign", "acquiredAt", "lastOrderAt"].every(key => typeof value[key] === "string")
      || !Number.isInteger(value.orders) || Number(value.orders) <= 0 || typeof value.ltv !== "number" || !Number.isFinite(value.ltv)) {
      throw new Error("Cliente inválido no relatório de LTV.");
    }
    const row = value as unknown as CustomerAggregate;
    if (!Number.isFinite(new Date(row.acquiredAt).getTime()) || !Number.isFinite(new Date(row.lastOrderAt).getTime())) {
      throw new Error("Data inválida no relatório de LTV.");
    }
    const daysSinceLastOrder = Math.max(0, differenceInCalendarDays(now, new Date(row.lastOrderAt)));
    return { ...row, avgTicket: row.ltv / row.orders, daysSinceLastOrder, status: customerStatus(daysSinceLastOrder) };
  });
  return { customers, unidentifiedOrders: Number(data.unidentifiedOrders) };
}

export type HeatmapArgs = { p_start: string; p_end: string; p_timezone: string };
export async function readVisitsHeatmap(rpc: RpcCall<HeatmapArgs>, args: HeatmapArgs) {
  const { data, error } = await rpc(args);
  if (error) throw new Error(error.message);
  if (!Array.isArray(data)) throw new Error("Resposta inválida do mapa de visitas.");
  return data.map((row: unknown) => {
    if (!record(row) || !Number.isInteger(row.dayOfWeek) || Number(row.dayOfWeek) < 0 || Number(row.dayOfWeek) > 6
      || !Number.isInteger(row.hour) || Number(row.hour) < 0 || Number(row.hour) > 23
      || !Number.isInteger(row.value) || Number(row.value) < 0) throw new Error("Horário inválido no mapa de visitas.");
    return { dayOfWeek: Number(row.dayOfWeek), hour: Number(row.hour), value: Number(row.value) };
  });
}