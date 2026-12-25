import type { CartItem } from '@/types/menu';

/** Per-flow attribution, never a shared session flag that can survive cancellation. */
export interface CartSuggestionOrigin {
  product_id: string;
  position: number;
  discount: number;
}

export function consumeSuggestionView(state: { current: boolean }, open: boolean, ids: string[]): boolean {
  if (!open) {
    state.current = false;
    return false;
  }
  if (!ids.length || state.current) return false;
  state.current = true;
  return true;
}

export function mergeCartAddition(items: CartItem[], added: CartItem, sameLine: (item: CartItem) => boolean): CartItem[] {
  if (items.some(sameLine)) {
    return items.map(item => sameLine(item) ? { ...item, quantity: item.quantity + added.quantity } : item);
  }
  return [...items, added];
}