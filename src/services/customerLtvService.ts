import { supabase } from "@/integrations/supabase/client";
import { cachedFetch } from "./queryCache";
import { readCustomerPage, type CustomerPageArgs } from "./marketingOnDemandRpc";

export async function fetchCustomerLtv(args: CustomerPageArgs) {
  return cachedFetch(`customer-ltv|${JSON.stringify(args)}`, () => readCustomerPage(params => supabase.rpc("mkt_customer_ltv", params), args), 5 * 60_000);
}
