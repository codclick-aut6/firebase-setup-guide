import { describe, it } from 'node:test';
import { strictEqual, deepStrictEqual } from 'node:assert';
import { consumeSuggestionView, mergeCartAddition } from './cartSuggestionTracking';
import type { CartItem } from '@/types/menu';

const item = (id: string, source?: 'cart_suggestion'): CartItem => ({
  id, name: id, description: '', image: '', category: 'drinks', price: 10, quantity: 1,
  ...(source ? { source } : {}),
});

describe('Cart suggestion impressions', () => {
  it('does not fire while the cart is closed or suggestions have not loaded', () => {
    const viewed = { current: false };
    strictEqual(consumeSuggestionView(viewed, false, ['1']), false);
    strictEqual(consumeSuggestionView(viewed, true, []), false);
    strictEqual(consumeSuggestionView(viewed, true, ['1', '2']), true);
  });
  it('fires once per opening despite rerenders and changing suggestions', () => {
    const viewed = { current: false };
    strictEqual(consumeSuggestionView(viewed, true, ['1', '2']), true);
    strictEqual(consumeSuggestionView(viewed, true, ['2']), false);
    strictEqual(consumeSuggestionView(viewed, true, []), false);
    strictEqual(consumeSuggestionView(viewed, true, ['3']), false);
    strictEqual(consumeSuggestionView(viewed, false, ['3']), false);
    strictEqual(consumeSuggestionView(viewed, true, ['3']), true);
  });
});

describe('Cart suggestion origin', () => {
  it('marks only a new suggestion line', () => {
    const added = item('2', 'cart_suggestion');
    deepStrictEqual(mergeCartAddition([item('1')], added, i => i.id === '2'), [item('1'), added]);
  });
  it('never overwrites a preexisting normal line', () => {
    const result = mergeCartAddition([item('1')], item('1', 'cart_suggestion'), i => i.id === '1');
    strictEqual(result[0].source, undefined);
    strictEqual(result[0].quantity, 2);
  });
  it('retains suggestion origin when the same line is later added from the menu', () => {
    const result = mergeCartAddition([item('1', 'cart_suggestion')], item('1'), i => i.id === '1');
    strictEqual(result[0].source, 'cart_suggestion');
    strictEqual(result[0].quantity, 2);
  });
  it('does not mark a normal menu addition after a cancelled flow', () => {
    strictEqual(mergeCartAddition([], item('1'), () => false)[0].source, undefined);
  });
  it('distinguishes different customizations and never mutates existing lines', () => {
    const existing = { ...item('1'), itemObservation: 'sem gelo' };
    const added = { ...item('1', 'cart_suggestion'), itemObservation: 'com gelo' };
    const result = mergeCartAddition([existing], added, i => i.itemObservation === added.itemObservation);
    strictEqual(result.length, 2);
    strictEqual(existing.source, undefined);
    strictEqual(existing.quantity, 1);
    strictEqual(result[1].source, 'cart_suggestion');
  });
});