# Comparação mensal e anual em Marketing Metrics

- [x] Adicionar seletor de período anterior, mês anterior e ano anterior, mantendo o modo atual como padrão e aplicando às métricas comparáveis.
- [x] Validar 13 testes de datas, meses curtos e anos bissextos; seletor e consultas conferidos com dados controlados em computador/celular. Indicar o limite histórico de visitas/funil.
- [ ] Conferir com sessão administrativa real — bloqueado: o Supabase externo não permite obter sessão nesta prévia.

# Rastreamento de sugestões no carrinho

- [x] Implementar visualização única por abertura, clique em todas as sugestões e adição efetiva, usando eventos próprios.
- [x] Preservar origem em novas linhas, restauração do carrinho e pedidos de entrega/mesa, sem sobrescrever linhas existentes.
- [ ] Validar regras com testes e conferir os eventos no fluxo do carrinho.

# Dias abertos em Marketing Metrics

- [x] Adicionar o card "Dias Abertos" no período selecionado, usando a grade semanal de funcionamento e reutilizando o cache de horários da loja.
- [x] Exibir as horas programadas e cobrir dias fechados, viradas de dia, 24 horas e períodos inválidos; 5 testes novos e 130 testes frontend aprovados, build OK.
- [ ] Conferir o card com sessão administrativa real — bloqueado: o Supabase externo não permite obter sessão nesta prévia.

# Detalhes de cadastros e cupons

- [x] Abrir Novos Cadastros com nome, WhatsApp ou e-mail e data/hora, apenas sob demanda e com acesso administrativo.
- [x] Abrir Descontos/Cupons com cliente, WhatsApp, pedido, data/hora, cupom e desconto registrado, preservando período e filtros.
- [x] Validar 7 testes e apresentação com dados controlados em computador/celular, incluindo descontos de R$ 15,47 e zero, totais e paginação; build OK.
- [ ] Conferir os dois modais com sessão administrativa real — bloqueado: o Supabase externo não permite obter sessão nesta prévia.

# Análise de Marketing no n8n

- [x] Enriquecer campanhas com mídia, brindes, CAC, ROAS e LTV:CAC; adicionar categorias, entrega/retirada, bairros e retenção de 30/60 dias nos dois períodos; migração e verificações no banco aprovadas.
- [x] Incluir `solicitante` com nome, WhatsApp, email real e papel resolvidos pela sessão; 10 testes aprovados, verificação Deno sem erros e função publicada; token inválido rejeitado com HTTP 401.
- [ ] Conferir recebimento do payload ampliado e de `solicitante` no n8n com sessão administrativa real — depende de acesso autenticado e webhook configurado.
- [x] Registrar índice de data/status dos pedidos e timeout de 45 segundos da RPC em migração para clones.
- [x] Publicar diagnóstico de falhas da consolidação; confirmar índice, timeout e acesso anônimo negado (HTTP 401); quatro testes da função aprovados e compilação sem erros. Base local pequena mantém varredura sequencial por escolha do planejador, sem comprovar ganho em produção.
- [ ] Medir análise de 60 dias em produção — depende de sessão administrativa e dados do clone; timeout externo pode prevalecer sobre o ajuste da função.

- [ ] Criar RPC compacta com dois períodos e permissões administrativas.
- [ ] Adicionar webhook nas Configurações e envio administrativo seguro pelo painel.
- [ ] Testar cálculos, permissões e acionamento em computador/celular.
- [ ] Validar recebimento real no n8n — aguarda URL configurada pelo usuário.

# Comparação por dia da semana

- [x] Unificar comparações de visitas, vendas e funil: um dia usa D-7; períodos maiores preservam o bloco anterior equivalente.
- [x] Exibir a referência e as datas da comparação no painel.
- [x] Validar 6 testes de datas e conferir Hoje, Ontem, Últimos 7 dias, variações dos cards e funil com dados controlados em computador/celular, sem erros.
- [ ] Conferir comparações com sessão administrativa real — bloqueado: sessão do Supabase externo indisponível nesta prévia.

# Modais dos banners

- [x] Tornar links do texto clicáveis e permitir botão de ação opcional com texto, URL e destino nas configurações existentes, sem alteração no banco.
- [x] Validar URLs e compatibilidade (5 testes); conferir links, abertura em nova página e fechamento em computador/celular, mais clique no banner extra com configuração controlada.

# Novos Cadastros

- [x] Criar contagem administrativa por período sem baixar listas e reutilizar o card na Visão Geral e Clientes & LTV.
- [x] Validar limites do período, contagem real e permissões no banco; 9 testes aprovados; dois cards e cache compartilhado conferidos com dados controlados em computador e celular.
- [ ] Conferir Novos Cadastros nas duas abas com sessão administrativa real — bloqueado: o Supabase externo não permite obter sessão nesta prévia.

# Otimização sob demanda

- [x] Criar resumos RPC de abandono e perfil do comprador, preservando regras históricas.
- [x] Paginar Clientes & LTV no servidor em lotes de 50, com resumo independente e lista sob demanda.
- [x] Validar totais reais de clientes/LTV/perfil, páginas completas de 50 sem duplicações e permissões no banco; 47 testes; tela e CSV com dados controlados em computador e celular.
- [ ] Conferir fluxo desta otimização com dados reais na tela — bloqueado: sessão administrativa do Supabase externo indisponível.

# Roadmap

- [x] Otimizar Clientes & LTV e mapa de calor de visitas com RPCs administrativas, preservando agrupamento, filtros e sessões únicas.
- [x] Validar equivalência no banco: 439 clientes, 1.162 pedidos, R$ 105.083,11 de LTV; mapa de novembro com 15 horários e 25 sessões por horário somadas; 15 testes aprovados e acesso anônimo/comum negado.
- [ ] Conferir as duas otimizações na tela administrativa real — bloqueado: o Supabase externo não permite obter sessão autenticada nesta prévia.

- [x] Consolidar atribuição de vendas por RPC administrativa, sem truncar pedidos ou dimensões UTM, preservando classificação e LTV de campanhas.
- [x] Validar totais reais das cinco dimensões e LTV histórico no banco; 34 testes aprovados e paginação/busca conferidas com 30 origens em tabela isolada.
- [ ] Conferir atribuição na tela com dados reais — bloqueado: não é possível obter sessão administrativa do Supabase externo nesta prévia.

- [ ] Migrar login/cadastro para WhatsApp e senha, preservando acesso por e-mail e perfis existentes.
- [ ] Implementar códigos privados, com validade e limite de tentativas, para cadastro e recuperação via webhook.
- [ ] Ocultar e-mail interno na conta e verificar telas, regras e envio real do código.
- [ ] Confirmar envio real de códigos — depende do ajuste do n8n para enviar o campo `code` recebido, sem gerar outro.

- [x] Corrigir valores de carrinhos abandonados: último carrinho por sessão, compras posteriores, totais e paginação; compartilhar cálculo com ticket médio e testar (14 testes aprovados).
- [ ] Conferir o valor no relatório administrativo — bloqueado: autenticação externa indisponível; comparação dos dados reais de 1–15/11 validada por consulta, sem conferir a tela autenticada.

- [x] Implementar Clientes & LTV com histórico por telefone, filtros de aquisição, indicadores e CSV (Abordagem B).
- [x] Testar cálculos (22 testes aprovados) e conferir apresentação, busca e CSV com dados controlados em computador/celular; Abordagem A fica para uma etapa futura.
- [ ] Conferir Clientes & LTV com dados reais na conta administrativa — bloqueado: autenticação externa indisponível; a rota real redirecionou para login.

- [x] Separar custos de mídia, brindes e total em Campanhas, com toggle ligado por padrão e CMV dinâmico no período principal.
- [x] Validar cálculo (11 testes), troca de períodos, toggle e salvamento exclusivo de mídia com dados controlados; apresentação conferida em computador/celular.
- [ ] Conferir campanhas e salvamento com dados reais na conta administrativa — bloqueado: autenticação externa indisponível nesta prévia.

- [x] Incluir no modal de investimento o preenchimento automático do CMV dos brindes da campanha no período escolhido e validar o cálculo (5 testes aprovados).
- [x] Substituir o salvamento fixo de brindes pelo cálculo dinâmico no relatório; o modal registra somente mídia.

- [ ] Implementar apenas as métricas sem investimento: sessões, receita por visitante/sessão e taxa de utilização de cupons, com filtros e comparação.
- [ ] Testar cálculos e verificar a apresentação das novas métricas; cadastro de custos de campanha fora do escopo.

- [x] Adicionar Localizações com abas Bairros/Cidades e ranking responsivo por valor de vendas.
- [x] Exibir produtos e vendas da localização selecionada, respeitando os filtros, e testar agregações e apresentação isolada em computador/celular.
- [ ] Conferir o ranking com dados reais na conta administrativa — bloqueado: autenticação externa indisponível nesta prévia.

- [ ] Adicionar controle sincronizado Abrir/Fechar/Automático no Painel e Pedidos, integrado ao cardápio e checkout.
- [ ] Testar as três regras de funcionamento e verificar a apresentação do controle.

- [x] Restaurar a jornada histórica pelos eventos de compra, sem estimar o perfil de compradores sem vínculo exato, e testar a regressão.
- [x] Cruzar jornada de acesso com clientes novos/recorrentes no detalhamento de vendas, usando vínculos exatos nos novos eventos.
- [x] Exibir percentual de novos clientes e perfil predominante por campanha.
- [x] Testar classificação por histórico (primeira compra, cancelados, vínculos e limiar de 50%).
- [ ] Validar os relatórios com dados reais na conta administrativa — bloqueado: autenticação externa não disponível para testes nesta prévia.

- [x] Reorganizar Marketing Metrics em quatro abas com relatórios na página.
- [x] Integrar aquisição GA4 e mapas de horários, distinguindo as fontes e removendo Scroll to Goals.
- [x] Verificar navegação e apresentação isolada em computador e celular.
- [ ] Verificar filtros e leitura de dados reais com acesso administrativo — bloqueado: sessão autenticada indisponível nesta prévia.

- [x] Adicionar o card "Pedidos Finalizados" à aba Funil.
- [x] Ajustar o funil para exibir todas as etapas no mobile.
- [x] Conectar "Duração Média por Visita" às sessões de product_events, com filtros, limite de 30 minutos e comparativo.
- [x] Mover o filtro de localização para os filtros principais de Marketing-Metrics (Cidade em todas as abas; Bairro em vendas/produtos).
- [x] Registrar a cidade estimada dos visitantes nos eventos do site e aplicar o filtro nas abas Visitas e Funil.
- [x] Adicionar a configuração de cor do fundo da seção de pesquisa na página Layout.
- [x] Fixar a pesquisa junto ao menu de categorias durante a rolagem do cardápio.
- [x] Corrigir a rolagem ao abrir Bordas e grupos recolhíveis, inclusive quando estão no fim do modal.
- [x] Adicionar observações opcionais por item no modal, carrinho e pedido.
- [x] Compactar Bordas, Adicionais e Observações para aparecerem juntos na primeira dobra do modal.
- [x] Corrigir nomes duplicados de pizzas meio a meio no carrinho, checkout, detalhes e comanda.
- [x] Posicionar a observação geral do pedido no rodapé da comanda impressa.
- [x] Cardápio QR Code para mesas (/cardapio-qr, checkout da mesa, Configuração de Mesas, destaque na comanda).
- [x] Canhoto de entrega destacável na comanda com toggle em Configurações.
- [x] Adicionar controles separados para os tamanhos das fontes do canhoto.
- [x] Mostrar categorias após os nomes dos produtos no modal de cupons e adicionar Selecionar Todos/Nenhum às listas múltiplas.
- [x] Coletar dados de dispositivo (eventos e pedidos) e aba Dispositivos em Marketing Metrics.

- [x] Adicionar validade de cupom pela última compra, uso único definitivo e validação segura na finalização.
- [x] Adicionar controles no cadastro de cupons e testar regras de 15 dias, renovação, uso único e mínimo.
- [x] Configurar AVALIEI15 com desconto percentual de 15%, preservando escolha de benefício para novos cupons; mínimo não definido e datas gerais até 31/12/2099.
- [x] Corrigir "column reference \"phone\" is ambiguous" (42702) na finalização com cupom relativo: variável local renomeada para `v_phone` em `check_relative_coupon_for_user`; migração pendente do valor mínimo (`coupon_order_meets_minimum`) aplicada e tipos regenerados (9 testes de cupom aprovados, build OK).
- [ ] Conferir edição e resgate na conta real — bloqueado: Supabase externo não permite obter sessão autenticada nesta prévia; aviso deslogado e cálculos reais verificados.

# Indicadores de Upsell
- [x] Criar resumo administrativo agregado com filtros, receita de pedidos concluídos e taxas por evento; acesso não autorizado negado e consultas conferidas.
- [x] Adicionar aba Upsell, rankings e card Receita de Upsell na visão geral; cache compartilhado e apresentação conferidos com dados controlados.
- [x] Validar 15 testes de fórmulas e rastreamento, exclusão de brindes/removidos/pendentes/cancelados no SQL e apresentação em computador/celular; build OK.
- [ ] Conferir Upsell na conta administrativa com dados reais — bloqueado: sessão do Supabase externo indisponível.

# Upsell na análise de Marketing com IA
- [x] Incluir resumo, lista completa de produtos com nome/ID e posições em current/previous; schemaVersion 3, definições e variações numéricas, mantendo delivered/completed.
- [x] Validar 15 testes SQL e integração real de mkt_ai_summary na migração, incluindo fórmulas do painel, nomes sem vendas e permissões; compilação sem erros, sem enviar análises de teste ao n8n.
- [ ] Confirmar recebimento no n8n após o fechamento do caixa — depende do acionamento pelo usuário com sessão administrativa.
