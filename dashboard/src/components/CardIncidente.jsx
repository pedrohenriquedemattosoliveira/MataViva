const STATUS_LABEL = {
  nova: "Nova",
  em_deslocamento: "Em deslocamento",
  controlada: "Controlada",
  encerrada: "Encerrada",
  descartada: "Descartada",
};

const STATUS_BADGE_COR = {
  nova: "border-white/10 bg-white/[0.06] text-slate-200",
  em_deslocamento: "border-ambar/30 bg-ambar/10 text-ambar",
  controlada: "border-cotia/30 bg-cotia/10 text-cotia",
  encerrada: "border-cotia/40 bg-cotia/15 text-cotia",
  descartada: "border-white/10 bg-white/[0.03] text-slate-500",
};

const PROXIMO_STATUS = {
  nova: "em_deslocamento",
  em_deslocamento: "controlada",
  controlada: "encerrada",
};

export default function CardIncidente({ incidente, onAtualizarStatus, onSelecionar }) {
  const alta = incidente.score >= 60;
  const urgente = alta && incidente.status === "nova";
  const corScore = alta ? "text-alerta" : "text-cotia";
  const proximoStatus = PROXIMO_STATUS[incidente.status];

  const cancelarOcorrencia = () => {
    if (window.confirm("Cancelar esta ocorrência? Use para falso alarme ou duplicata.")) {
      onAtualizarStatus(incidente.id, "descartada");
    }
  };

  return (
    <li
      className={`glass p-4 transition-colors duration-200 hover:border-white/20 ${
        urgente ? "border-alerta/30" : ""
      }`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
            Incidente #{incidente.id}
          </p>
          <p className={`font-mono text-3xl font-bold leading-tight ${corScore}`}>
            {incidente.score.toFixed(0)}
          </p>
        </div>
        <span
          className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
            STATUS_BADGE_COR[incidente.status] ?? STATUS_BADGE_COR.nova
          }`}
        >
          {urgente && (
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-alerta opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-alerta" />
            </span>
          )}
          {STATUS_LABEL[incidente.status] ?? incidente.status}
        </span>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-slate-300">
        {incidente.resumo_ia || "Resumo ainda não gerado."}
      </p>

      <p className="mt-2 font-mono text-xs text-slate-500">
        {incidente.n_denuncias} denúncia(s) · {incidente.latitude.toFixed(4)}, {incidente.longitude.toFixed(4)}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {onSelecionar && (
          <button
            onClick={() => onSelecionar(incidente)}
            className="rounded-full border border-cotia/40 px-3 py-1.5 text-xs font-semibold text-cotia transition-all duration-150 hover:bg-cotia/10 active:scale-95"
          >
            Ver detalhes
          </button>
        )}
        {proximoStatus && onAtualizarStatus && (
          <button
            onClick={() => onAtualizarStatus(incidente.id, proximoStatus)}
            className="rounded-full bg-cotia px-3 py-1.5 text-xs font-semibold text-fundo-950 shadow-glow transition-all duration-150 hover:bg-cotia/90 hover:shadow-none active:scale-95"
          >
            Marcar como {STATUS_LABEL[proximoStatus].toLowerCase()}
          </button>
        )}
        {proximoStatus && onAtualizarStatus && (
          <button
            onClick={cancelarOcorrencia}
            className="rounded-full border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-400 transition-all duration-150 hover:border-alerta/40 hover:text-alerta active:scale-95"
          >
            Cancelar ocorrência
          </button>
        )}
      </div>
    </li>
  );
}
