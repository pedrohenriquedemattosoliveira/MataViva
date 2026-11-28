import ListaOcorrencias from "./ListaOcorrencias.jsx";

export default function OcorrenciasFinalizadas({ incidentes, onSelecionar }) {
  return (
    <section className="mx-auto max-w-5xl">
      <div className="mb-4 px-1">
        <h2 className="text-xl font-bold text-slate-50">Ocorrências finalizadas</h2>
        <p className="text-sm text-slate-400">
          Incidentes encerrados ou descartados ({incidentes.length}).
        </p>
      </div>
      <ListaOcorrencias
        incidentes={incidentes}
        onSelecionar={onSelecionar}
        mensagemVazia="Nenhuma ocorrência finalizada."
      />
    </section>
  );
}
