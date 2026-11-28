const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export async function enviarDenuncia({ latitude, longitude, tipoInformado, descricao, foto }) {
  const formData = new FormData();
  formData.append("latitude", String(latitude));
  formData.append("longitude", String(longitude));
  if (tipoInformado) formData.append("tipo_informado", tipoInformado);
  if (descricao) formData.append("descricao", descricao);
  formData.append("foto", {
    uri: foto.uri,
    name: foto.fileName || "denuncia.jpg",
    type: foto.mimeType || "image/jpeg",
  });

  const resposta = await fetch(`${API_BASE_URL}/denuncias`, {
    method: "POST",
    body: formData,
  });

  if (!resposta.ok) {
    let erro = {};
    try {
      erro = await resposta.json();
    } catch {
      erro = {};
    }
    throw new Error(erro.detail || "Não foi possível enviar a denúncia. Tente novamente.");
  }

  return resposta.json();
}
