
----------------------------------------------------
**V.3.0.4-S** - codclick-aut6/firebase-setup-guide - 15/12/2026

- Atualizada a própria migração da RPC mkt_ai_summary:
Ela foi desenhada justamente para ser o ponto único de consolidação executiva da IA. Em uma única consulta atômica no banco, ela já calculará essas novas seções (categoryBreakdown, fulfillment, retention, e enriquecerá topCampaigns).

Atualizada a Edge Function marketing-ai-analysis: Para repassar essa estrutura ampliada dentro do payload disparado para o n8n.

Com isso, o webhook receberá um JSON completo, com categorias, logística, CAC/ROAS real e comportamento de recompra, mantendo a chamada rápida e com baixo custo de I/O de disco.
