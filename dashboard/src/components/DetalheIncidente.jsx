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

  return (
    <div className="mx-auto max-w-5xl">
      <button
        onClick={onVoltar}
        className="mb-4 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm"
      >
        ← Voltar
      </button>

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-lg bg-white p-5 shadow">
        <div>
          <p className="text-sm text-gray-500">Detalhes do incidente</p>
          <h2 className="text-2xl font-bold text-cotia">Incidente #{incidente.id}</h2>
          <p className="mt-1 text-sm text-gray-600">
            Status: {STATUS_LABEL[incidente.status] ?? incidente.status}
          </p>
        </div>
        {proximoStatus && (
          <button
            onClick={() => onAtualizarStatus(incidente.id, proximoStatus)}
            className="rounded-md bg-cotia px-4 py-2 text-sm font-semibold text-white"
          >
            Marcar como {STATUS_LABEL[proximoStatus].toLowerCase()}
          </button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-lg bg-white p-5 shadow">
          <h3 className="mb-3 font-semibold text-gray-800">Resumo</h3>
          <p className="text-sm leading-6 text-gray-700">
            {incidente.resumo_ia || "Resumo ainda não gerado."}
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-gray-500">Prioridade (score)</dt>
              <dd className="font-semibold">{Number(incidente.score).toFixed(0)} / 100</dd>
            </div>
            <div>
              <dt className="text-gray-500">Denúncias agrupadas</dt>
              <dd className="font-semibold">{incidente.n_denuncias}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Criado em</dt>
              <dd className="font-semibold">{formatarData(incidente.criado_em)}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Atualizado em</dt>
              <dd className="font-semibold">{formatarData(incidente.atualizado_em)}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-gray-500">Localização</dt>
              <dd className="font-semibold">
                {Number(incidente.latitude).toFixed(5)}, {Number(incidente.longitude).toFixed(5)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-lg bg-white p-5 shadow">
          <h3 className="mb-3 font-semibold text-gray-800">Composição do score</h3>
          {incidente.score_detalhe ? (
            <dl className="space-y-2 text-sm">
              {Object.entries(incidente.score_detalhe).map(([chave, valor]) => (
                <div key={chave} className="flex justify-between gap-4 border-b border-gray-100 pb-2">
                  <dt className="text-gray-600">{ROTULOS_SCORE[chave] ?? chave}</dt>
                  <dd className="font-semibold">{Number(valor).toFixed(1)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-gray-500">Detalhamento do score indisponível.</p>
          )}
        </section>
      </div>

      <section className="mt-4 rounded-lg bg-white p-5 shadow">
        <h3 className="mb-3 font-semibold text-gray-800">
          Denúncias vinculadas ({incidente.denuncias?.length ?? 0})
        </h3>
        {incidente.denuncias?.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {incidente.denuncias.map((denuncia) => (
              <li key={denuncia.id} className="rounded-md border border-gray-200 p-4">
                <div className="flex flex-wrap justify-between gap-2 text-sm">
                  <strong>Denúncia #{denuncia.id}</strong>
                  <span className="text-gray-500">{formatarData(denuncia.criado_em)}</span>
                </div>
                <dl className="mt-3 space-y-2 text-sm">
                  <div>
                    <dt className="text-gray-500">Tipo informado</dt>
                    <dd>{denuncia.tipo_informado || "Não informado"}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Descrição</dt>
                    <dd>{denuncia.descricao || "Sem descrição."}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Triagem por IA</dt>
                    <dd>
                      {denuncia.tipo_ia || "Não classificada"} · Incêndio:{" "}
                      {formatarBooleano(denuncia.e_incendio)}
                      {denuncia.confianca !== null && denuncia.confianca !== undefined
                        ? ` · Confiança: ${(denuncia.confianca * 100).toFixed(0)}%`
                        : ""}
                    </dd>
                  </div>
                  {denuncia.justificativa && (
                    <div>
                      <dt className="text-gray-500">Justificativa da IA</dt>
                      <dd>{denuncia.justificativa}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-gray-500">Localização</dt>
                    <dd>
                      {Number(denuncia.latitude).toFixed(5)}, {Number(denuncia.longitude).toFixed(5)}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-500">Este incidente não possui denúncias vinculadas.</p>
        )}
      </section>
    </div>
  );
}
