import CardIncidente from "./CardIncidente.jsx";

export default function ListaOcorrencias({
  incidentes,
  onAtualizarStatus,
  onSelecionar,
  mensagemVazia = "Nenhum incidente registrado ainda.",
}) {
  if (incidentes.length === 0) {
    return <p className="glass px-4 py-3 text-sm text-slate-400">{mensagemVazia}</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {incidentes.map((incidente) => (
        <CardIncidente
          key={incidente.id}
          incidente={incidente}
          onAtualizarStatus={onAtualizarStatus}
          onSelecionar={onSelecionar}
        />
      ))}
    </ul>
  );
}
