import { test } from 'node:test';
import { deepStrictEqual, strictEqual } from 'node:assert';
import { parseBannerModalValue, safeBannerUrl, splitBannerLinks } from './bannerModalContent';

test('links http, https e www recebem destinos clicáveis sem alterar texto e quebras', () => {
  const text = 'Confira https://exemplo.com/oferta.\nOu www.exemplo.com e http://exemplo.com';
  const parts = splitBannerLinks(text);
  strictEqual(parts.map(p => p.text).join(''), text);
  deepStrictEqual(parts.filter(p => p.href).map(p => p.href), ['https://exemplo.com/oferta', 'https://www.exemplo.com/', 'http://exemplo.com/']);
});

test('botão aceita web e deeplink local, rejeitando protocolos executáveis e URLs disfarçadas', () => {
  strictEqual(safeBannerUrl('www.exemplo.com'), 'https://www.exemplo.com/');
  strictEqual(safeBannerUrl('/cardapio?cat=bebidas'), '/cardapio?cat=bebidas');
  for (const url of ['javascript:alert(1)', 'data:text/html,test', '//evil.com', '/\\evil.com', 'https://user:pass@exemplo.com', 'https://', 'um texto', '']) strictEqual(safeBannerUrl(url), null);
});

test('pontuação externa permanece no texto e parênteses de uma URL são preservados', () => {
  const text = '(https://exemplo.com/a_(b)).';
  const parts = splitBannerLinks(text);
  strictEqual(parts.map(p => p.text).join(''), text);
  strictEqual(parts.find(p => p.href)?.href, 'https://exemplo.com/a_(b)');
});

test('modais antigos preservam imagem e texto sem exigir botão', () => {
  strictEqual(parseBannerModalValue('Texto antigo').texto, 'Texto antigo');
  const old = parseBannerModalValue('{"imagem":"foto.webp","texto":"Promoção"}');
  strictEqual(old.imagem, 'foto.webp');
  strictEqual(old.botaoUrl, '');
});

test('configuração do botão é preservada com nova página por padrão', () => {
  const modal = parseBannerModalValue(JSON.stringify({ texto: 'Oferta', botaoTexto: 'Comprar Agora', botaoUrl: 'https://exemplo.com', botaoDestino: 'same_page' }));
  strictEqual(modal.botaoTexto, 'Comprar Agora');
  strictEqual(modal.botaoUrl, 'https://exemplo.com');
  strictEqual(modal.botaoDestino, 'same_page');
  strictEqual(parseBannerModalValue('{}').botaoDestino, 'new_page');
  strictEqual(parseBannerModalValue('{"texto":123}').texto, '');
});