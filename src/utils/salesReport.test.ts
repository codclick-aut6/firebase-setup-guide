/// <reference types="node" />
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";
import { aggregateItems, aggregateBy, paymentLabel } from "./salesReport";

const o = (itens: any[], valor = 50, extra: any = {}) => ({ itens, valor_total: valor, frete: 5, metodo_pagamento: "pix", bairro: "Centro", cidade: "SP", ...extra });

describe("sales report", () => {
  it("lists every sold item with summed quantity and value, excluding gifts and cancelled orders", () => {
    const rows = aggregateItems([
      o([{ name: "Calabresa", category: "Pizzas", quantity: 2, price: 40 }, { name: "Coca", isGift: true, price: 8 }]),
      o([{ name: "Calabresa", category: "Pizzas", quantity: 1, price: 40 }, { name: "Suco", category: "Bebidas", quantity: 1, price: 10 }]),
      o([{ name: "Suco", category: "Bebidas", quantity: 5, price: 10 }], 50, { status_atual: "cancelled" }),
    ]);
    deepStrictEqual(rows.map((r) => [r.name, r.quantity, r.revenue]), [["Calabresa", 3, 120], ["Suco", 1, 10]]);
  });
  it("groups orders by payment method", () => {
    const rows = aggregateBy([o([], 30), o([], 20, { metodo_pagamento: "cash" })], (x) => paymentLabel(x.metodo_pagamento));
    deepStrictEqual(rows.map((r) => [r.label, r.orders, r.revenue]), [["Pix", 1, 30], ["Dinheiro", 1, 20]]);
  });
});
