import L from "leaflet";
import "leaflet.heat";
import { useEffect, useRef } from "react";

const CENTRO_COTIA = [-23.6039, -46.9186];

// Peso do foco de satélite no mapa de calor: usa o FRP (Fire Radiative Power,
// intensidade do foco) quando disponível, normalizado; sem FRP (ex: histórico
// do INPE), usa um peso fixo médio — ainda é um foco real, só sem essa métrica.
function pesoFoco(foco) {
  if (foco.frp == null) return 0.5;
  return Math.min(Math.max(foco.frp / 50, 0.3), 1);
}

// Tamanho do marcador cresce com o score (0-100) — prioridade mais alta
// fica visualmente maior no mapa, sem precisar abrir a lista pra saber.
function raioPorScore(score) {
  return 5 + (Math.min(Math.max(score, 0), 100) / 100) * 9; // 5px a 14px
}

// Ícone pulsante (CSS puro, ver .marcador-pulso em styles.css) pra destacar
// no mapa os incidentes novos de prioridade alta — chamam atenção sem
// precisar abrir a lista. O tamanho também escala com o score.
function gerarIconeUrgente(score) {
  const diametro = Math.round(raioPorScore(score) * 2);
  const raio = diametro / 2;
  return L.divIcon({
    className: "marcador-pulso",
    html: '<span class="anel"></span><span class="ponto"></span>',
    iconSize: [diametro, diametro],
    iconAnchor: [raio, raio],
  });
}

export default function MapaCalor({ incidentes, focos = [], onSelecionarIncidente }) {
  const containerRef = useRef(null);
  const mapaRef = useRef(null);
  const camadaCalorRef = useRef(null);
  const marcadoresRef = useRef([]);
  const marcadoresFocosRef = useRef([]);

  useEffect(() => {
    if (mapaRef.current) return;
    mapaRef.current = L.map(containerRef.current).setView(CENTRO_COTIA, 12);
    // Tiles padrão do OpenStreetMap (gratuitos, sem chave) com um filtro CSS
    // que inverte as cores pra simular um basemap escuro — ver .mapa-escuro
    // em styles.css. Evita depender de provedores que exigem API key (ex.:
    // CARTO passou a exigir chave nos tiles dark_all/basemaps.cartocdn.com).
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      className: "mapa-escuro",
      maxZoom: 19,
    }).addTo(mapaRef.current);
  }, []);

  useEffect(() => {
    if (!mapaRef.current) return;

    if (camadaCalorRef.current) {
      mapaRef.current.removeLayer(camadaCalorRef.current);
    }

    const pontosIncidentes = incidentes.map((incidente) => [
      incidente.latitude,
      incidente.longitude,
      Math.max(incidente.score / 100, 0.1),
    ]);
    const pontosFocos = focos.map((foco) => [foco.latitude, foco.longitude, pesoFoco(foco)]);

    camadaCalorRef.current = L.heatLayer([...pontosIncidentes, ...pontosFocos], {
      radius: 35,
      blur: 25,
      gradient: { 0.3: "#166534", 0.55: "#f59e0b", 0.75: "#f97316", 1: "#ef4444" },
    }).addTo(mapaRef.current);

    marcadoresRef.current.forEach((marcador) => mapaRef.current.removeLayer(marcador));
    marcadoresRef.current = incidentes.map((incidente) => {
      const urgente = incidente.score >= 60 && incidente.status === "nova";
      const marcador = urgente
        ? L.marker([incidente.latitude, incidente.longitude], {
            icon: gerarIconeUrgente(incidente.score),
          })
        : L.circleMarker([incidente.latitude, incidente.longitude], {
            radius: raioPorScore(incidente.score),
            color: "#ef4444",
            fillColor: "#ef4444",
            fillOpacity: 0.85,
            weight: 2,
          });
      return marcador
        .bindTooltip(
          `Incidente #${incidente.id} · score ${incidente.score} · ${incidente.status}`,
          { direction: "top", offset: [0, -4] }
        )
        .on("click", () => onSelecionarIncidente?.(incidente))
        .addTo(mapaRef.current);
    });

    marcadoresFocosRef.current.forEach((marcador) => mapaRef.current.removeLayer(marcador));
    marcadoresFocosRef.current = focos.map((foco) =>
      L.circleMarker([foco.latitude, foco.longitude], {
        radius: 4,
        color: "#f59e0b",
        fillColor: "#f59e0b",
        fillOpacity: 0.7,
        weight: 1,
      })
        .bindPopup(
          `<strong>Foco de satélite</strong><br/>Fonte: ${foco.fonte}<br/>Detectado em: ${new Date(foco.detectado_em).toLocaleString("pt-BR")}${foco.frp != null ? `<br/>FRP: ${foco.frp}` : ""}`
        )
        .addTo(mapaRef.current)
    );
  }, [incidentes, focos, onSelecionarIncidente]);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full rounded-lg" />
      <div className="glass pointer-events-none absolute bottom-3 left-3 z-[1000] flex flex-col gap-1.5 px-3 py-2.5 text-xs text-slate-200">
        <span className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-alerta opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-white/40 bg-alerta" />
          </span>
          Incidente de prioridade alta
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full border border-white/40 bg-alerta/85" />
          Incidente reportado
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full border border-white/40 bg-ambar" />
          Foco de satélite (NASA FIRMS)
        </span>
      </div>
    </div>
  );
}
