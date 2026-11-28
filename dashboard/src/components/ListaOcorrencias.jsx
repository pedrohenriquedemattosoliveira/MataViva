import CardIncidente from "./CardIncidente.jsx";

export default function ListaOcorrencias({ incidentes, onAtualizarStatus }) {
  if (incidentes.length === 0) {
    return <p className="text-sm text-gray-500">Nenhum incidente registrado ainda.</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {incidentes.map((incidente) => (
        <CardIncidente key={incidente.id} incidente={incidente} onAtualizarStatus={onAtualizarStatus} />
      ))}
    </ul>
  );
}
