const STATUS_LABEL = {
  nova: "Nova",
  em_deslocamento: "Em deslocamento",
  controlada: "Controlada",
  encerrada: "Encerrada",
};

const PROXIMO_STATUS = {
  nova: "em_deslocamento",
  em_deslocamento: "controlada",
  controlada: "encerrada",
};

export default function CardIncidente({ incidente, onAtualizarStatus, onSelecionar }) {
  const corScore = incidente.score >= 60 ? "text-alerta" : "text-cotia";
  const proximoStatus = PROXIMO_STATUS[incidente.status];

  return (
    <li className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500">Incidente #{incidente.id}</p>
          <p className={`text-2xl font-bold ${corScore}`}>{incidente.score.toFixed(0)}</p>
        </div>
        <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium">
          {STATUS_LABEL[incidente.status] ?? incidente.status}
        </span>
      </div>

      <p className="mt-2 text-sm text-gray-700">{incidente.resumo_ia || "Resumo ainda não gerado."}</p>

      <p className="mt-2 text-xs text-gray-500">
        {incidente.n_denuncias} denúncia(s) · lat {incidente.latitude.toFixed(4)}, lon{" "}
        {incidente.longitude.toFixed(4)}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {onSelecionar && (
          <button
            onClick={() => onSelecionar(incidente)}
            className="rounded-md border border-cotia px-3 py-1.5 text-xs font-semibold text-cotia"
          >
            Ver detalhes
          </button>
        )}
        {proximoStatus && onAtualizarStatus && (
          <button
            onClick={() => onAtualizarStatus(incidente.id, proximoStatus)}
            className="rounded-md bg-cotia px-3 py-1.5 text-xs font-semibold text-white"
          >
            Marcar como {STATUS_LABEL[proximoStatus].toLowerCase()}
          </button>
        )}
      </div>
    </li>
  );
}
