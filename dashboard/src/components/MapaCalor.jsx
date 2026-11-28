import L from "leaflet";
import "leaflet.heat";
import { useEffect, useRef } from "react";

const CENTRO_COTIA = [-23.6039, -46.9186];

export default function MapaCalor({ incidentes }) {
  const containerRef = useRef(null);
  const mapaRef = useRef(null);
  const camadaCalorRef = useRef(null);
  const marcadoresRef = useRef([]);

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

    const pontos = incidentes.map((incidente) => [
      incidente.latitude,
      incidente.longitude,
      Math.max(incidente.score / 100, 0.1),
    ]);

    camadaCalorRef.current = L.heatLayer(pontos, { radius: 35, blur: 25 }).addTo(mapaRef.current);

    marcadoresRef.current.forEach((marcador) => mapaRef.current.removeLayer(marcador));
    marcadoresRef.current = incidentes.map((incidente) =>
      L.circleMarker([incidente.latitude, incidente.longitude], {
        radius: 6,
        color: incidente.score >= 60 ? "#dc2626" : "#15803d",
        fillOpacity: 0.8,
      })
        .bindPopup(
          `<strong>Incidente #${incidente.id}</strong><br/>Score: ${incidente.score}<br/>Status: ${incidente.status}`
        )
        .addTo(mapaRef.current)
    );
  }, [incidentes]);

  return <div ref={containerRef} className="h-full w-full rounded-lg" />;
}
