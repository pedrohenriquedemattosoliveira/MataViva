export function criarInputFoto(onFotoSelecionada, usarCamera = false) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  if (usarCamera) input.capture = "environment";
  input.className = "hidden";

  input.addEventListener("change", () => {
    const arquivo = input.files?.[0];
    if (arquivo) onFotoSelecionada(arquivo);
  });

  return input;
}
