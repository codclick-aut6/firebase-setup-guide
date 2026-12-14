import { test } from 'node:test';
import { deepStrictEqual, strictEqual, throws } from 'node:assert';
import { marketingAnalysisRequest } from './marketingAnalysisRequest';
test('envia datas locais e filtros explícitos sem lista de clientes', () => {
  deepStrictEqual(marketingAnalysisRequest(new Date(2026,11,12),new Date(2026,11,13),'America/Sao_Paulo','meta','natal','bairro','Centro'), {
    p_start:'2026-12-12',p_end:'2026-12-13',p_timezone:'America/Sao_Paulo',p_source:'meta',p_campaign:'natal',p_loc_field:'bairro',p_loc_value:'Centro'
  });
});
test('localização sem valor não restringe o resumo', () => {
  strictEqual(marketingAnalysisRequest(new Date(2026,11,12),new Date(2026,11,12),'America/Sao_Paulo',null,null,'cidade',null).p_loc_field,null);
});
test('período inválido não é enviado para análise', () => {
  throws(() => marketingAnalysisRequest(new Date(NaN),new Date(),'UTC',null,null,null,null));
  throws(() => marketingAnalysisRequest(new Date(2026,11,13),new Date(2026,11,12),'UTC',null,null,null,null));
});
