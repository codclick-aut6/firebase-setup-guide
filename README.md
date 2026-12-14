
----------------------------------------------------
**V.3.0.0 - S** - doug-aut8/cp-aut8-tracking - 14/12/2026

#Implementada a análise dos dados com IA#.

Plano executado:

1. Banco de Dados: RPC public.mkt_ai_summary
Uma única função leve e segura no Supabase (SECURITY INVOKER, restrita a administradores via is_admin_or_super) que recebe o período selecionado e agrega internamente:

Período Atual e Período Comparativo: Aplica automaticamente a mesma regra validada no painel (D-7 quando for 1 único dia; bloco anterior equivalente para múltiplos dias).
Vendas & Finanças: Faturamento total, número de pedidos, ticket médio, frete, descontos, CMV e margem bruta.
Tráfego & Conversão: Visitas, sessões únicas, taxa de conversão (pedidos ÷ sessões), taxa de rejeição e duração média.
Cadastros & Clientes: Novos cadastros (users), compradores de 1º pedido vs. clientes recorrentes.
Carrinhos Abandonados: Total de abandonos, taxa de abandono e valor monetário deixado na mesa.
Destaques Operacionais: Top 5 produtos mais vendidos e divisão por forma de pagamento (Pix, Cartão, Dinheiro).
Comparações Percentuais: Variação calculada entre período atual vs. período anterior para alimentar o contexto do agente de IA com precisão.


2. Configurações: Campo para o Webhook do n8n
Em Configurações (src/pages/Configuracoes.tsx), adicionamos a seção "Webhook de Análise com IA (Marketing)" gravando a chave webhook_analise_ia na tabela configuracoes.
Inclui botão para testar a conectividade ou salvar diretamente.


3. Painel: Botão de Acionamento Sob Demanda
No cabeçalho da página Marketing Metrics, adicionamos o botão de ação "Analisar com IA" (com ícone indicativo).
Ao clicar:
Identifica o período atualmente selecionado na tela.
Executa a RPC mkt_ai_summary (retorno em um único JSON enxuto de ~3 KB).
Mescla os metadados de comunicação da empresa (instancia, apikey, empresa_id).
Dispara o POST diretamente para o webhook do n8n.
Exibe feedback imediato com spinner de carregamento e toast de confirmação ("Dados enviados para análise com sucesso!").
