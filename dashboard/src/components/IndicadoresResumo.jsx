const CONFIG_INDICADORES = [
  { chave: "total", rotulo: "Ativas", cor: "border-cotia/60", corTexto: "text-cotia" },
  { chave: "altaPrioridade", rotulo: "Prioridade alta", cor: "border-alerta/60", corTexto: "text-alerta" },
  { chave: "novas", rotulo: "Novas, sem ação", cor: "border-ambar/60", corTexto: "text-ambar" },
  { chave: "denuncias", rotulo: "Denúncias recebidas", cor: "border-white/15", corTexto: "text-slate-100" },
];

export default function IndicadoresResumo({ incidentes }) {
  const total = incidentes.length;
  const altaPrioridade = incidentes.filter((i) => i.score >= 60).length;
  const novas = incidentes.filter((i) => i.status === "nova").length;
  const denuncias = incidentes.reduce((soma, i) => soma + i.n_denuncias, 0);

  const valores = { total, altaPrioridade, novas, denuncias };

  return (
    <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {CONFIG_INDICADORES.map((indicador) => (
        <div
          key={indicador.chave}
          className={`glass border-l-[3px] ${indicador.cor} px-4 py-3`}
        >
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            {indicador.rotulo}
          </p>
          <p className={`mt-1 text-3xl font-bold leading-none ${indicador.corTexto}`}>
            {valores[indicador.chave]}
          </p>
        </div>
      ))}
    </div>
  );
}
