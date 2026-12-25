export type AttributionDimension = "source" | "campaign" | "medium" | "content" | "term";

export interface OrderAttributionRow {
  label: string;
  orders: number;
  revenue: number;
  newCustomers: number;
  classifiedOrders: number;
  newCustomerPercent: number | null;
  predominantProfile: string | null;
  ltvRevenue: number;
  avgLtv: number | null;
}

type RpcResult = { data: unknown; error: { message: string } | null };
type AttributionRpc = (args: { p_start: string; p_end: string; p_dimension: AttributionDimension }) => PromiseLike<RpcResult>;

/** The scalar JSON response avoids PostgREST's row cap; never truncate grouped results. */
export async function readOrderAttribution(rpc: AttributionRpc, startIso: string, endIso: string, dimension: AttributionDimension): Promise<OrderAttributionRow[]> {
  const { data, error } = await rpc({ p_start: startIso, p_end: endIso, p_dimension: dimension });
  if (error) throw new Error(error.message);
  if (!Array.isArray(data)) throw new Error("Resposta inválida da atribuição de vendas.");
  return data.map((row) => {
    if (!row || typeof row !== "object" || typeof row.label !== "string") throw new Error("Registro inválido da atribuição de vendas.");
    return {
      label: row.label,
      orders: Number(row.orders ?? 0),
      revenue: Number(row.revenue ?? 0),
      newCustomers: Number(row.newCustomers ?? 0),
      classifiedOrders: Number(row.classifiedOrders ?? 0),
      newCustomerPercent: row.newCustomerPercent == null ? null : Number(row.newCustomerPercent),
      predominantProfile: row.predominantProfile ?? null,
      ltvRevenue: Number(row.ltvRevenue ?? 0),
      avgLtv: row.avgLtv == null ? null : Number(row.avgLtv),
    };
  });
}