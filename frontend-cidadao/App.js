import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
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
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import {
  useFonts,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
} from "@expo-google-fonts/outfit";
import {
  WorkSans_400Regular,
  WorkSans_500Medium,
  WorkSans_600SemiBold,
} from "@expo-google-fonts/work-sans";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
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
    format: SaveFormat.JPEG,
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

// Seção simples: cartão sólido com borda fina e sombra discreta — prioriza
// leitura rápida do formulário. O vidro (abaixo) é reservado pro aviso de
// emergência e pra confirmação, onde o efeito não compete com texto pra ler.
function Secao({ children, style, contentStyle }) {
  return (
    <View style={[estilos.secao, style]}>
      <View style={estilos.secaoBrilho} pointerEvents="none" />
      <View style={contentStyle}>{children}</View>
    </View>
  );
}

function Vidro({ children, style, contentStyle, intensidade = 40, tingimento }) {
  return (
    <View style={[estilos.vidroWrapper, style]}>
      <BlurView intensity={intensidade} tint="light" style={StyleSheet.absoluteFill} />
      {tingimento && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: tingimento }]} pointerEvents="none" />
      )}
      <LinearGradient
        colors={["rgba(255,255,255,0.5)", "rgba(255,255,255,0)"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.9, y: 0.9 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={contentStyle}>{children}</View>
    </View>
  );
}

function BotaoPrincipal({ titulo, aoPressionar, desabilitado = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: desabilitado }}
      disabled={desabilitado}
      onPress={aoPressionar}
      style={({ pressed }) => [
        estilos.botaoPrincipalToque,
        pressed && !desabilitado && estilos.botaoPressionado,
        desabilitado && estilos.botaoDesabilitado,
      ]}
    >
      <LinearGradient
        colors={["#22c55e", "#15803d"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={estilos.botaoPrincipal}
      >
        <Text style={estilos.textoBotaoPrincipal}>{titulo}</Text>
      </LinearGradient>
    </Pressable>
  );
}

function BotaoSecundario({ titulo, aoPressionar, desabilitado = false, estilo, estiloTexto }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: desabilitado }}
      disabled={desabilitado}
      onPress={aoPressionar}
      style={({ pressed }) => [
        estilos.botaoSecundario,
        estilo,
        pressed && !desabilitado && estilos.botaoPressionado,
        desabilitado && estilos.botaoDesabilitado,
      ]}
    >
      <Text style={[estilos.textoBotaoSecundario, estiloTexto]}>{titulo}</Text>
    </Pressable>
  );
}

// Círculo de confirmação com entrada animada (mola) + anel pulsante contínuo
// — reforça visualmente que a denúncia foi registrada com sucesso.
function CirculoConfirmacao() {
  const escala = useRef(new Animated.Value(0)).current;
  const pulso = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(escala, {
      toValue: 1,
      friction: 5,
      tension: 60,
      useNativeDriver: true,
    }).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 1, duration: 1400, useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    ).start();
  }, [escala, pulso]);

  const anelEscala = pulso.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.8] });
  const anelOpacidade = pulso.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] });

  return (
    <View style={estilos.circuloConfirmacaoContainer}>
      <Animated.View
        style={[estilos.anelPulso, { transform: [{ scale: anelEscala }], opacity: anelOpacidade }]}
      />
      <Animated.View style={[estilos.circuloConfirmacao, { transform: [{ scale: escala }] }]}>
        <Text style={estilos.iconeConfirmacao}>✓</Text>
      </Animated.View>
    </View>
  );
}

export default function App() {
  const [fontsCarregadas] = useFonts({
    Outfit_600SemiBold,
    Outfit_700Bold,
    Outfit_800ExtraBold,
    WorkSans_400Regular,
    WorkSans_500Medium,
    WorkSans_600SemiBold,
  });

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

  if (!fontsCarregadas) {
    return (
      <View style={estilos.carregandoFontes}>
        <ActivityIndicator color="#15803d" size="large" />
      </View>
    );
  }

  return (
    <View style={estilos.raiz}>
      <View style={[estilos.blob, estilos.blobVerde]} />
      <View style={[estilos.blob, estilos.blobAmbar]} />

      <SafeAreaView style={estilos.areaSegura}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView
          style={estilos.teclado}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Vidro
            style={estilos.avisoEmergenciaVidro}
            contentStyle={estilos.avisoEmergenciaConteudo}
            tingimento="rgba(220,38,38,0.55)"
            intensidade={35}
          >
            <Text style={estilos.textoAvisoEmergencia}>
              Em emergência, ligue 193 (Corpo de Bombeiros)
            </Text>
          </Vidro>

          {denunciaEnviada ? (
            <ScrollView contentContainerStyle={estilos.confirmacaoScroll}>
              <Vidro style={estilos.confirmacaoVidro} contentStyle={estilos.confirmacaoConteudo}>
                <CirculoConfirmacao />
                <Text style={estilos.titulo}>Denúncia enviada</Text>
                <View style={estilos.protocoloChip}>
                  <Text style={estilos.textoProtocolo}>Protocolo #{denunciaEnviada.id}</Text>
                </View>
                <Text style={estilos.textoCentralizado}>
                  Status atual: <Text style={estilos.textoForte}>{denunciaEnviada.status}</Text>
                </Text>
                <Text style={estilos.textoCentralizado}>
                  A Defesa Civil receberá esta denúncia agrupada com outras próximas, se houver.
                </Text>
                <View style={estilos.espacamentoBotao}>
                  <BotaoPrincipal titulo="Enviar outra denúncia" aoPressionar={enviarOutraDenuncia} />
                </View>
              </Vidro>
            </ScrollView>
          ) : (
            <ScrollView
              contentContainerStyle={estilos.conteudo}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={estilos.titulo}>MataViva</Text>
              <Text style={estilos.textoIntro}>
                Denuncie um incêndio em vegetação. Esta é uma ferramenta de apoio à Defesa Civil
                e <Text style={estilos.textoForte}>não substitui o 193</Text>.
              </Text>

              <View style={estilos.avisoSeguranca}>
                <Text style={estilos.textoAvisoSeguranca}>
                  Não se aproxime do fogo. Mantenha distância segura ao fotografar.
                </Text>
              </View>

              <Secao contentStyle={estilos.secaoConteudo}>
                <Text style={estilos.rotulo}>Foto do local</Text>
                <View style={estilos.linhaBotoes}>
                  <BotaoSecundario
                    titulo="Escolher foto"
                    aoPressionar={() => selecionarFoto("biblioteca")}
                    desabilitado={carregandoFoto}
                    estilo={estilos.botaoFlex}
                  />
                  <BotaoSecundario
                    titulo="Tirar foto"
                    aoPressionar={() => selecionarFoto("camera")}
                    desabilitado={carregandoFoto}
                    estilo={estilos.botaoFlex}
                  />
                </View>
                {carregandoFoto && <ActivityIndicator color="#15803d" style={estilos.indicador} />}
                {foto && (
                  <View style={estilos.previaContainer}>
                    <Image source={{ uri: foto.uri }} style={estilos.previaFoto} />
                    <Pressable onPress={() => setFoto(null)} accessibilityRole="button">
                      <Text style={estilos.textoBotaoRemover}>Remover foto</Text>
                    </Pressable>
                  </View>
                )}
              </Secao>

              <Secao contentStyle={estilos.secaoConteudo}>
                <Text style={estilos.rotulo}>Localização</Text>
                <BotaoSecundario
                  titulo={carregandoLocalizacao ? "Obtendo localização..." : "Usar minha localização atual"}
                  aoPressionar={obterLocalizacao}
                  desabilitado={carregandoLocalizacao}
                  estilo={estilos.botaoLargo}
                />
                {statusLocalizacao ? (
                  <Text style={estilos.statusLocalizacao}>{statusLocalizacao}</Text>
                ) : null}
              </Secao>

              <Secao contentStyle={estilos.secaoConteudo}>
                <Text style={estilos.rotulo}>Tipo de incêndio</Text>
                <View accessibilityRole="radiogroup" style={estilos.opcoesTipo}>
                  {TIPOS_OCORRENCIA.map((tipo) => {
                    const selecionado = tipoInformado === tipo.valor;
                    return (
                      <Pressable
                        key={tipo.valor}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selecionado }}
                        onPress={() => setTipoInformado(tipo.valor)}
                        style={[estilos.opcaoTipo, selecionado && estilos.opcaoTipoSelecionada]}
                      >
                        <View style={[estilos.radioTipo, selecionado && estilos.radioTipoSelecionado]}>
                          {selecionado && <View style={estilos.radioTipoMarcador} />}
                        </View>
                        <Text
                          style={[estilos.textoOpcaoTipo, selecionado && estilos.textoOpcaoTipoSelecionada]}
                        >
                          {tipo.rotulo}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </Secao>

              <Secao contentStyle={estilos.secaoConteudo}>
                <Text style={estilos.rotulo}>Descrição (opcional)</Text>
                <TextInput
                  accessibilityLabel="Descrição da ocorrência"
                  multiline
                  maxLength={500}
                  onChangeText={setDescricao}
                  placeholder="Ex.: fumaça perto da estrada, fogo se espalhando..."
                  placeholderTextColor="#64748b"
                  style={estilos.campoDescricao}
                  textAlignVertical="top"
                  value={descricao}
                />
              </Secao>

              {erro ? (
                <View style={estilos.erroCaixa}>
                  <Text style={estilos.erro}>{erro}</Text>
                </View>
              ) : null}

              <View style={estilos.espacamentoBotao}>
                <BotaoPrincipal
                  titulo={enviando ? "Enviando..." : "Enviar denúncia"}
                  aoPressionar={enviar}
                  desabilitado={enviando}
                />
              </View>
              {enviando && <ActivityIndicator color="#15803d" style={estilos.indicador} />}
            </ScrollView>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const FONTE_TITULO = "Outfit_800ExtraBold";
const FONTE_SUBTITULO = "Outfit_700Bold";
const FONTE_ROTULO = "Outfit_600SemiBold";
const FONTE_TEXTO = "WorkSans_400Regular";
const FONTE_TEXTO_MEDIA = "WorkSans_500Medium";
const FONTE_TEXTO_FORTE = "WorkSans_600SemiBold";

const estilos = StyleSheet.create({
  carregandoFontes: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f8fafc",
  },
  raiz: {
    flex: 1,
    backgroundColor: "#f8fafc",
    overflow: "hidden",
  },
  blob: {
    position: "absolute",
    borderRadius: 999,
    opacity: 0.25,
  },
  blobVerde: {
    width: 300,
    height: 300,
    top: -100,
    left: -90,
    backgroundColor: "#4ade80",
  },
  blobAmbar: {
    width: 240,
    height: 240,
    bottom: -90,
    right: -90,
    backgroundColor: "#fbbf24",
    opacity: 0.18,
  },
  areaSegura: {
    flex: 1,
  },
  teclado: {
    flex: 1,
  },
  secao: {
    position: "relative",
    overflow: "hidden",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#ffffff",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  secaoBrilho: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: "#16a34a",
    opacity: 0.4,
  },
  vidroWrapper: {
    position: "relative",
    overflow: "hidden",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.6)",
    backgroundColor: "rgba(255,255,255,0.3)",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 4,
  },
  avisoEmergenciaVidro: {
    marginHorizontal: 14,
    marginTop: 10,
    borderColor: "rgba(220,38,38,0.35)",
  },
  avisoEmergenciaConteudo: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: "center",
  },
  textoAvisoEmergencia: {
    color: "#ffffff",
    fontSize: 14,
    fontFamily: FONTE_TEXTO_FORTE,
    textAlign: "center",
  },
  conteudo: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 48,
    gap: 14,
  },
  titulo: {
    color: "#166534",
    fontSize: 26,
    fontFamily: FONTE_TITULO,
  },
  textoIntro: {
    color: "#334155",
    fontSize: 15,
    lineHeight: 22,
    fontFamily: FONTE_TEXTO,
    marginTop: -4,
  },
  textoForte: {
    fontFamily: FONTE_TEXTO_FORTE,
  },
  avisoSeguranca: {
    backgroundColor: "#fffbeb",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fde68a",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  textoAvisoSeguranca: {
    color: "#92400e",
    fontSize: 14,
    lineHeight: 20,
    fontFamily: FONTE_TEXTO_MEDIA,
  },
  secaoConteudo: {
    padding: 16,
  },
  rotulo: {
    color: "#0f172a",
    fontSize: 14,
    fontFamily: FONTE_ROTULO,
    marginBottom: 10,
  },
  linhaBotoes: {
    flexDirection: "row",
    gap: 10,
  },
  botaoFlex: {
    flex: 1,
  },
  botaoLargo: {
    width: "100%",
  },
  botaoPrincipalToque: {
    minHeight: 50,
  },
  botaoPrincipal: {
    flex: 1,
    minHeight: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    shadowColor: "#15803d",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  textoBotaoPrincipal: {
    color: "#ffffff",
    fontSize: 15,
    fontFamily: FONTE_TEXTO_FORTE,
    textAlign: "center",
  },
  botaoSecundario: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  textoBotaoSecundario: {
    color: "#1e293b",
    fontSize: 14,
    fontFamily: FONTE_TEXTO_FORTE,
    textAlign: "center",
  },
  botaoPressionado: {
    opacity: 0.8,
    transform: [{ scale: 0.99 }],
  },
  botaoDesabilitado: {
    opacity: 0.5,
  },
  previaContainer: {
    marginTop: 14,
    gap: 8,
  },
  previaFoto: {
    width: "100%",
    height: 220,
    borderRadius: 12,
    backgroundColor: "#e2e8f0",
  },
  textoBotaoRemover: {
    color: "#b91c1c",
    fontSize: 13,
    fontFamily: FONTE_TEXTO_MEDIA,
    alignSelf: "flex-start",
  },
  indicador: {
    marginTop: 12,
  },
  statusLocalizacao: {
    color: "#475569",
    fontSize: 12,
    fontFamily: FONTE_TEXTO,
    marginTop: 10,
  },
  opcoesTipo: {
    gap: 8,
  },
  opcaoTipo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderColor: "#d1d5db",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: "#ffffff",
  },
  opcaoTipoSelecionada: {
    backgroundColor: "#f0fdf4",
    borderColor: "#16a34a",
  },
  radioTipo: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    borderColor: "#94a3b8",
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
    color: "#334155",
    fontSize: 14,
    fontFamily: FONTE_TEXTO_MEDIA,
  },
  textoOpcaoTipoSelecionada: {
    color: "#14532d",
    fontFamily: FONTE_TEXTO_FORTE,
  },
  campoDescricao: {
    minHeight: 96,
    borderColor: "#d1d5db",
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: "#ffffff",
    color: "#0f172a",
    fontSize: 14,
    fontFamily: FONTE_TEXTO,
    padding: 12,
  },
  erroCaixa: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: "#fef2f2",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  erro: {
    color: "#b91c1c",
    fontSize: 14,
    fontFamily: FONTE_TEXTO_MEDIA,
  },
  espacamentoBotao: {
    marginTop: 4,
  },
  confirmacaoScroll: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  confirmacaoVidro: {},
  confirmacaoConteudo: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 36,
  },
  circuloConfirmacaoContainer: {
    width: 72,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  anelPulso: {
    position: "absolute",
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(34,197,94,0.35)",
  },
  circuloConfirmacao: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    alignItems: "center",
    justifyContent: "center",
  },
  iconeConfirmacao: {
    color: "#15803d",
    fontSize: 30,
    fontFamily: FONTE_SUBTITULO,
  },
  protocoloChip: {
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.06)",
  },
  textoProtocolo: {
    color: "#0f172a",
    fontSize: 13,
    fontFamily: FONTE_TEXTO_FORTE,
  },
  textoCentralizado: {
    color: "#475569",
    fontSize: 14,
    lineHeight: 21,
    fontFamily: FONTE_TEXTO,
    marginTop: 12,
    textAlign: "center",
  },
});
