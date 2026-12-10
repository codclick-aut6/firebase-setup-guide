import { endOfDay, startOfDay } from "date-fns";

export function signupPeriod(from?: Date, to?: Date) {
  if (!from) return null;
  return { p_start: startOfDay(from).toISOString(), p_end: endOfDay(to ?? from).toISOString() };
}

export async function readSignupsCount(
  request: () => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<number> {
  const { data, error } = await request();
  if (error) throw new Error(error.message);
  if (typeof data !== "number" || !Number.isSafeInteger(data) || data < 0) {
    throw new Error("Contagem de cadastros inválida.");
  }
  return data;
}