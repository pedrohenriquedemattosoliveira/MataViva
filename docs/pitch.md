# Pitch — MataViva

## Problema
Em Cotia, denúncias de incêndio em vegetação chegam espalhadas (telefone,
WhatsApp, redes sociais), sem triagem, sem agrupamento de duplicatas e sem
priorização objetiva. A Defesa Civil/Meio Ambiente perde tempo filtrando
ruído em vez de agir nos focos mais críticos.

## Solução
Um app simples para o morador denunciar (foto + localização em poucos
toques) e um backend que usa IA (Claude) para fazer a triagem da foto,
agrupar denúncias duplicatas por proximidade/tempo, cruzar com focos de
calor de satélite e clima, e calcular uma prioridade transparente — tudo
isso visualizado num dashboard com mapa de calor para o operador agir.

## Por que é apoio, não substituição
- O 193 continua sendo o canal oficial de emergência.
- A IA nunca decide por conta própria: a triagem devolve confiança (não
  veredito) e o score é uma regra auditável, não uma caixa-preta.
- Toda decisão operacional (deslocar equipe, encerrar ocorrência) é humana.

## Diferenciais
- Agrupamento geoespacial real (PostGIS) em vez de lista bruta de denúncias.
- Score explicável: cada ponto do score tem um motivo documentado no código.
- Resumo em linguagem natural para o operador não precisar interpretar
  números sozinho.

## Demo (roteiro sugerido)
1. Abrir a PWA, simular 2–3 denúncias próximas (mesma região, poucos
   minutos de diferença) → mostrar que elas se agrupam em 1 incidente.
2. Abrir o dashboard → mostrar o mapa de calor e o card do incidente com
   score e resumo.
3. Avançar o status do incidente (nova → em deslocamento → controlada).

## Próximos passos (fora do MVP)
- Cruzamento com OSM/Overpass para áreas sensíveis (escolas, mananciais).
- Denúncia anônima + limite por dispositivo (anti-trote).
- Envio offline com fila de sincronização.
- Relatório diário automático gerado pelo Claude.
- Modelo de risco de desmatamento.
