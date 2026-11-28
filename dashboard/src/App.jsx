import { useCallback, useEffect, useState } from "react";
import { atualizarStatusIncidente, listarFocos, listarIncidentes } from "./api.js";
import DetalheIncidente from "./components/DetalheIncidente.jsx";
import ListaOcorrencias from "./components/ListaOcorrencias.jsx";
import MapaCalor from "./components/MapaCalor.jsx";
import OcorrenciasFinalizadas from "./components/OcorrenciasFinalizadas.jsx";

const INTERVALO_ATUALIZACAO_MS = 15000;
const STATUS_FINALIZADOS = new Set(["encerrada", "descartada"]);

export default function App() {
  const [incidentes, setIncidentes] = useState([]);
  const [focos, setFocos] = useState([]);
  const [erro, setErro] = useState(null);
  const [tela, setTela] = useState("ativas");
  const [incidenteSelecionadoId, setIncidenteSelecionadoId] = useState(null);

  const incidentesAtivos = incidentes.filter(
    (incidente) => !STATUS_FINALIZADOS.has(incidente.status)
  );
  const incidentesFinalizados = incidentes.filter((incidente) =>
    STATUS_FINALIZADOS.has(incidente.status)
  );
  const incidenteSelecionado = incidentes.find(
    (incidente) => incidente.id === incidenteSelecionadoId
  );

  const carregarIncidentes = useCallback(async () => {
    try {
      const dados = await listarIncidentes();
      setIncidentes(dados.sort((a, b) => b.score - a.score));
      setErro(null);
    } catch (e) {
      setErro(e.message);
    }
  }, []);

  const carregarFocos = useCallback(async () => {
    try {
      setFocos(await listarFocos());
    } catch (e) {
      // focos de satélite são um complemento do mapa de calor — uma falha aqui
      // não deve impedir o painel de mostrar as denúncias.
      console.error("Não foi possível carregar os focos de satélite.", e);
    }
  }, []);

  useEffect(() => {
    carregarIncidentes();
    carregarFocos();
    const intervalo = setInterval(() => {
      carregarIncidentes();
      carregarFocos();
    }, INTERVALO_ATUALIZACAO_MS);
    return () => clearInterval(intervalo);
  }, [carregarIncidentes, carregarFocos]);

  const handleAtualizarStatus = async (incidenteId, status) => {
    await atualizarStatusIncidente(incidenteId, status);
    carregarIncidentes();
  };

  const abrirDetalhes = (incidente) => {
    setIncidenteSelecionadoId(incidente.id);
    setTela("detalhe");
  };

  const voltarDaTelaDetalhe = () => {
    setTela(STATUS_FINALIZADOS.has(incidenteSelecionado?.status) ? "finalizadas" : "ativas");
    setIncidenteSelecionadoId(null);
  };

  return (
    <div className="flex h-screen flex-col">
      <header className="bg-cotia px-6 py-3 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold">MataViva — Painel de Ocorrências</h1>
            <p className="text-xs opacity-90">
              Ferramenta de apoio à Defesa Civil / Meio Ambiente. Não substitui o 193.
            </p>
          </div>
          {tela !== "detalhe" && (
            <nav className="flex gap-2" aria-label="Navegação do painel">
              <button
                onClick={() => setTela("ativas")}
                aria-current={tela === "ativas" ? "page" : undefined}
                className={`rounded-md px-3 py-2 text-sm font-semibold ${
                  tela === "ativas" ? "bg-white text-cotia" : "bg-white/15 text-white hover:bg-white/25"
                }`}
              >
                Ativas ({incidentesAtivos.length})
              </button>
              <button
                onClick={() => setTela("finalizadas")}
                aria-current={tela === "finalizadas" ? "page" : undefined}
                className={`rounded-md px-3 py-2 text-sm font-semibold ${
                  tela === "finalizadas" ? "bg-white text-cotia" : "bg-white/15 text-white hover:bg-white/25"
                }`}
              >
                Finalizadas ({incidentesFinalizados.length})
              </button>
            </nav>
          )}
        </div>
      </header>

      {erro && <p className="bg-red-50 px-6 py-2 text-sm text-alerta">{erro}</p>}

      <main className="flex-1 overflow-y-auto p-4">
        {tela === "ativas" && (
          <div className="flex min-h-full gap-4">
            <section className="min-h-[28rem] w-2/3 rounded-lg bg-white p-2 shadow">
              <MapaCalor incidentes={incidentesAtivos} focos={focos} />
            </section>

            <section className="w-1/3 overflow-y-auto">
              <h2 className="mb-3 text-sm font-semibold text-gray-700">
                Ocorrências por prioridade ({incidentesAtivos.length})
              </h2>
              <ListaOcorrencias
                incidentes={incidentesAtivos}
                onAtualizarStatus={handleAtualizarStatus}
                onSelecionar={abrirDetalhes}
              />
            </section>
          </div>
        )}

        {tela === "finalizadas" && (
          <OcorrenciasFinalizadas
            incidentes={incidentesFinalizados}
            onSelecionar={abrirDetalhes}
          />
        )}

        {tela === "detalhe" &&
          (incidenteSelecionado ? (
            <DetalheIncidente
              incidente={incidenteSelecionado}
              onVoltar={voltarDaTelaDetalhe}
              onAtualizarStatus={handleAtualizarStatus}
            />
          ) : (
            <div className="rounded-lg bg-white p-6 shadow">
              <p className="text-sm text-gray-600">Incidente não encontrado.</p>
              <button
                onClick={voltarDaTelaDetalhe}
                className="mt-4 rounded-md bg-cotia px-4 py-2 text-sm font-semibold text-white"
              >
                Voltar
              </button>
            </div>
          ))}
      </main>
    </div>
  );
}
