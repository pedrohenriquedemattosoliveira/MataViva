const API_BASE_URL = import.meta.env.VITE_DASHBOARD_API_BASE_URL || "http://localhost:8000";

export async function listarIncidentes() {
  const resposta = await fetch(`${API_BASE_URL}/incidentes`);
  if (!resposta.ok) throw new Error("Não foi possível carregar os incidentes.");
  return resposta.json();
}

export async function listarFocos() {
  const resposta = await fetch(`${API_BASE_URL}/focos`);
  if (!resposta.ok) throw new Error("Não foi possível carregar os focos de satélite.");
  return resposta.json();
}

export async function atualizarStatusIncidente(incidenteId, status) {
  const resposta = await fetch(`${API_BASE_URL}/incidentes/${incidenteId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!resposta.ok) throw new Error("Não foi possível atualizar o status.");
  return resposta.json();
}
