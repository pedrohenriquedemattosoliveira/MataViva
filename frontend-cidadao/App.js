import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { enviarDenuncia } from "./src/api.js";

const TIPOS_OCORRENCIA = [
  { valor: "vegetacao", rotulo: "Incêndio em vegetação" },
  { valor: "lixo", rotulo: "Queima de lixo" },
  { valor: "outro", rotulo: "Outro" },
];

async function otimizarFoto(asset) {
  const maiorDimensao = Math.max(asset.width || 0, asset.height || 0);
  const contexto = ImageManipulator.manipulate(asset.uri);

  if (maiorDimensao > 1600) {
    const fator = 1600 / maiorDimensao;
    contexto.resize({
      width: Math.round(asset.width * fator),
      height: Math.round(asset.height * fator),
    });
  }

  const imagemRenderizada = await contexto.renderAsync();
  const imagemJpeg = await imagemRenderizada.saveAsync({
    format: ImageManipulator.SaveFormat.JPEG,
    compress: 0.8,
  });

  return {
    uri: imagemJpeg.uri,
    width: imagemJpeg.width,
    height: imagemJpeg.height,
    mimeType: "image/jpeg",
    fileName: `denuncia-${Date.now()}.jpg`,
  };
}

function Botao({ titulo, aoPressionar, estilo, textoEstilo, desabilitado = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: desabilitado }}
      disabled={desabilitado}
      onPress={aoPressionar}
      style={({ pressed }) => [
        styles.botao,
        estilo,
        pressed && !desabilitado && styles.botaoPressionado,
        desabilitado && styles.botaoDesabilitado,
      ]}
    >
      <Text style={[styles.textoBotao, textoEstilo]}>{titulo}</Text>
    </Pressable>
  );
}

export default function App() {
  const [foto, setFoto] = useState(null);
  const [localizacao, setLocalizacao] = useState(null);
  const [statusLocalizacao, setStatusLocalizacao] = useState("");
  const [tipoInformado, setTipoInformado] = useState("vegetacao");
  const [descricao, setDescricao] = useState("");
  const [erro, setErro] = useState("");
  const [carregandoFoto, setCarregandoFoto] = useState(false);
  const [carregandoLocalizacao, setCarregandoLocalizacao] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [denunciaEnviada, setDenunciaEnviada] = useState(null);

  const selecionarFoto = async (origem) => {
    setErro("");
    setCarregandoFoto(true);

    try {
      const permissao =
        origem === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissao.granted) {
        setErro(
          origem === "camera"
            ? "Permita o acesso à câmera para fotografar o local."
            : "Permita o acesso às fotos para escolher uma imagem."
        );
        return;
      }

      const resultado =
        origem === "camera"
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ["images"],
              quality: 0.85,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ["images"],
              quality: 0.85,
            });

      const asset = resultado.canceled ? null : resultado.assets?.[0];
      if (asset) setFoto(await otimizarFoto(asset));
    } catch (erroFoto) {
      setErro(erroFoto.message || "Não foi possível carregar a foto.");
    } finally {
      setCarregandoFoto(false);
    }
  };

  const obterLocalizacao = async () => {
    setErro("");
    setCarregandoLocalizacao(true);
    setStatusLocalizacao("Obtendo localização...");

    try {
      const permissao = await Location.requestForegroundPermissionsAsync();
      if (!permissao.granted) {
        throw new Error("Permita o acesso à localização para registrar a ocorrência.");
      }

      const posicao = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      setLocalizacao({
        latitude: posicao.coords.latitude,
        longitude: posicao.coords.longitude,
      });

      const precisao = posicao.coords.accuracy;
      setStatusLocalizacao(
        precisao
          ? `Localização obtida (precisão aproximada de ${Math.round(precisao)} m).`
          : "Localização obtida."
      );
    } catch (erroLocalizacao) {
      setLocalizacao(null);
      setStatusLocalizacao("");
      setErro(erroLocalizacao.message || "Não foi possível obter a localização.");
    } finally {
      setCarregandoLocalizacao(false);
    }
  };

  const enviar = async () => {
    setErro("");

    if (!foto) {
      setErro("Adicione uma foto do local.");
      return;
    }
    if (!localizacao) {
      setErro("Use sua localização atual antes de enviar.");
      return;
    }

    setEnviando(true);
    try {
      const resultado = await enviarDenuncia({
        latitude: localizacao.latitude,
        longitude: localizacao.longitude,
        tipoInformado,
        descricao,
        foto,
      });
      setDenunciaEnviada(resultado);
    } catch (erroEnvio) {
      setErro(erroEnvio.message || "Não foi possível enviar a denúncia. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  };

  const enviarOutraDenuncia = () => {
    setFoto(null);
    setLocalizacao(null);
    setStatusLocalizacao("");
    setTipoInformado("vegetacao");
    setDescricao("");
    setErro("");
    setDenunciaEnviada(null);
  };

  return (
    <SafeAreaView style={styles.areaSegura}>
      <StatusBar style="dark" backgroundColor="#f9fafb" />
      <KeyboardAvoidingView
        style={styles.teclado}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.avisoEmergencia}>
          <Text style={styles.textoAvisoEmergencia}>
            Em emergência, ligue 193 (Corpo de Bombeiros)
          </Text>
        </View>

        {denunciaEnviada ? (
          <View style={styles.confirmacao}>
            <Text style={styles.iconeConfirmacao}>✓</Text>
            <Text style={styles.titulo}>Denúncia enviada</Text>
            <Text style={styles.textoCentralizado}>
              Protocolo #{denunciaEnviada.id} — status atual:{" "}
              <Text style={styles.textoForte}>{denunciaEnviada.status}</Text>.
            </Text>
            <Text style={styles.textoCentralizado}>
              A Defesa Civil receberá esta denúncia agrupada com outras próximas, se houver.
            </Text>
            <Botao
              titulo="Enviar outra denúncia"
              aoPressionar={enviarOutraDenuncia}
              estilo={styles.botaoPrincipal}
            />
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.conteudo}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.titulo}>MataViva</Text>
            <Text style={styles.textoIntro}>
              Denuncie um incêndio em vegetação. Esta é uma ferramenta de apoio à Defesa Civil e{" "}
              <Text style={styles.textoForte}>não substitui o 193</Text>.
            </Text>

            <View style={styles.avisoSeguranca}>
              <Text style={styles.textoAvisoSeguranca}>
                Não se aproxime do fogo. Mantenha distância segura ao fotografar.
              </Text>
            </View>

            <Text style={styles.rotulo}>Foto do local</Text>
            <View style={styles.linhaBotoes}>
              <Botao
                titulo="Escolher foto"
                aoPressionar={() => selecionarFoto("biblioteca")}
                estilo={styles.botaoSecundario}
                textoEstilo={styles.textoBotaoEscuro}
                desabilitado={carregandoFoto}
              />
              <Botao
                titulo="Tirar foto"
                aoPressionar={() => selecionarFoto("camera")}
                estilo={styles.botaoSecundario}
                textoEstilo={styles.textoBotaoEscuro}
                desabilitado={carregandoFoto}
              />
            </View>
            {carregandoFoto && <ActivityIndicator color="#15803d" style={styles.indicador} />}
            {foto && (
              <View style={styles.previaContainer}>
                <Image source={{ uri: foto.uri }} style={styles.previaFoto} />
                <Botao
                  titulo="Remover foto"
                  aoPressionar={() => setFoto(null)}
                  estilo={styles.botaoRemover}
                  textoEstilo={styles.textoBotaoRemover}
                />
              </View>
            )}

            <Text style={[styles.rotulo, styles.rotuloComMargem]}>Localização</Text>
            <Botao
              titulo={carregandoLocalizacao ? "Obtendo localização..." : "Usar minha localização atual"}
              aoPressionar={obterLocalizacao}
              estilo={styles.botaoSecundarioLargo}
              textoEstilo={styles.textoBotaoEscuro}
              desabilitado={carregandoLocalizacao}
            />
            {statusLocalizacao ? (
              <Text style={styles.statusLocalizacao}>{statusLocalizacao}</Text>
            ) : null}

            <Text style={[styles.rotulo, styles.rotuloComMargem]}>Tipo de incêndio</Text>
            <View accessibilityRole="radiogroup" style={styles.opcoesTipo}>
              {TIPOS_OCORRENCIA.map((tipo) => {
                const selecionado = tipoInformado === tipo.valor;
                return (
                  <Pressable
                    key={tipo.valor}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selecionado }}
                    onPress={() => setTipoInformado(tipo.valor)}
                    style={[
                      styles.opcaoTipo,
                      selecionado && styles.opcaoTipoSelecionada,
                    ]}
                  >
                    <View
                      style={[
                        styles.radioTipo,
                        selecionado && styles.radioTipoSelecionado,
                      ]}
                    >
                      {selecionado && <View style={styles.radioTipoMarcador} />}
                    </View>
                    <Text
                      style={[
                        styles.textoOpcaoTipo,
                        selecionado && styles.textoOpcaoTipoSelecionada,
                      ]}
                    >
                      {tipo.rotulo}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.rotulo, styles.rotuloComMargem]}>Descrição (opcional)</Text>
            <TextInput
              accessibilityLabel="Descrição da ocorrência"
              multiline
              maxLength={500}
              onChangeText={setDescricao}
              placeholder="Ex.: fumaça perto da estrada, fogo se espalhando..."
              placeholderTextColor="#6b7280"
              style={styles.campoDescricao}
              textAlignVertical="top"
              value={descricao}
            />

            {erro ? <Text style={styles.erro}>{erro}</Text> : null}

            <Botao
              titulo={enviando ? "Enviando..." : "Enviar denúncia"}
              aoPressionar={enviar}
              estilo={styles.botaoPrincipal}
              desabilitado={enviando}
            />
            {enviando && <ActivityIndicator color="#15803d" style={styles.indicador} />}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  areaSegura: {
    flex: 1,
    backgroundColor: "#f9fafb",
  },
  teclado: {
    flex: 1,
  },
  avisoEmergencia: {
    backgroundColor: "#dc2626",
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: "center",
  },
  textoAvisoEmergencia: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  conteudo: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
  },
  titulo: {
    color: "#15803d",
    fontSize: 24,
    fontWeight: "700",
  },
  textoIntro: {
    color: "#4b5563",
    fontSize: 15,
    lineHeight: 22,
    marginTop: 6,
  },
  textoForte: {
    fontWeight: "700",
  },
  avisoSeguranca: {
    backgroundColor: "#fffbeb",
    borderRadius: 8,
    marginTop: 14,
    marginBottom: 20,
    padding: 12,
  },
  textoAvisoSeguranca: {
    color: "#92400e",
    fontSize: 14,
    lineHeight: 20,
  },
  rotulo: {
    color: "#111827",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
  },
  rotuloComMargem: {
    marginTop: 22,
  },
  linhaBotoes: {
    flexDirection: "row",
    gap: 10,
  },
  botao: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  botaoPressionado: {
    opacity: 0.82,
  },
  botaoDesabilitado: {
    opacity: 0.55,
  },
  botaoSecundario: {
    flex: 1,
    backgroundColor: "#f3f4f6",
  },
  botaoSecundarioLargo: {
    backgroundColor: "#f3f4f6",
  },
  textoBotao: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  textoBotaoEscuro: {
    color: "#374151",
  },
  previaContainer: {
    marginTop: 12,
  },
  previaFoto: {
    width: "100%",
    height: 220,
    borderRadius: 8,
    backgroundColor: "#e5e7eb",
  },
  botaoRemover: {
    alignSelf: "flex-start",
    marginTop: 6,
    paddingHorizontal: 0,
  },
  textoBotaoRemover: {
    color: "#b91c1c",
    fontSize: 13,
  },
  indicador: {
    marginTop: 12,
  },
  statusLocalizacao: {
    color: "#4b5563",
    fontSize: 12,
    marginTop: 6,
  },
  opcoesTipo: {
    gap: 8,
  },
  opcaoTipo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderColor: "#d1d5db",
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  opcaoTipoSelecionada: {
    backgroundColor: "#f0fdf4",
    borderColor: "#15803d",
  },
  radioTipo: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    borderColor: "#9ca3af",
    borderRadius: 9,
    borderWidth: 2,
  },
  radioTipoSelecionado: {
    borderColor: "#15803d",
  },
  radioTipoMarcador: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#15803d",
  },
  textoOpcaoTipo: {
    color: "#374151",
    fontSize: 14,
  },
  textoOpcaoTipoSelecionada: {
    color: "#166534",
    fontWeight: "600",
  },
  campoDescricao: {
    minHeight: 96,
    borderColor: "#d1d5db",
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: "#ffffff",
    color: "#111827",
    fontSize: 14,
    padding: 12,
  },
  erro: {
    color: "#dc2626",
    fontSize: 14,
    marginTop: 12,
  },
  botaoPrincipal: {
    backgroundColor: "#15803d",
    marginTop: 20,
  },
  confirmacao: {
    flex: 1,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  iconeConfirmacao: {
    color: "#15803d",
    fontSize: 54,
    fontWeight: "700",
  },
  textoCentralizado: {
    color: "#4b5563",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 12,
    textAlign: "center",
  },
});
