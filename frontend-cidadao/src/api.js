const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export async function enviarDenuncia({ latitude, longitude, tipoInformado, descricao, foto }) {
  const formData = new FormData();
  formData.append("latitude", latitude);
  formData.append("longitude", longitude);
  if (tipoInformado) formData.append("tipo_informado", tipoInformado);
  if (descricao) formData.append("descricao", descricao);
  formData.append("foto", foto);

  const resposta = await fetch(`${API_BASE_URL}/denuncias`, {
    method: "POST",
    body: formData,
  });

  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => ({}));
    throw new Error(erro.detail || "Não foi possível enviar a denúncia. Tente novamente.");
  }

  return resposta.json();
}
