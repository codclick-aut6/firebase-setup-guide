import { test } from "node:test";
import { strictEqual } from "node:assert";
import { couponDiscount, couponOrderCode, signupContact } from "./marketingDetailsService";

test("cadastro prioriza WhatsApp e usa somente um e-mail real como alternativa", () => {
  strictEqual(signupContact(" 5511999999999 ", "cliente@example.com"), "5511999999999");
  strictEqual(signupContact(null, " cliente@example.com "), "cliente@example.com");
  strictEqual(signupContact("", "5511999999999@cliente.app"), "—");
  strictEqual(signupContact(null, null), "—");
});

test("pedido com cupom mostra exatamente o desconto registrado, inclusive zero", () => {
  strictEqual(couponDiscount(15.47), 15.47);
  strictEqual(couponDiscount(0), 0);
  strictEqual(couponDiscount(null), 0);
  strictEqual(couponDiscount(Number.NaN), 0);
});

test("número do pedido preserva o código curto e usa os seis caracteres do ID como fallback", () => {
  strictEqual(couponOrderCode("123e4567-e89b-12d3-a456-426614174000", "ABC123"), "ABC123");
  strictEqual(couponOrderCode("123e4567-e89b-12d3-a456-426614174000", null), "123e45");
});
