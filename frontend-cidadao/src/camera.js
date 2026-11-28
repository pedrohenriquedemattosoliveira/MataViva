// Usa <input type="file" accept="image/*" capture="environment"> como captura
// principal (funciona em praticamente todo navegador mobile, sem precisar
// gerenciar getUserMedia manualmente). Isto mantém a PWA simples e robusta
// para a demo do hackathon.
export function criarInputFoto(onFotoSelecionada) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.capture = "environment";
  input.className = "hidden";

  input.addEventListener("change", () => {
    const arquivo = input.files?.[0];
    if (arquivo) onFotoSelecionada(arquivo);
  });

  return input;
}
