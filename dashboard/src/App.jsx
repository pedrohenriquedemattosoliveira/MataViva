import { useCallback, useEffect, useState } from "react";
import { atualizarStatusIncidente, listarIncidentes } from "./api.js";
import ListaOcorrencias from "./components/ListaOcorrencias.jsx";
import MapaCalor from "./components/MapaCalor.jsx";

const INTERVALO_ATUALIZACAO_MS = 15000;

export default function App() {
  const [incidentes, setIncidentes] = useState([]);
  const [erro, setErro] = useState(null);

  const carregarIncidentes = useCallback(async () => {
    try {
      const dados = await listarIncidentes();
      setIncidentes(dados.sort((a, b) => b.score - a.score));
      setErro(null);
    } catch (e) {
      setErro(e.message);
    }
  }, []);

  useEffect(() => {
    carregarIncidentes();
    const intervalo = setInterval(carregarIncidentes, INTERVALO_ATUALIZACAO_MS);
    return () => clearInterval(intervalo);
  }, [carregarIncidentes]);

  const handleAtualizarStatus = async (incidenteId, status) => {
    await atualizarStatusIncidente(incidenteId, status);
    carregarIncidentes();
  };

  return (
    <div className="flex h-screen flex-col">
      <header className="bg-cotia px-6 py-3 text-white">
        <h1 className="text-lg font-bold">MataViva — Painel de Ocorrências</h1>
        <p className="text-xs opacity-90">
          Ferramenta de apoio à Defesa Civil / Meio Ambiente. Não substitui o 193.
        </p>
      </header>

      {erro && <p className="bg-red-50 px-6 py-2 text-sm text-alerta">{erro}</p>}

      <main className="flex flex-1 gap-4 overflow-hidden p-4">
        <section className="w-2/3 rounded-lg bg-white p-2 shadow">
          <MapaCalor incidentes={incidentes} />
        </section>

        <section className="w-1/3 overflow-y-auto">
          <h2 className="mb-3 text-sm font-semibold text-gray-700">
            Ocorrências por prioridade ({incidentes.length})
          </h2>
          <ListaOcorrencias incidentes={incidentes} onAtualizarStatus={handleAtualizarStatus} />
        </section>
      </main>
    </div>
  );
}
