const STATUS_LABEL = {
  nova: "Nova",
  em_deslocamento: "Em deslocamento",
  controlada: "Controlada",
  encerrada: "Encerrada",
  descartada: "Descartada",
};

const PROXIMO_STATUS = {
  nova: "em_deslocamento",
  em_deslocamento: "controlada",
  controlada: "encerrada",
};

const ROTULOS_SCORE = {
  n_denuncias: "Denúncias",
  foco_satelite_proximo: "Foco de satélite próximo",
  vento: "Vento",
  umidade: "Umidade",
  proximidade_sensivel: "Proximidade de área sensível",
  total: "Total",
};

function formatarData(data) {
  if (!data) return "Não informado";
  const dataFormatada = new Date(data);
  return Number.isNaN(dataFormatada.getTime())
    ? "Não informado"
    : dataFormatada.toLocaleString("pt-BR");
}

function formatarBooleano(valor) {
  if (valor === null || valor === undefined) return "Não avaliado";
  return valor ? "Sim" : "Não";
}

export default function DetalheIncidente({ incidente, onVoltar, onAtualizarStatus }) {
  const proximoStatus = PROXIMO_STATUS[incidente.status];

  const cancelarOcorrencia = () => {
    if (window.confirm("Cancelar esta ocorrência? Use para falso alarme ou duplicata.")) {
      onAtualizarStatus(incidente.id, "descartada");
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <button
        onClick={onVoltar}
        className="glass-pill mb-4 px-4 py-2 text-sm font-semibold text-slate-200 transition-all duration-150 hover:text-white active:scale-95"
      >
        ← Voltar
      </button>

      <div className="glass mb-4 flex flex-wrap items-start justify-between gap-3 p-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-slate-500">Detalhes do incidente</p>
          <h2 className="text-2xl font-bold text-cotia">Incidente #{incidente.id}</h2>
          <p className="mt-1 text-sm text-slate-400">
            Status: {STATUS_LABEL[incidente.status] ?? incidente.status}
          </p>
        </div>
        {proximoStatus && (
          <div className="flex gap-2">
            <button
              onClick={cancelarOcorrencia}
              className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-slate-400 transition-all duration-150 hover:border-alerta/40 hover:text-alerta active:scale-95"
            >
              Cancelar ocorrência
            </button>
            <button
              onClick={() => onAtualizarStatus(incidente.id, proximoStatus)}
              className="rounded-full bg-cotia px-4 py-2 text-sm font-semibold text-fundo-950 shadow-glow transition-all duration-150 hover:bg-cotia/90 hover:shadow-none active:scale-95"
            >
              Marcar como {STATUS_LABEL[proximoStatus].toLowerCase()}
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="glass p-5">
          <h3 className="mb-3 font-semibold text-slate-100">Resumo</h3>
          <p className="text-sm leading-6 text-slate-300">
            {incidente.resumo_ia || "Resumo ainda não gerado."}
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-slate-500">Prioridade (score)</dt>
              <dd className="font-mono font-semibold text-slate-100">
                {Number(incidente.score).toFixed(0)} / 100
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Denúncias agrupadas</dt>
              <dd className="font-mono font-semibold text-slate-100">{incidente.n_denuncias}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Criado em</dt>
              <dd className="font-semibold text-slate-100">{formatarData(incidente.criado_em)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Atualizado em</dt>
              <dd className="font-semibold text-slate-100">{formatarData(incidente.atualizado_em)}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-500">Localização</dt>
              <dd className="font-mono font-semibold text-slate-100">
                {Number(incidente.latitude).toFixed(5)}, {Number(incidente.longitude).toFixed(5)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="glass p-5">
          <h3 className="mb-3 font-semibold text-slate-100">Composição do score</h3>
          {incidente.score_detalhe ? (
            <dl className="space-y-2 text-sm">
              {Object.entries(incidente.score_detalhe).map(([chave, valor]) => (
                <div key={chave} className="flex justify-between gap-4 border-b border-white/10 pb-2">
                  <dt className="text-slate-400">{ROTULOS_SCORE[chave] ?? chave}</dt>
                  <dd className="font-mono font-semibold text-slate-100">{Number(valor).toFixed(1)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-slate-500">Detalhamento do score indisponível.</p>
          )}
        </section>
      </div>

      <section className="glass mt-4 p-5">
        <h3 className="mb-3 font-semibold text-slate-100">
          Denúncias vinculadas ({incidente.denuncias?.length ?? 0})
        </h3>
        {incidente.denuncias?.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {incidente.denuncias.map((denuncia) => (
              <li
                key={denuncia.id}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
              >
                <div className="flex flex-wrap justify-between gap-2 text-sm">
                  <strong className="text-slate-100">Denúncia #{denuncia.id}</strong>
                  <span className="font-mono text-slate-500">{formatarData(denuncia.criado_em)}</span>
                </div>
                <dl className="mt-3 space-y-2 text-sm">
                  <div>
                    <dt className="text-slate-500">Tipo informado</dt>
                    <dd className="text-slate-200">{denuncia.tipo_informado || "Não informado"}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Descrição</dt>
                    <dd className="text-slate-200">{denuncia.descricao || "Sem descrição."}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Triagem por IA</dt>
                    <dd className="text-slate-200">
                      {denuncia.tipo_ia || "Não classificada"} · Incêndio:{" "}
                      {formatarBooleano(denuncia.e_incendio)}
                      {denuncia.confianca !== null && denuncia.confianca !== undefined
                        ? ` · Confiança: ${(denuncia.confianca * 100).toFixed(0)}%`
                        : ""}
                    </dd>
                  </div>
                  {denuncia.justificativa && (
                    <div>
                      <dt className="text-slate-500">Justificativa da IA</dt>
                      <dd className="text-slate-200">{denuncia.justificativa}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-slate-500">Localização</dt>
                    <dd className="font-mono text-slate-200">
                      {Number(denuncia.latitude).toFixed(5)}, {Number(denuncia.longitude).toFixed(5)}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Este incidente não possui denúncias vinculadas.</p>
        )}
      </section>
    </div>
  );
}
