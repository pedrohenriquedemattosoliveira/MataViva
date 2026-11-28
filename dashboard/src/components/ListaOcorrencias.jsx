import CardIncidente from "./CardIncidente.jsx";

export default function ListaOcorrencias({
  incidentes,
  onAtualizarStatus,
  onSelecionar,
  mensagemVazia = "Nenhum incidente registrado ainda.",
}) {
  if (incidentes.length === 0) {
    return <p className="text-sm text-gray-500">{mensagemVazia}</p>;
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
