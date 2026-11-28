import { useCallback, useEffect, useState } from "react";
import { atualizarStatusIncidente, listarFocos, listarIncidentes } from "./api.js";
import DetalheIncidente from "./components/DetalheIncidente.jsx";
import IndicadoresResumo from "./components/IndicadoresResumo.jsx";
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
    <div className="relative flex h-screen flex-col overflow-hidden bg-fundo-950">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="blob blob-flutua absolute -left-24 -top-32 h-[26rem] w-[26rem] rounded-full bg-cotia/15" />
        <div className="blob blob-flutua-inverso absolute -right-20 top-1/3 h-[22rem] w-[22rem] rounded-full bg-ambar/12" />
      </div>

      <header className="glass-pill relative z-10 mx-3 mt-3 flex flex-wrap items-center justify-between gap-3 px-5 py-3 sm:mx-4">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-50">
            Mata<span className="text-cotia">Viva</span>
            <span className="ml-2 font-mono text-xs font-medium uppercase tracking-wider text-slate-400">
              Painel
            </span>
          </h1>
          <p className="text-xs text-slate-400">
            Ferramenta de apoio à Defesa Civil / Meio Ambiente. Não substitui o 193.
          </p>
        </div>
        {tela !== "detalhe" && (
          <nav className="flex gap-1 rounded-full border border-white/10 bg-black/20 p-1" aria-label="Navegação do painel">
            <button
              onClick={() => setTela("ativas")}
              aria-current={tela === "ativas" ? "page" : undefined}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold transition-all duration-200 active:scale-95 ${
                tela === "ativas"
                  ? "bg-cotia text-fundo-950 shadow-glow"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              Ativas ({incidentesAtivos.length})
            </button>
            <button
              onClick={() => setTela("finalizadas")}
              aria-current={tela === "finalizadas" ? "page" : undefined}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold transition-all duration-200 active:scale-95 ${
                tela === "finalizadas"
                  ? "bg-cotia text-fundo-950 shadow-glow"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              Finalizadas ({incidentesFinalizados.length})
            </button>
          </nav>
        )}
      </header>

      {erro && (
        <p className="glass relative z-10 mx-3 mt-3 px-5 py-2 text-sm text-red-200 shadow-glow-alerta sm:mx-4" role="alert">
          {erro}
        </p>
      )}

      <main className="relative z-10 flex-1 overflow-y-auto p-3 sm:p-4 lg:overflow-hidden">
        {tela === "ativas" && (
          <div className="flex flex-col lg:h-full lg:min-h-0">
            <IndicadoresResumo incidentes={incidentesAtivos} />
            <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1 lg:flex-row">
              <section className="glass relative h-[22rem] shrink-0 p-2 lg:h-full lg:w-2/3">
                <MapaCalor
                  incidentes={incidentesAtivos}
                  focos={focos}
                  onSelecionarIncidente={abrirDetalhes}
                />
              </section>

              <section className="flex min-h-0 flex-col lg:h-full lg:w-1/3 lg:overflow-y-auto">
                <h2 className="mb-3 px-1 text-sm font-semibold uppercase tracking-wide text-slate-400">
                  Ocorrências por prioridade ({incidentesAtivos.length})
                </h2>
                <ListaOcorrencias
                  incidentes={incidentesAtivos}
                  onAtualizarStatus={handleAtualizarStatus}
                  onSelecionar={abrirDetalhes}
                />
              </section>
            </div>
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
            <div className="glass p-6">
              <p className="text-sm text-slate-300">Incidente não encontrado.</p>
              <button
                onClick={voltarDaTelaDetalhe}
                className="mt-4 rounded-full bg-cotia px-4 py-2 text-sm font-semibold text-fundo-950 shadow-glow transition-all duration-150 hover:bg-cotia/90 hover:shadow-none active:scale-95"
              >
                Voltar
              </button>
            </div>
          ))}
      </main>
    </div>
  );
}
