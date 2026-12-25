
import React, { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MenuItem, Variation, SelectedVariation, SelectedVariationGroup, VariationGroup, HalfSelection, PizzaBorder, PizzaSize } from "@/types/menu";
import { formatCurrency } from "@/lib/utils";
import { useLayoutSettings } from "@/hooks/useLayoutSettings";
import { Plus, Minus, Circle, Check, ArrowLeft, ChevronRight, Share2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { buildDeeplink } from "@/services/menuItemService";

interface ProductVariationDialogProps {
  item: MenuItem;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (item: MenuItem & { quantity?: number; selectedSize?: PizzaSize }, selectedVariationGroups: SelectedVariationGroup[], selectedBorder?: PizzaBorder | null, itemObservation?: string) => void;
  availableVariations: Variation[];
  groupVariations: {[groupId: string]: Variation[]};
  onOpenPizzaCombination?: (size?: PizzaSize) => void;
  initialSelections?: SelectedVariationGroup[];
  initialBorder?: PizzaBorder | null;
  initialObservation?: string;
  confirmLabel?: string;
  onBack?: () => void;
  hideImage?: boolean;
}

// Tipo interno para gerenciar seleções com metade
interface VariationSelection {
  variationId: string;
  quantity: number;
  name?: string;
  additionalPrice?: number;
  halfSelection?: HalfSelection;
}

const ProductVariationDialog: React.FC<ProductVariationDialogProps> = ({
  item,
  isOpen,
  onClose,
  onAddToCart,
  availableVariations,
  groupVariations,
  onOpenPizzaCombination,
  initialSelections,
  initialBorder,
  initialObservation,
  confirmLabel,
  onBack,
  hideImage = false,
}) => {
  const [selectedVariationGroups, setSelectedVariationGroups] = useState<SelectedVariationGroup[]>([]);
  const [isValid, setIsValid] = useState<boolean>(false);
  // Estado para controlar qual variação está tendo a metade selecionada
  const [selectingHalfFor, setSelectingHalfFor] = useState<{groupId: string, variationId: string} | null>(null);
  // Estado para borda selecionada
  const [selectedBorder, setSelectedBorder] = useState<PizzaBorder | null>(null);
  const [itemObservation, setItemObservation] = useState("");
  // Quantidade do item
  const [itemQuantity, setItemQuantity] = useState(1);
  // Tamanho selecionado (pizza)
  const [selectedSize, setSelectedSize] = useState<PizzaSize | null>(null);
  // Estado para controlar quais grupos recolhíveis estão expandidos
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  // Refs dos containers de cada seção (bordas + grupos) para rolar até elas ao expandir
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollSpacerRef = useRef<HTMLDivElement | null>(null);
  // Guarda a seção que deve receber foco após a expansão ser renderizada
  const pendingScrollSectionRef = useRef<string | null>(null);

  const isHalfPizza = item.isHalfPizza === true;
  const hasBorders = item.tipo === "pizza" && item.pizzaBorders && item.pizzaBorders.length > 0;
  const hasSizes = !isHalfPizza && (item.pizzaSizes?.length || 0) > 0;

  const { settings: layoutSettings } = useLayoutSettings();
  const { toast } = useToast();

  // Compartilha o produto usando o deeplink público já existente (?item=<id>)
  const handleShare = async () => {
    const url = buildDeeplink(item.id);
    const shareData = {
      title: item.name,
      text: `${item.name} - ${layoutSettings.empresa_nome}`,
      url,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(url);
        toast({ title: "Link copiado!", description: "Envie o link do produto para seus amigos." });
      }
    } catch {
      // usuário cancelou o compartilhamento
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setItemObservation(initialObservation ?? "");
  }, [isOpen, item.id, initialObservation]);

  // Ao abrir o modal, define se a seção "Observações Adicionais" começa aberta ou fechada
  useEffect(() => {
    if (!isOpen) return;
    const shouldExpand = layoutSettings.observacoes_expandida === "true" || !!initialObservation;
    setExpandedGroups((prev) => ({ ...prev, [OBSERVATION_KEY]: shouldExpand }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, item.id, layoutSettings.observacoes_expandida]);

  useEffect(() => {
    if (isOpen && item.variationGroups) {
      // If we have initial selections (edit mode), use them
      if (initialSelections && initialSelections.length > 0) {
        // Merge initial selections with all available variations (to show unselected ones too)
        const mergedGroups = item.variationGroups.map(group => {
          if (!group) return null;
          const groupVars = groupVariations[group.id] || [];
          const existingGroup = initialSelections.find(sg => sg.groupId === group.id);
          
          const variations = groupVars.map(variation => {
            const existingVar = existingGroup?.variations.find(v => v.variationId === variation.id);
            return {
              variationId: variation.id,
              quantity: existingVar?.quantity || 0,
              name: variation.name,
              additionalPrice: variation.additionalPrice || 0,
              halfSelection: existingVar?.halfSelection,
            };
          });

          return {
            groupId: group.id,
            groupName: group.name,
            variations,
          };
        }).filter(Boolean) as SelectedVariationGroup[];

        setSelectedVariationGroups(mergedGroups);
        setSelectedBorder(initialBorder ?? null);
      } else {
        // Initialize selected variations for each group
        const initialGroups = item.variationGroups.map(group => {
          if (!group) return null;
          
          const groupVars = groupVariations[group.id] || [];
          const variations = groupVars.map(variation => ({
            variationId: variation.id,
            quantity: 0,
            name: variation.name,
            additionalPrice: variation.additionalPrice || 0,
            halfSelection: undefined as HalfSelection | undefined
          }));

          return {
            groupId: group.id,
            groupName: group.name,
            variations: variations
          };
        }).filter(Boolean) as SelectedVariationGroup[];

        setSelectedVariationGroups(initialGroups);
        setSelectedBorder(null);
      }
      setSelectingHalfFor(null);
      setItemQuantity(1);
      setSelectedSize(hasSizes ? item.pizzaSizes![0] : null);
    }
  }, [isOpen, item.variationGroups, groupVariations]);

  useEffect(() => {
    if (!item.variationGroups || item.variationGroups.length === 0) {
      setIsValid(true);
      return;
    }

    // Only consider groups that actually have available variations rendered
    const activeGroups = item.variationGroups.filter(
      g => g && (groupVariations[g.id]?.length ?? 0) > 0
    );

    if (activeGroups.length === 0) {
      // No selectable variations — allow adding as a simple item
      setIsValid(true);
      return;
    }

    const allGroupsValid = activeGroups.every(group => {
      const selectedGroup = selectedVariationGroups.find(sg => sg.groupId === group.id);
      if (!selectedGroup) return false;

      const totalSelected = selectedGroup.variations.reduce((sum, v) => sum + v.quantity, 0);
      return totalSelected >= group.minRequired && totalSelected <= group.maxAllowed;
    });

    setIsValid(allGroupsValid);
  }, [selectedVariationGroups, item.variationGroups, groupVariations]);


  const getGroupDef = (groupId: string): VariationGroup | undefined => {
    return item.variationGroups?.find(g => g?.id === groupId);
  };

  const increaseVariation = (groupId: string, variationId: string, halfSelection?: HalfSelection) => {
    const groupDef = getGroupDef(groupId);
    if (!groupDef) return;

    // Se é pizza meio a meio e o grupo permite seleção por metade, mostrar opções
    if (isHalfPizza && groupDef.allowPerHalf && !halfSelection) {
      setSelectingHalfFor({ groupId, variationId });
      return;
    }

    setSelectedVariationGroups(prev => 
      prev.map(group => {
        if (group.groupId !== groupId) return group;

        // Count current total quantity for this group
        const currentTotal = group.variations.reduce((sum, v) => sum + v.quantity, 0);
        
        // Don't allow increasing if we're already at max total quantity
        if (currentTotal >= groupDef.maxAllowed) return group;
        
        // Update the specific variation
        return {
          ...group,
          variations: group.variations.map(variation => {
            if (variation.variationId === variationId) {
              const variationDetails = getVariationDetails(variationId);
              return { 
                ...variation, 
                quantity: variation.quantity + 1,
                name: variationDetails?.name || variation.name,
                additionalPrice: variationDetails?.additionalPrice || variation.additionalPrice || 0,
                halfSelection: halfSelection || (isHalfPizza ? undefined : "whole" as HalfSelection)
              };
            }
            return variation;
          })
        };
      })
    );

    setSelectingHalfFor(null);
  };

  const handleHalfSelection = (halfSelection: HalfSelection) => {
    if (!selectingHalfFor) return;
    increaseVariation(selectingHalfFor.groupId, selectingHalfFor.variationId, halfSelection);
  };

  const decreaseVariation = (groupId: string, variationId: string) => {
    setSelectedVariationGroups(prev => 
      prev.map(group => {
        if (group.groupId !== groupId) return group;
        
        return {
          ...group,
          variations: group.variations.map(variation => 
            variation.variationId === variationId && variation.quantity > 0
              ? { ...variation, quantity: variation.quantity - 1, halfSelection: variation.quantity === 1 ? undefined : variation.halfSelection } 
              : variation
          )
        };
      })
    );
  };

  const handleAddToCart = () => {
    if (!isValid) return;
    
    // Filter out variations with quantity 0 and ensure all data is included
    const nonZeroGroups = selectedVariationGroups.map(group => ({
      ...group,
      variations: group.variations.filter(v => v.quantity > 0).map(v => {
        const variationDetails = getVariationDetails(v.variationId);
        return {
          ...v,
          name: variationDetails?.name || v.name,
          additionalPrice: variationDetails?.additionalPrice || v.additionalPrice || 0
        };
      })
    })).filter(group => group.variations.length > 0);
    
    console.log("Enviando variações para o carrinho:", nonZeroGroups);
    console.log("Borda selecionada:", selectedBorder);
    
    const effectiveItem =
      hasSizes && selectedSize
        ? { ...item, quantity: itemQuantity, price: selectedSize.price, priceFrom: false, selectedSize }
        : { ...item, quantity: itemQuantity };
    onAddToCart(effectiveItem, nonZeroGroups, selectedBorder, itemObservation.trim() || undefined);
    onClose();
  };

  const getVariationDetails = (variationId: string) => {
    return availableVariations.find(v => v.id === variationId);
  };

  const getGroupSelectionStatus = (groupId: string) => {
    const groupDef = getGroupDef(groupId);
    if (!groupDef) return { total: 0, min: 0, max: 0, isValid: false };

    const selectedGroup = selectedVariationGroups.find(sg => sg.groupId === groupId);
    if (!selectedGroup) return { total: 0, min: groupDef.minRequired, max: groupDef.maxAllowed, isValid: false };

    const totalSelected = selectedGroup.variations.reduce((sum, v) => sum + v.quantity, 0);
    const isValid = totalSelected >= groupDef.minRequired && totalSelected <= groupDef.maxAllowed;

    return {
      total: totalSelected,
      min: groupDef.minRequired,
      max: groupDef.maxAllowed,
      isValid
    };
  };

  const getVariationGroupMessage = (groupId: string) => {
    const groupDef = getGroupDef(groupId);
    if (!groupDef) return "";

    const { total, min, max } = getGroupSelectionStatus(groupId);

    if (groupDef.customMessage) {
      let message = groupDef.customMessage;
      message = message.replace('{min}', min.toString());
      message = message.replace('{max}', max.toString());
      message = message.replace('{count}', total.toString());
      return message;
    }

    if (min === max) {
      return `Selecione exatamente ${min} unidades de ${groupDef.name.toLowerCase()} (${total}/${min} selecionadas)`;
    } else if (min > 0) {
      return `Selecione de ${min} a ${max} unidades de ${groupDef.name.toLowerCase()} (${total}/${max} selecionadas)`;
    } else {
      return `Selecione até ${max} unidades de ${groupDef.name.toLowerCase()} (opcional) (${total}/${max} selecionadas)`;
    }
  };

  const getHalfSelectionLabel = (halfSelection?: HalfSelection): string => {
    if (!halfSelection) return "";
    switch (halfSelection) {
      case "half1": return "Metade 1";
      case "half2": return "Metade 2";
      case "whole": return "Pizza Inteira";
      default: return "";
    }
  };

  const calculateVariationPrice = (variation: SelectedVariation, groupDef: VariationGroup): number => {
    const basePrice = variation.additionalPrice || 0;
    
    // Se é pizza meio a meio e o grupo permite seleção por metade
    if (isHalfPizza && groupDef.allowPerHalf) {
      // Uma metade = 1x preço, ambas metades / pizza inteira = 2x não se aplica aqui
      // O preço é sempre 1x por seleção, mas mostramos para o usuário
      return basePrice;
    }
    
    return basePrice;
  };

  const modalTotalPrice = (() => {
    const base = hasSizes && selectedSize ? selectedSize.price : (item?.price || 0);
    const extras = selectedVariationGroups.flatMap(g => g.variations).reduce(
      (sum, v: any) => sum + (v.additionalPrice || 0) * (v.quantity || 0), 0);
    const border = selectedBorder?.additionalPrice || 0;
    return (base + extras + border) * itemQuantity;
  })();

  useEffect(() => {
    const key = pendingScrollSectionRef.current;
    if (!key || !expandedGroups[key]) return;

    pendingScrollSectionRef.current = null;
    const frameId = requestAnimationFrame(() => {
      const container = scrollContainerRef.current;
      const section = sectionRefs.current[key];
      const spacer = scrollSpacerRef.current;
      if (!container || !section || !spacer) return;

      // Remove o espaço da rolagem anterior antes de medir a posição atual.
      spacer.style.height = "0px";

      const containerRect = container.getBoundingClientRect();
      const sectionRect = section.getBoundingClientRect();
      const targetTop = container.scrollTop + sectionRect.top - containerRect.top;
      const missingSpace = Math.max(
        0,
        targetTop + container.clientHeight - container.scrollHeight
      );

      // Os últimos accordions também precisam de conteúdo abaixo deles para
      // que o navegador consiga alinhar seus cabeçalhos ao topo do modal.
      spacer.style.height = `${missingSpace}px`;

      requestAnimationFrame(() => {
        container.scrollTo({ top: targetTop, behavior: "smooth" });
      });
    });

    return () => cancelAnimationFrame(frameId);
  }, [expandedGroups]);


  const BORDERS_KEY = "__borders";
  const OBSERVATION_KEY = "__observation";
  const toggleSection = (key: string, defaultExpanded: boolean) => {
    const willExpand = !(expandedGroups[key] ?? defaultExpanded);
    pendingScrollSectionRef.current = willExpand ? key : null;
    setExpandedGroups((prev) => ({ ...prev, [key]: !(prev[key] ?? defaultExpanded) }));
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="product-fullscreen-dialog w-screen h-[100dvh] max-w-none rounded-none sm:w-[95vw] sm:max-w-md sm:h-auto sm:max-h-[90dvh] sm:rounded-2xl p-0 overflow-hidden flex flex-col bg-white [&>button]:hidden">
        <div className="flex flex-col flex-1 min-h-0">
          <div ref={scrollContainerRef} className="flex-1 min-h-0 overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
            {/* Header visual: imagem em destaque com botão flutuante de voltar */}
            {hideImage ? (
              <div className="px-4 pt-4">
                <button
                  type="button"
                  onClick={onBack || onClose}
                  aria-label="Voltar"
                  className="h-9 w-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow transition-transform hover:scale-105 active:scale-95"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              </div>
            ) : (
            <div className="relative w-full h-56 sm:h-72">
              <img
                src={item.image}
                alt={item.name}
                className="w-full h-full object-cover"
                onError={(e) => { (e.target as HTMLImageElement).src = "/placeholder.svg"; }}
              />
              <button
                type="button"
                onClick={onBack || onClose}
                aria-label="Voltar"
                className="absolute top-4 left-4 h-9 w-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" />

              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Compartilhar"
                className="absolute top-4 right-4 h-9 w-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95"
              >
                <Share2 className="h-5 w-5" />
              </button>
            </div>
            )}


            <div className="px-5 sm:px-6 pt-5 pb-4">
              {/* Informações principais */}
              <DialogTitle className="text-left text-[22px] font-extrabold tracking-tight">{item.name}</DialogTitle>
              <DialogDescription className="text-left text-sm leading-relaxed mt-2 whitespace-pre-line">
                {item.description}
              </DialogDescription>

              {/* Indicador de Pizza Meio a Meio */}
              {isHalfPizza && item.combination && (
                <div className="mt-4 p-3 bg-primary/10 rounded-xl border border-primary/20">
                  <p className="text-sm font-medium text-primary">🍕 Pizza Meio a Meio</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Metade 1: {item.combination.sabor1.name} | Metade 2: {item.combination.sabor2.name}
                  </p>
                </div>
              )}

              {/* Seleção de tamanho da pizza */}
              {hasSizes && (
                <div className="mt-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-bold">Escolha o Tamanho</h3>
                    <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800">
                      Obrigatório
                    </span>
                  </div>
                  <div className="flex flex-nowrap gap-2">
                    {item.pizzaSizes!.map((size) => {
                      const active = selectedSize?.id === size.id;
                      return (
                        <button
                          key={size.id}
                          type="button"
                          onClick={() => setSelectedSize(size)}
                          className={`flex-1 min-w-0 basis-0 rounded-xl px-1 sm:px-2 py-2 text-center transition-all border ${
                            active
                              ? "bg-primary text-primary-foreground border-primary shadow-md"
                              : "bg-white text-foreground border-border hover:border-primary/60"
                          }`}
                        >
                          <span className="block font-bold text-[11px] sm:text-xs md:text-sm leading-tight whitespace-normal break-words">
                            {size.name || "Tamanho"}
                          </span>
                          <span className={`block text-[11px] sm:text-xs mt-0.5 ${active ? "text-primary-foreground/90" : "text-muted-foreground"}`}>
                            {formatCurrency(size.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                </div>
              )}

              {/* Tipo de preparo: Inteira / Meio a Meio */}
              {item.tipo === "pizza" && item.permiteCombinacao && onOpenPizzaCombination && !isHalfPizza && (
                <div className="mt-6 flex items-center gap-6">
                  <button type="button" className="flex items-center gap-2 cursor-default">
                    <span className="h-6 w-6 rounded-full bg-primary flex items-center justify-center">
                      <Check className="h-4 w-4 text-primary-foreground" />
                    </span>
                    <span className="text-[12.6px] font-bold">Inteira</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPizzaCombination(hasSizes && selectedSize ? selectedSize : undefined);
                    }}
                    className="flex items-center gap-2 group"
                  >
                    <span className="h-6 w-6 rounded-full border-2 border-primary group-hover:bg-primary/10 transition-colors" />
                    <span className="text-[12.6px] font-bold">Meio a Meio</span>
                  </button>
                </div>
              )}

              {/* Seções sanfonadas: bordas + grupos de variação */}
              <div className="mt-4 space-y-2">
                <div
                  ref={(el) => { sectionRefs.current[OBSERVATION_KEY] = el; }}
                  className="rounded-lg bg-rose-50/70 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleSection(OBSERVATION_KEY, false)}
                    className="w-full h-11 flex items-center justify-between px-3 py-2"
                  >
                    <span className="flex items-center gap-2">
                      <ChevronRight className={`h-4 w-4 transition-transform ${(expandedGroups[OBSERVATION_KEY] ?? false) ? "rotate-90" : ""}`} />
                      <span className="text-base font-bold">Observações Adicionais</span>
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-muted text-muted-foreground">
                      Opcional
                    </span>
                  </button>
                  {(expandedGroups[OBSERVATION_KEY] ?? false) && (
                    <div className="px-4 pb-4 animate-accordion-down">
                      <Textarea
                        value={itemObservation}
                        onChange={(event) => setItemObservation(event.target.value)}
                        placeholder="Alguma observação adicional?"
                        maxLength={500}
                        rows={4}
                        className="resize-none bg-white"
                      />
                    </div>
                  )}
                </div>

                {(() => {
                  // Build ordered sections: variation groups + borders
                  type Section = { type: "group"; group: VariationGroup; groupIndex: number } | { type: "borders" };
                  const groups: Section[] = (item.variationGroups || [])
                    .filter((g) => !!g)
                    .map((group, idx) => ({
                      type: "group" as const,
                      group,
                      groupIndex: idx,
                    }));

                  const sections: Section[] = [];
                  if (hasBorders) {
                    const bordersPos = item.bordersPosition ?? groups.length;
                    const clampedPos = Math.max(0, Math.min(bordersPos, groups.length));
                    let inserted = false;
                    for (let i = 0; i <= groups.length; i++) {
                      if (i === clampedPos && !inserted) {
                        sections.push({ type: "borders" });
                        inserted = true;
                      }
                      if (i < groups.length) sections.push(groups[i]);
                    }
                    if (!inserted) sections.push({ type: "borders" });
                  } else {
                    sections.push(...groups);
                  }

                  return sections.map((section) => {
                    if (section.type === "borders") {
                      const bordersExpanded = expandedGroups[BORDERS_KEY] ?? false;
                      return (
                        <div key="borders-section" ref={(el) => { sectionRefs.current[BORDERS_KEY] = el; }} className="rounded-lg bg-rose-50/70 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => toggleSection(BORDERS_KEY, false)}
                            className="w-full h-11 flex items-center justify-between px-3 py-2"
                          >
                            <span className="flex items-center gap-2">
                              <ChevronRight className={`h-4 w-4 transition-transform ${bordersExpanded ? "rotate-90" : ""}`} />
                              <span className="text-base font-bold">Bordas</span>
                            </span>
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-muted text-muted-foreground">
                              Opcional
                            </span>
                          </button>
                          {bordersExpanded && (
                            <div className="px-4 pb-4 space-y-2 animate-accordion-down">
                              <p className="text-sm text-muted-foreground mb-2">
                                Selecione uma borda recheada para sua pizza
                              </p>
                              <div 
                                className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors bg-white ${
                                  selectedBorder === null 
                                    ? 'border-primary bg-primary/5' 
                                    : 'border-border hover:border-primary/50'
                                }`}
                                onClick={() => setSelectedBorder(null)}
                              >
                                <div className="flex items-center gap-3">
                                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                                    selectedBorder === null ? 'border-primary bg-primary' : 'border-muted-foreground'
                                  }`}>
                                    {selectedBorder === null && <Check className="h-3 w-3 text-primary-foreground" />}
                                  </div>
                                  <span className="font-medium">Sem borda recheada</span>
                                </div>
                                <span className="text-sm text-muted-foreground">Grátis</span>
                              </div>
                              
                              {item.pizzaBorders?.filter(b => b.available !== false).map(border => (
                                <div 
                                  key={border.id}
                                  className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors bg-white ${
                                    selectedBorder?.id === border.id 
                                      ? 'border-primary bg-primary/5' 
                                      : 'border-border hover:border-primary/50'
                                  }`}
                                  onClick={() => setSelectedBorder(border)}
                                >
                                  <div className="flex items-center gap-3">
                                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                                      selectedBorder?.id === border.id ? 'border-primary bg-primary' : 'border-muted-foreground'
                                    }`}>
                                      {selectedBorder?.id === border.id && <Check className="h-3 w-3 text-primary-foreground" />}
                                    </div>
                                    <div>
                                      <span className="font-medium">{border.name}</span>
                                      {border.description && (
                                        <p className="text-xs text-muted-foreground">{border.description}</p>
                                      )}
                                    </div>
                                  </div>
                                  <span className="text-sm font-semibold text-green-600">
                                    {border.additionalPrice > 0 ? `+${formatCurrency(border.additionalPrice)}` : 'Grátis'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    }

                    const { group } = section;
                    if (!group) return null;
                    const groupStatus = getGroupSelectionStatus(group.id);
                    const showHalfOption = isHalfPizza && group.allowPerHalf;
                    const isCollapsible = !!group.collapsible;
                    const defaultExpanded = isCollapsible ? false : true;
                    const isExpanded = isCollapsible ? (expandedGroups[group.id] ?? defaultExpanded) : true;

                    const groupHeader = (
                          <span className="flex items-center gap-2 min-w-0">
                        {isCollapsible && (
                            <ChevronRight className={`h-4 w-4 flex-shrink-0 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                        )}
                          <span className="text-base font-bold truncate">{group.name}</span>
                        {showHalfOption && (
                          <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full">
                            Por metade
                          </span>
                        )}
                      </span>
                    );

                    return (
                      <div key={group.id} ref={(el) => { sectionRefs.current[group.id] = el; }} className="rounded-lg bg-rose-50/70 overflow-hidden">
                        {isCollapsible ? (
                          <button
                            type="button"
                            onClick={() => toggleSection(group.id, defaultExpanded)}
                            className="w-full h-11 flex items-center justify-between gap-2 px-3 py-2"
                          >
                            {groupHeader}
                            <span className={`flex-shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-md ${
                              groupStatus.isValid ? 'bg-green-100 text-green-800' : 'bg-muted text-muted-foreground'
                            }`}>
                              {groupStatus.total} / {groupStatus.max} unidades
                            </span>
                          </button>
                        ) : (
                          <div className="w-full h-11 flex items-center justify-between gap-2 px-3 py-2">
                            {groupHeader}
                            <span className={`flex-shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-md ${
                              groupStatus.isValid ? 'bg-green-100 text-green-800' : 'bg-muted text-muted-foreground'
                            }`}>
                              {groupStatus.total} / {groupStatus.max} unidades
                            </span>
                          </div>
                        )}

                        {isExpanded && (
                          <div className="px-4 pb-4 animate-accordion-down">
                            <p className="text-sm text-gray-500 mb-3">
                              {getVariationGroupMessage(group.id)}
                            </p>

                            {showHalfOption && (
                              <p className="text-xs text-orange-600 mb-3 flex items-center gap-1">
                                <Circle className="h-3 w-3" />
                                Você pode escolher adicionar em cada metade ou na pizza inteira
                              </p>
                            )}

                            <div className="space-y-1 bg-white rounded-lg px-3">
                              {selectedVariationGroups
                                .find(sg => sg.groupId === group.id)?.variations
                                .map(variation => {
                                  const variationDetails = getVariationDetails(variation.variationId);
                                  if (!variationDetails) return null;
                                  const price = calculateVariationPrice(variation, group);
                                  
                                  return (
                                    <div key={variation.variationId} className="py-3 border-b border-gray-100 last:border-b-0">
                                      <div className="flex items-center justify-between">
                                        <div className="flex-1">
                                          <p className="font-medium">{variationDetails.name}</p>
                                          {variationDetails.description && (
                                            <p className="text-xs text-muted-foreground">{variationDetails.description}</p>
                                          )}
                                          {price > 0 && (
                                            <p className="text-sm text-gray-500">
                                              +{formatCurrency(price)}
                                              {showHalfOption && variation.quantity > 0 && variation.halfSelection && (
                                                <span className="ml-2 text-orange-600">
                                                  ({getHalfSelectionLabel(variation.halfSelection)})
                                                </span>
                                              )}
                                            </p>
                                          )}
                                          {!price && variation.quantity > 0 && showHalfOption && variation.halfSelection && (
                                            <p className="text-sm text-orange-600">
                                              {getHalfSelectionLabel(variation.halfSelection)}
                                            </p>
                                          )}
                                        </div>
                                        
                                        <div className="flex items-center space-x-3 flex-shrink-0">
                                          <Button 
                                            variant="outline" 
                                            size="sm" 
                                            className="h-9 w-9 p-0 touch-action-manipulation" 
                                            onClick={() => decreaseVariation(group.id, variation.variationId)}
                                            disabled={variation.quantity <= 0}
                                          >
                                            <Minus className="h-4 w-4" />
                                          </Button>
                                          
                                          <span className="w-8 text-center font-medium">{variation.quantity}</span>
                                          
                                          <Button 
                                            variant="outline" 
                                            size="sm" 
                                            className="h-9 w-9 p-0 touch-action-manipulation" 
                                            onClick={() => increaseVariation(group.id, variation.variationId)}
                                            disabled={groupStatus.total >= groupStatus.max}
                                          >
                                            <Plus className="h-4 w-4" />
                                          </Button>
                                        </div>
                                      </div>

                                      {/* Modal de seleção de metade */}
                                      {selectingHalfFor?.groupId === group.id && 
                                       selectingHalfFor?.variationId === variation.variationId && (
                                        <div className="mt-3 p-3 bg-orange-50 rounded-lg border border-orange-200 animate-in fade-in slide-in-from-top-2">
                                          <p className="text-sm font-medium text-orange-800 mb-3">
                                            Onde deseja adicionar "{variationDetails.name}"?
                                          </p>
                                          <div className="grid grid-cols-3 gap-2">
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              className="flex flex-col h-auto py-2 border-orange-300 hover:bg-orange-100"
                                              onClick={() => handleHalfSelection("half1")}
                                            >
                                              <span className="text-xs font-medium">Metade 1</span>
                                              <span className="text-[10px] text-muted-foreground">
                                                {item.combination?.sabor1.name?.substring(0, 10)}...
                                              </span>
                                            </Button>
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              className="flex flex-col h-auto py-2 border-orange-300 hover:bg-orange-100"
                                              onClick={() => handleHalfSelection("half2")}
                                            >
                                              <span className="text-xs font-medium">Metade 2</span>
                                              <span className="text-[10px] text-muted-foreground">
                                                {item.combination?.sabor2.name?.substring(0, 10)}...
                                              </span>
                                            </Button>
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              className="flex flex-col h-auto py-2 border-orange-300 hover:bg-orange-100"
                                              onClick={() => handleHalfSelection("whole")}
                                            >
                                              <span className="text-xs font-medium">Inteira</span>
                                              <span className="text-[10px] text-muted-foreground">
                                                2x preço
                                              </span>
                                            </Button>
                                          </div>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            className="w-full mt-2 text-xs"
                                            onClick={() => setSelectingHalfFor(null)}
                                          >
                                            Cancelar
                                          </Button>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}

              </div>

              {/* Espaço calculado para permitir alinhar até a última seção ao topo */}
              <div ref={scrollSpacerRef} aria-hidden="true" className="h-0" />
            </div>
          </div>

          {/* Rodapé fixo: quantidade à esquerda, adicionar ao carrinho à direita */}
          <div className="px-5 sm:px-6 py-[7px] border-t flex-shrink-0 bg-white">
            <div className="flex items-center justify-between gap-2">
              {!(item.variationGroups && item.variationGroups.length > 0 && item.variationGroups.some(g => g?.hideMainQuantitySelector && (groupVariations[g.id]?.length ?? 0) > 0)) ? (
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    type="button"
                    aria-label="Diminuir quantidade"
                    className="h-7 w-7 flex items-center justify-center text-primary disabled:opacity-40 touch-action-manipulation"
                    onClick={() => setItemQuantity(q => Math.max(1, q - 1))}
                    disabled={itemQuantity <= 1}
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="h-7 min-w-[1.9rem] px-1.5 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-extrabold text-sm">
                    {itemQuantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Aumentar quantidade"
                    className="h-7 w-7 flex items-center justify-center text-primary touch-action-manipulation"
                    onClick={() => setItemQuantity(q => q + 1)}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              ) : <div />}
              <span className="flex-1 text-center font-extrabold text-base text-foreground whitespace-nowrap" aria-live="polite">
                {formatCurrency(modalTotalPrice)}
              </span>
              <Button 
                onClick={handleAddToCart} 
                disabled={!isValid}
                className="bg-food-green hover:bg-opacity-90 text-white font-bold text-sm rounded-xl h-9 px-3 flex-shrink-0"

              >
                {confirmLabel || "Adicionar ao carrinho"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ProductVariationDialog;
