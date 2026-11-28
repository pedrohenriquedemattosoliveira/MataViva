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

export default function MapaCalor({ incidentes, focos = [] }) {
  const containerRef = useRef(null);
  const mapaRef = useRef(null);
  const camadaCalorRef = useRef(null);
  const marcadoresRef = useRef([]);
  const marcadoresFocosRef = useRef([]);

  useEffect(() => {
    if (mapaRef.current) return;
    mapaRef.current = L.map(containerRef.current).setView(CENTRO_COTIA, 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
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
    }).addTo(mapaRef.current);

    marcadoresRef.current.forEach((marcador) => mapaRef.current.removeLayer(marcador));
    marcadoresRef.current = incidentes.map((incidente) =>
      L.circleMarker([incidente.latitude, incidente.longitude], {
        radius: 6,
        color: "#dc2626",
        fillColor: "#dc2626",
        fillOpacity: 0.8,
      })
        .bindPopup(
          `<strong>Incidente #${incidente.id}</strong><br/>Score: ${incidente.score}<br/>Status: ${incidente.status}`
        )
        .addTo(mapaRef.current)
    );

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
  }, [incidentes, focos]);

  return <div ref={containerRef} className="h-full w-full rounded-lg" />;
}
