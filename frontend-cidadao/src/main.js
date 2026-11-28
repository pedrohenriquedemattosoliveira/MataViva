import "./styles.css";
import { criarInputFoto } from "./camera.js";
import { obterLocalizacaoAtual } from "./geolocation.js";
import { enviarDenuncia } from "./api.js";

const app = document.getElementById("app");

const STATUS_LABEL = {
  nova: "Nova — aguardando triagem",
  em_deslocamento: "Em deslocamento",
  controlada: "Controlada",
  encerrada: "Encerrada",
  descartada: "Descartada",
};

let fotoSelecionada = null;
let localizacao = null;

function renderFormulario() {
  app.innerHTML = `
    <header class="sticky top-0 z-10 bg-alerta px-4 py-3 text-center text-sm font-semibold text-white shadow-md">
      Em emergência, ligue 193 (Corpo de Bombeiros)
    </header>

    <main class="flex-1 px-4 py-6">
      <h1 class="text-xl font-bold text-cotia">MataViva</h1>
      <p class="mt-1 text-sm text-gray-600">
        Denuncie um incêndio em vegetação. Esta é uma ferramenta de apoio à
        Defesa Civil — <strong>não substitui o 193</strong>.
      </p>
      <p class="mt-2 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
        ⚠️ Não se aproxime do fogo. Mantenha distância segura ao fotografar.
      </p>

      <form id="form-denuncia" class="mt-6 flex flex-col gap-4">
        <div>
          <label class="block text-sm font-medium">Foto do local</label>
          <div class="mt-1 flex gap-2">
            <button type="button" id="btn-escolher-foto"
              class="flex-1 rounded-md border border-gray-300 bg-white px-3 py-3 text-sm text-gray-700">
              Escolher foto
            </button>
            <button type="button" id="btn-tirar-foto"
              class="flex-1 rounded-md bg-gray-100 px-3 py-3 text-sm text-gray-700">
              Tirar foto
            </button>
          </div>
          <img id="preview-foto" alt="Pré-visualização da foto selecionada"
            class="mt-2 hidden w-full rounded-md object-cover" />
        </div>

        <div>
          <label class="block text-sm font-medium">Localização</label>
          <button type="button" id="btn-localizacao"
            class="mt-1 w-full rounded-md bg-gray-100 py-2 text-sm">
            Usar minha localização atual
          </button>
          <p id="status-localizacao" class="mt-1 text-xs text-gray-500"></p>
        </div>

        <div>
          <label class="block text-sm font-medium" for="tipo">Tipo</label>
          <select id="tipo" name="tipo" class="mt-1 w-full rounded-md border border-gray-300 p-2 text-sm">
            <option value="vegetacao">Incêndio em vegetação</option>
            <option value="lixo">Queima de lixo</option>
            <option value="outro">Outro</option>
          </select>
        </div>

        <div>
          <label class="block text-sm font-medium" for="descricao">Descrição (opcional)</label>
          <textarea id="descricao" name="descricao" rows="3"
            class="mt-1 w-full rounded-md border border-gray-300 p-2 text-sm"
            placeholder="Ex: fumaça perto da estrada, fogo se espalhando..."></textarea>
        </div>

        <p id="erro" class="hidden text-sm text-alerta"></p>

        <button type="submit" id="btn-enviar"
          class="rounded-md bg-cotia py-3 text-sm font-semibold text-white disabled:opacity-50">
          Enviar denúncia
        </button>
      </form>
    </main>
  `;

  const aoSelecionarFoto = (arquivo) => {
    fotoSelecionada = arquivo;
    const preview = document.getElementById("preview-foto");
    preview.src = URL.createObjectURL(arquivo);
    preview.classList.remove("hidden");
  };
  const inputEscolherFoto = criarInputFoto(aoSelecionarFoto);
  const inputCamera = criarInputFoto(aoSelecionarFoto, true);
  document.body.append(inputEscolherFoto, inputCamera);

  document.getElementById("btn-escolher-foto").addEventListener("click", () => inputEscolherFoto.click());
  document.getElementById("btn-tirar-foto").addEventListener("click", () => inputCamera.click());

  document.getElementById("btn-localizacao").addEventListener("click", async () => {
    const statusEl = document.getElementById("status-localizacao");
    statusEl.textContent = "Obtendo localização...";
    try {
      localizacao = await obterLocalizacaoAtual();
      statusEl.textContent = `Localização obtida (±precisão do GPS do aparelho).`;
    } catch (erro) {
      statusEl.textContent = "Não foi possível obter a localização. Verifique as permissões.";
    }
  });

  document.getElementById("form-denuncia").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const erroEl = document.getElementById("erro");
    erroEl.classList.add("hidden");

    if (!fotoSelecionada) {
      erroEl.textContent = "Adicione uma foto do local.";
      erroEl.classList.remove("hidden");
      return;
    }
    if (!localizacao) {
      erroEl.textContent = "Use sua localização atual antes de enviar.";
      erroEl.classList.remove("hidden");
      return;
    }

    const botaoEnviar = document.getElementById("btn-enviar");
    botaoEnviar.disabled = true;
    botaoEnviar.textContent = "Enviando...";

    try {
      const resultado = await enviarDenuncia({
        latitude: localizacao.latitude,
        longitude: localizacao.longitude,
        tipoInformado: document.getElementById("tipo").value,
        descricao: document.getElementById("descricao").value,
        foto: fotoSelecionada,
      });
      renderConfirmacao(resultado);
    } catch (erro) {
      erroEl.textContent = erro.message;
      erroEl.classList.remove("hidden");
      botaoEnviar.disabled = false;
      botaoEnviar.textContent = "Enviar denúncia";
    }
  });
}

function renderConfirmacao(denuncia) {
  app.innerHTML = `
    <header class="sticky top-0 z-10 bg-alerta px-4 py-3 text-center text-sm font-semibold text-white shadow-md">
      Em emergência, ligue 193 (Corpo de Bombeiros)
    </header>

    <main class="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
      <div class="text-5xl">✅</div>
      <h1 class="mt-4 text-xl font-bold text-cotia">Denúncia enviada</h1>
      <p class="mt-2 text-sm text-gray-600">
        Protocolo #${denuncia.id} — status atual:
        <strong>${STATUS_LABEL[denuncia.status] ?? denuncia.status}</strong>.
      </p>
      <p class="mt-1 text-sm text-gray-600">
        A Defesa Civil de Cotia receberá esta denúncia agrupada com outras
        próximas, se houver.
      </p>
      <button id="btn-nova" class="mt-6 rounded-md bg-cotia px-4 py-2 text-sm font-semibold text-white">
        Enviar outra denúncia
      </button>
    </main>
  `;

  document.getElementById("btn-nova").addEventListener("click", () => {
    fotoSelecionada = null;
    localizacao = null;
    renderFormulario();
  });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").catch(() => {});
  });
}

renderFormulario();
