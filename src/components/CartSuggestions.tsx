import React, { useEffect, useMemo, useRef, useState } from "react";
import MenuItemCard from "@/components/MenuItemCard";
import { Plus } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { getAllMenuItems } from "@/services/menuItemService";
import { aplicarDesconto, calcularSugestoes, getRegrasAtivas, SugestaoRegra } from "@/services/sugestoesService";
import { trackProductEvent } from "@/services/productEventService";
import { consumeSuggestionView, type CartSuggestionOrigin } from "@/utils/cartSuggestionTracking";
import { shouldTrackAnalytics } from "@/utils/analyticsOptOut";
import { formatCurrency } from "@/lib/utils";
import type { MenuItem } from "@/types/menu";

const CartSuggestions: React.FC = () => {
  const { cartItems, addToCart, isCartOpen } = useCart();
  const viewed = useRef(false);
  const [origin, setOrigin] = useState<CartSuggestionOrigin | undefined>();
  const [flowItem, setFlowItem] = useState<MenuItem | null>(null);
  const flowRef = useRef<{ triggerClick: (id?: string) => void } | null>(null);
  const [flowNonce, setFlowNonce] = useState(0);

  useEffect(() => {
    if (!flowItem) return;
    const t = setTimeout(() => flowRef.current?.triggerClick(), 50);
    return () => clearTimeout(t);
  }, [flowItem, flowNonce]);
  const [regras, setRegras] = useState<SugestaoRegra[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);

  useEffect(() => {
    getRegrasAtivas().then(setRegras).catch(() => setRegras([]));
    getAllMenuItems().then(setMenu).catch(() => setMenu([]));
  }, []);

  const { titulo, itens, descontos } = useMemo(
    () => calcularSugestoes(regras, cartItems.filter((i: any) => !i?.__couponGiftId), menu),
    [regras, cartItems, menu],
  );

  useEffect(() => {
    const suggested_ids = itens.map(item => item.id);
    if (!consumeSuggestionView(viewed, isCartOpen, suggested_ids)) return;
    if (!shouldTrackAnalytics()) return;
    trackProductEvent({ product_id: 'cart', product_name: 'cart', event_type: 'cart_suggestion_view', suggested_ids });
    window.__lovableEvents?.track?.('project.cart_suggestion_view', { suggested_ids });
  }, [isCartOpen, itens]);

  const hiddenFlow = flowItem ? (
    <div className="hidden">
      <MenuItemCard key={flowItem.id} ref={flowRef} item={flowItem} suggestionOrigin={origin} />
    </div>
  ) : null;

  if (!itens.length) return hiddenFlow;

  const handleAdd = (item: MenuItem, position: number) => {
    if (!isCartOpen) return;
    const precisaEscolher =
      item.hasVariations || (item.pizzaSizes?.length ?? 0) > 0 || (item.pizzaBorders?.length ?? 0) > 0 || (item.submenuItemIds?.length ?? 0) > 0 || item.tipo === "pizza" || item.priceFrom;
    const desconto = descontos[item.id] ?? 0;
    const price = aplicarDesconto(item.price, desconto);
    const attribution = { product_id: item.id, position, discount: desconto };
    if (shouldTrackAnalytics()) {
      trackProductEvent({ product_id: item.id, product_name: item.name, event_type: 'cart_suggestion_click', price, position });
      window.__lovableEvents?.track?.('project.cart_suggestion_click', { product_id: item.id, price, position });
    }
    if (precisaEscolher) {
      setOrigin(attribution);
      setFlowItem(item);
      setFlowNonce((n) => n + 1);
      return;
    }
    addToCart(item, attribution);
  };

  return (
    <div className="mb-6">
      {hiddenFlow}
      <h3 className="font-semibold text-sm mb-2">{titulo}</h3>
      <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory -mx-1 px-1">
        {itens.map((item, index) => (
          <div key={item.id} className="relative snap-start shrink-0 w-32 rounded-lg border bg-card p-2 flex flex-col">
            {(descontos[item.id] ?? 0) > 0 && (
              <span className="absolute top-3 left-3 z-10 rounded bg-food-green text-primary-foreground text-[10px] font-bold px-1.5 py-0.5">
                -{formatCurrency(descontos[item.id])}
              </span>
            )}
            <img
              src={item.image || "/placeholder.svg"}
              alt={item.name}
              loading="lazy"
              onError={(e) => ((e.currentTarget as HTMLImageElement).src = "/placeholder.svg")}
              className="w-full aspect-square object-cover rounded-md bg-muted"
            />
            <p className="text-xs font-medium mt-2 line-clamp-2 min-h-[2rem]">{item.name}</p>
            {(descontos[item.id] ?? 0) > 0 ? (
              <div className="mt-1 leading-tight">
                <p className="text-[10px] text-muted-foreground line-through">{formatCurrency(item.price)}</p>
                <p className="text-xs font-bold text-food-green">
                  {item.priceFrom ? "a partir de " : ""}
                  {formatCurrency(aplicarDesconto(item.price, descontos[item.id]))}
                </p>
              </div>
            ) : (
              <p className="text-xs font-bold text-brand mt-1">
                {item.priceFrom ? "a partir de " : ""}
                {formatCurrency(item.price)}
              </p>
            )}
            <button
              type="button"
              onClick={() => handleAdd(item, index + 1)}
              aria-label={`Adicionar sugestão ${item.name}`}
              className="mt-2 flex items-center justify-center gap-1 rounded-md bg-brand hover:bg-brand-600 text-primary-foreground text-xs font-semibold py-1.5"
            >
              <Plus className="h-3 w-3" /> Adicionar
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CartSuggestions;
