# Fluxo de uma denúncia

1. **Morador abre a PWA** e tira/escolhe uma foto do local. O app avisa para
   não se aproximar do fogo e mantém o "ligue 193" sempre visível.
2. **Geolocalização automática** via `navigator.geolocation`.
3. **Morador envia** foto + localização + tipo + descrição curta.
4. **Backend recebe** (`POST /denuncias`), salva a foto em `uploads/` e grava
   a denúncia no banco com status `nova`.
5. **Triagem por IA**: a foto e a descrição vão para o Claude (visão), que
   devolve `{e_incendio, tipo, confianca, justificativa}`. Se a chamada
   falhar, a denúncia segue sem classificação automática (não bloqueia o
   fluxo).
6. **Agrupamento**: o backend procura um incidente existente a até 300m e
   30 minutos (configurável) da nova denúncia. Se achar, incrementa
   `n_denuncias`; se não, cria um novo incidente.
7. **Cruzamento com dados externos**: para o centro do incidente, o backend
   busca o clima atual (Open-Meteo) e verifica se há foco de calor FIRMS
   recente (<6h) e próximo (<1km).
8. **Score de prioridade**: regra transparente soma pesos de nº de
   denúncias, foco de satélite, vento, umidade e proximidade de área
   sensível (este último ainda não implementado no MVP).
9. **Resumo gerado pela IA**: o Claude recebe os números já calculados e
   escreve um resumo de até 3 frases para o operador.
10. **Dashboard**: lista os incidentes ordenados por score e mostra o mapa de
    calor. O operador muda o status manualmente: `nova` → `em_deslocamento`
    → `controlada` → `encerrada`.

## Avisos e limites (by design)

- O app nunca afirma "é incêndio" com certeza absoluta — a triagem devolve
  uma confiança, e cabe ao operador humano confirmar.
- O 193 é sempre o canal oficial de emergência; a plataforma é apoio à
  Defesa Civil / Meio Ambiente municipal, não substituto do Corpo de
  Bombeiros (estadual em SP).
- Dados sensíveis (foto, localização) seguem LGPD — ver observações de
  retenção/anonimização quando a denúncia anônima for implementada.
