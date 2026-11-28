import { Platform } from "react-native";

const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");

function extrairMensagemErro(erro) {
  if (!erro) return null;
  if (typeof erro.detail === "string") return erro.detail;
  if (Array.isArray(erro.detail)) {
    return erro.detail
      .map((item) => item?.msg || item?.loc?.join(".") || JSON.stringify(item))
      .join("; ");
  }
  if (erro.detail) return JSON.stringify(erro.detail);
  return null;
}

async function anexarFoto(formData, foto) {
  const nomeArquivo = foto.fileName || "denuncia.jpg";
  const tipoArquivo = foto.mimeType || "image/jpeg";

  if (Platform.OS === "web") {
    // No navegador, o FormData nativo exige um Blob/File real — o objeto
    // {uri, name, type} (formato do React Native) só funciona em iOS/Android,
    // na web ele é convertido para a string "[object Object]".
    const resposta = await fetch(foto.uri);
    const blob = await resposta.blob();
    const arquivo = new File([blob], nomeArquivo, { type: blob.type || tipoArquivo });
    formData.append("foto", arquivo);
    return;
  }

  formData.append("foto", {
    uri: foto.uri,
    name: nomeArquivo,
    type: tipoArquivo,
  });
}

export async function enviarDenuncia({ latitude, longitude, tipoInformado, descricao, foto }) {
  const formData = new FormData();
  formData.append("latitude", String(latitude));
  formData.append("longitude", String(longitude));
  if (tipoInformado) formData.append("tipo_informado", tipoInformado);
  if (descricao) formData.append("descricao", descricao);
  await anexarFoto(formData, foto);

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
    throw new Error(
      extrairMensagemErro(erro) || "Não foi possível enviar a denúncia. Tente novamente."
    );
  }

  return resposta.json();
}
