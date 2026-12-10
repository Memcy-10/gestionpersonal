import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../providers/AuthContext";
import { apiFetch, authEndpoint, readJsonResponse } from "../../services/api";
import { esp, r, tip, useTema, sombra, useMovimientoReducido } from "../../theme/theme";
import { Monograma, Icono } from "../../components/ui/Iconos";
import { Campo, ControlSegmentado } from "../../components/ui/Formulario";
import { Boton } from "../../components/ui/Base";

const OPCIONES = [
  { valor: "login", etiqueta: "Iniciar sesión" },
  { valor: "register", etiqueta: "Crear cuenta" },
];

const DIGITOS = 6;

function serializarCasillas(digitos) {
  return digitos.map((digito) => digito || " ").join("").slice(0, DIGITOS);
}

// Título, subtítulo y textos del botón según el modo (sin repeticiones).
const TEXTOS = {
  login: {
    titulo: "Bienvenido de nuevo",
    subtitulo: "Accede a la gestión de personas y contactos.",
    boton: "Entrar",
    cargando: "Entrando…",
  },
  register: {
    titulo: "Crea tu cuenta",
    subtitulo: "Solo unos segundos para organizar tu directorio.",
    boton: "Crear cuenta",
    cargando: "Creando cuenta…",
  },
  verify: {
    titulo: "Verifica tu correo",
    subtitulo: "Ingresa el código que enviamos a tu correo.",
    boton: "Verificar código",
    cargando: "Verificando…",
  },
};

export default function LogIn() {
  const { iniciarSesion } = useAuth();
  const tema = useTema();
  const insets = useSafeAreaInsets();
  const reducido = useMovimientoReducido();
  const { height: altoPantalla } = useWindowDimensions();
  const altoPantallaInicial = useRef(altoPantalla).current;

  const [mode, setMode] = useState("login");
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showResend, setShowResend] = useState(false);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [cargandoProvider, setCargandoProvider] = useState(null);

  const entrar = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducido) {
      entrar.setValue(1);
      return undefined;
    }
    const animacion = Animated.timing(entrar, {
      toValue: 1,
      duration: 320,
      useNativeDriver: true,
    });
    animacion.start();
    return () => animacion.stop();
  }, [entrar, reducido]);

  useEffect(() => {
    if (!busy) {
      setSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(timer);
  }, [busy]);

  const erroresCampo = useMemo(() => {
    if (!error) return {};
    const texto = error.toLowerCase();
    return {
      correo: /correo/.test(texto) ? error : undefined,
      password: /contrase[ñn]a|password/.test(texto) ? error : undefined,
      nombre: /nombre/.test(texto) ? error : undefined,
      codigo: /c[oó]digo/.test(texto) ? error : undefined,
    };
  }, [error]);

  function selectMode(nextMode) {
    setError("");
    setNotice("");
    setShowResend(false);
    setPassword("");
    setMode(nextMode);
  }

  async function submit() {
    setError("");
    setNotice("");
    setShowResend(false);
    const codigoLimpio = codigo.replace(/\s/g, "");

    if (!correo.trim()) {
      setError("Ingresa tu correo electrónico.");
      return;
    }
    if (mode === "register" && !nombre.trim()) {
      setError("Ingresa tu nombre.");
      return;
    }
    if (mode === "verify" && codigoLimpio.length !== DIGITOS) {
      setError(`Ingresa los ${DIGITOS} dígitos del código de verificación.`);
      return;
    }
    if (mode === "register" && !(
      password.length >= 8 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /\d/.test(password)
    )) {
      setError("La contraseña debe tener 8 caracteres como mínimo, una mayúscula, una minúscula y un número.");
      return;
    }

    setBusy(true);
    try {
      const path = mode === "register"
        ? "registro"
        : mode === "verify"
          ? "verificar"
          : "login";
      const payload = mode === "register"
        ? { correo: correo.trim(), password, nombre: nombre.trim() }
        : mode === "verify"
          ? { correo: correo.trim(), codigo: codigoLimpio }
          : { correo: correo.trim(), password };
      const response = await apiFetch(authEndpoint(path), {
        method: "POST",
        auth: false,
        body: JSON.stringify(payload),
      });
      const data = await readJsonResponse(response);

      if (mode === "register") {
        setPassword("");
        setNotice(data.mensaje || "Cuenta creada. Ingresa el código enviado a tu correo.");
        setMode("verify");
        return;
      }
      if (mode === "verify") {
        setNotice(data.mensaje || "Correo verificado. Ya puedes iniciar sesión.");
        setMode("login");
        return;
      }
      if (!data.token) throw new Error("El servidor no devolvió un token de sesión.");
      await iniciarSesion(data.token);
      router.replace("/personas");
    } catch (requestError) {
      setError(requestError.message || "No se pudo completar la solicitud.");
      setShowResend(mode === "login" && requestError.status === 403);
    } finally {
      setBusy(false);
    }
  }

  async function resendVerification() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await apiFetch(authEndpoint("reenviar-verificacion"), {
        method: "POST",
        auth: false,
        body: JSON.stringify({ correo: correo.trim() }),
      });
      const data = await readJsonResponse(response);
      setNotice(data.mensaje || "Se envió un nuevo código de verificación.");
      setMode("verify");
      setShowResend(false);
    } catch (requestError) {
      setError(requestError.message || "No se pudo reenviar el código.");
    } finally {
      setBusy(false);
    }
  }

  async function openOAuth(provider) {
    setError("");
    try {
      const url = authEndpoint(provider);
      if (Platform.OS === "web") {
        window.location.href = url;
      } else {
        await Linking.openURL(url);
      }
    } catch (requestError) {
      setError(requestError.message || "No se pudo abrir el proveedor de inicio de sesión.");
    }
  }

  async function abrirProveedor(provider) {
    setCargandoProvider(provider);
    try {
      await openOAuth(provider);
    } finally {
      setCargandoProvider(null);
    }
  }

  const texto = TEXTOS[mode];
  const altoMinimo = Math.round(Math.min(Math.max(altoPantallaInicial * 0.26, 150), 220));

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: tema.fondo }]}
      behavior="padding"
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cabeceraAnim}>
          <View
            style={[
              styles.cabecera,
              {
                backgroundColor: tema.marca,
                paddingTop: insets.top + esp.lg,
                minHeight: altoMinimo,
              },
            ]}
          >
            <CirculosMarca color={tema.marcaDetalle} />
            <PuntosMarca color={tema.marcaDetalle} />
            <View style={styles.cabeceraContenido}>
              <View
                style={[
                  styles.monograma,
                  { borderColor: tema.marcaDetalle },
                  sombra(tema, { opacidad: 0.32, radio: 12, y: 6, elevacion: 5 }),
                ]}
              >
                <Monograma color={tema.marcaDetalle} colorTexto={tema.marca} tamano={48} radio={14} />
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[tip.titulo, styles.tituloMarca, { color: tema.marcaTexto }]}
              >
                Tu personal, en orden.
              </Text>
              <View style={[styles.trazo, { backgroundColor: tema.marcaDetalle }]} />
              <Text
                numberOfLines={1}
                style={[tip.pequeno, styles.cabeceraSub, { color: tema.marcaTexto }]}
              >
                Tu directorio, siempre a mano.
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.tarjetaWrap}>
          <Animated.View
            style={[
              styles.tarjeta,
              { backgroundColor: tema.superficieElevada, borderColor: tema.linea, borderRadius: r.l },
              sombra(tema, { opacidad: 0.18, radio: 24, y: 12, elevacion: 5 }),
              {
                opacity: entrar,
                transform: [
                  { translateY: entrar.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
                ],
              },
            ]}
          >
            <Text style={[tip.titulo, { color: tema.tinta }]}>{texto.titulo}</Text>
            <Text style={[tip.pequeno, styles.subtitulo, { color: tema.tintaSuave }]}>
              {texto.subtitulo}
            </Text>

            {mode !== "verify" ? (
              <View style={styles.segmentoWrap}>
                <ControlSegmentado
                  opciones={OPCIONES}
                  valor={mode}
                  onChange={selectMode}
                  deshabilitado={busy}
                />
              </View>
            ) : null}

            {mode === "register" ? (
              <Campo
                etiqueta="Nombre"
                valor={nombre}
                onChangeText={setNombre}
                error={erroresCampo.nombre}
                requerido
                icono="persona"
                placeholder="Tu nombre"
                autoCapitalize="words"
                autoCorrect={false}
                autoComplete={Platform.OS === "android" ? "off" : "name"}
                importantForAutofill={Platform.OS === "android" ? "no" : undefined}
                textContentType="name"
                returnKeyType="done"
              />
            ) : null}

            <Campo
              etiqueta="Correo electrónico"
              valor={correo}
              onChangeText={setCorreo}
              error={erroresCampo.correo}
              requerido
              icono="correo"
              placeholder="nombre@correo.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={Platform.OS === "android" ? "off" : "email"}
              importantForAutofill={Platform.OS === "android" ? "no" : undefined}
              textContentType="emailAddress"
              returnKeyType={mode === "verify" ? "go" : "done"}
              onSubmitEditing={mode === "verify" ? submit : undefined}
            />

            {mode !== "verify" ? (
              <>
                <Campo
                  etiqueta="Contraseña"
                  valor={password}
                  onChangeText={setPassword}
                  error={erroresCampo.password}
                  requerido
                  icono="candado"
                  placeholder={mode === "register" ? "Crea una contraseña" : "Tu contraseña"}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete={Platform.OS === "android"
                    ? "off"
                    : mode === "register" ? "new-password" : "current-password"}
                  importantForAutofill={Platform.OS === "android" ? "no" : undefined}
                  textContentType={mode === "register" ? "newPassword" : "password"}
                  returnKeyType="go"
                  onSubmitEditing={submit}
                />
                {mode === "register" ? <ReglasPassword valor={password} /> : null}
              </>
            ) : (
              <CasillasCodigo
                valor={codigo}
                onChange={setCodigo}
                error={erroresCampo.codigo}
                editable={!busy}
              />
            )}

            {error ? (
              <View
                accessibilityRole="alert"
                style={[styles.alerta, { backgroundColor: tema.peligroSuave, borderRadius: r.s }]}
              >
                <Icono nombre="alerta" tamano={18} color={tema.peligro} style={styles.alertaIcono} />
                <Text style={[tip.pequeno, styles.alertaTexto, { color: tema.peligro }]}>{error}</Text>
              </View>
            ) : null}

            {notice ? (
              <View style={[styles.aviso, { backgroundColor: tema.exitoSuave, borderRadius: r.s }]}>
                <Icono nombre="exito" tamano={18} color={tema.exito} style={styles.alertaIcono} />
                <Text style={[tip.pequeno, styles.alertaTexto, { color: tema.exito }]}>{notice}</Text>
              </View>
            ) : null}

            {slow ? (
              <View style={styles.lentitud}>
                <Icono nombre="reloj" tamano={16} color={tema.ambar} style={styles.alertaIcono} />
                <Text style={[tip.pequeno, styles.alertaTexto, { color: tema.ambar }]}>
                  El servidor puede tardar hasta un minuto en responder.
                </Text>
              </View>
            ) : null}

            <BotonPrincipal
              titulo={texto.boton}
              textoCargando={texto.cargando}
              cargando={busy}
              onPress={submit}
            />

            {mode === "verify" || showResend ? (
              <Boton
                titulo="Reenviar código de verificación"
                variante="ghost"
                icono="reenviar"
                onPress={resendVerification}
                deshabilitado={busy}
                compacto
                estilo={styles.botonSecundario}
              />
            ) : null}

            {mode === "login" ? (
              <>
                <View style={styles.divisor}>
                  <View style={[styles.divisorLinea, { backgroundColor: tema.linea }]} />
                  <Text style={[tip.etiqueta, { color: tema.tintaSuave, marginHorizontal: esp.md }]}>
                    O CONTINÚA CON
                  </Text>
                  <View style={[styles.divisorLinea, { backgroundColor: tema.linea }]} />
                </View>
                <View style={styles.socialRow}>
                  <BotonSocial
                    texto="Google"
                    letra="G"
                    cargando={cargandoProvider === "google"}
                    deshabilitado={busy || Boolean(cargandoProvider)}
                    onPress={() => abrirProveedor("google")}
                  />
                  <BotonSocial
                    texto="Facebook"
                    letra="f"
                    cargando={cargandoProvider === "facebook"}
                    deshabilitado={busy || Boolean(cargandoProvider)}
                    onPress={() => abrirProveedor("facebook")}
                  />
                </View>
              </>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={() => selectMode(mode === "login" ? "register" : "login")}
              style={styles.enlace}
            >
              {mode === "login" ? (
                <Text style={[tip.pequeno, { color: tema.tintaSuave, textAlign: "center" }]}>
                  {"¿No tienes cuenta? "}
                  <Text style={{ color: tema.acento, fontWeight: "700" }}>Crear cuenta</Text>
                </Text>
              ) : mode === "register" ? (
                <Text style={[tip.pequeno, { color: tema.tintaSuave, textAlign: "center" }]}>
                  {"Ya tengo una cuenta · "}
                  <Text style={{ color: tema.acento, fontWeight: "700" }}>Iniciar sesión</Text>
                </Text>
              ) : (
                <Text style={[tip.pequeno, { color: tema.tintaSuave, textAlign: "center" }]}>
                  {"Volver al "}
                  <Text style={{ color: tema.acento, fontWeight: "700" }}>inicio de sesión</Text>
                </Text>
              )}
            </Pressable>
          </Animated.View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function BotonPrincipal({ titulo, textoCargando, onPress, cargando }) {
  const tema = useTema();
  const reducido = useMovimientoReducido();
  const escala = useRef(new Animated.Value(1)).current;

  function presionar(activo) {
    if (reducido) return;
    Animated.spring(escala, {
      toValue: activo ? 0.98 : 1,
      useNativeDriver: true,
      speed: 40,
      bounciness: 0,
    }).start();
  }

  return (
    <Animated.View style={{ transform: [{ scale: escala }], marginTop: esp.lg }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={titulo}
        accessibilityState={{ disabled: cargando, busy: cargando }}
        disabled={cargando}
        onPress={onPress}
        onPressIn={() => presionar(true)}
        onPressOut={() => presionar(false)}
        style={({ pressed }) => [
          styles.botonPrincipal,
          { backgroundColor: tema.acento, borderRadius: r.m },
          pressed && !cargando && styles.botonPresionado,
          cargando && styles.deshabilitado,
        ]}
      >
        {cargando ? (
          <>
            <ActivityIndicator color={tema.sobreAcento} />
            <Text style={[styles.botonTexto, { color: tema.sobreAcento }]}>{textoCargando || titulo}</Text>
          </>
        ) : (
          <>
            <Text style={[styles.botonTexto, { color: tema.sobreAcento }]}>{titulo}</Text>
            <Icono nombre="avanzar" tamano={18} color={tema.sobreAcento} />
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

function BotonSocial({ texto, letra, cargando, deshabilitado, onPress }) {
  const tema = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Continuar con ${texto}`}
      accessibilityState={{ disabled: deshabilitado, busy: cargando }}
      disabled={deshabilitado}
      onPress={onPress}
      style={({ pressed }) => [
        styles.socialBoton,
        {
          borderColor: tema.linea,
          backgroundColor: pressed ? tema.superficie2 : tema.superficie,
          borderRadius: r.m,
        },
        deshabilitado && styles.deshabilitado,
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={tema.acento} />
      ) : (
        <>
          <View style={[styles.socialBadge, { borderColor: tema.linea, backgroundColor: tema.superficie2 }]}>
            <Text style={[styles.socialLetra, { color: tema.tinta }]}>{letra}</Text>
          </View>
          <Text style={[styles.socialTexto, { color: tema.tinta }]} numberOfLines={1}>
            {texto}
          </Text>
        </>
      )}
    </Pressable>
  );
}

function ReglasPassword({ valor }) {
  const tema = useTema();
  const texto = String(valor || "");
  const reglas = [
    { clave: "largo", etiqueta: "8 caracteres", ok: texto.length >= 8 },
    { clave: "mayuscula", etiqueta: "Una mayúscula", ok: /[A-Z]/.test(texto) },
    { clave: "minuscula", etiqueta: "Una minúscula", ok: /[a-z]/.test(texto) },
    { clave: "numero", etiqueta: "Un número", ok: /\d/.test(texto) },
  ];

  return (
    <View style={styles.reglas}>
      {reglas.map((regla) => (
        <View key={regla.clave} style={styles.reglaItem}>
          <View style={[styles.reglaMarca, { backgroundColor: regla.ok ? tema.exito : tema.linea }]} />
          <Text
            style={[tip.pequeno, { color: regla.ok ? tema.exito : tema.tintaSuave }]}
            numberOfLines={1}
          >
            {regla.etiqueta}
          </Text>
        </View>
      ))}
    </View>
  );
}

function CirculosMarca({ color }) {
  const diametros = [220, 160, 100];
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.circulos}
    >
      {diametros.map((diametro, indice) => (
        <View
          key={diametro}
          style={{
            position: "absolute",
            width: diametro,
            height: diametro,
            borderRadius: diametro / 2,
            borderWidth: 1,
            borderColor: color,
            opacity: 0.1 + indice * 0.04,
            left: (220 - diametro) / 2,
            top: (220 - diametro) / 2,
          }}
        />
      ))}
    </View>
  );
}

function PuntosMarca({ color }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.puntos}
    >
      {Array.from({ length: 16 }).map((_, indice) => (
        <View key={indice} style={[styles.punto, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

function CasillasCodigo({ valor, onChange, error, editable }) {
  const tema = useTema();
  const refs = useRef([]);
  const [enfocado, setEnfocado] = useState(-1);

  const digitos = useMemo(() => {
    return Array.from({ length: DIGITOS }, (_, indice) => (valor[indice] || "").trim());
  }, [valor]);

  function aplicar(indice, texto) {
    const limpio = texto.replace(/\D/g, "");
    const siguiente = [...digitos];

    if (limpio.length > 1) {
      for (let i = 0; i < limpio.length && indice + i < DIGITOS; i += 1) {
        siguiente[indice + i] = limpio[i];
      }
      onChange(serializarCasillas(siguiente));
      const destino = Math.min(indice + limpio.length, DIGITOS - 1);
      refs.current[destino]?.focus();
      return;
    }

    siguiente[indice] = limpio;
    onChange(serializarCasillas(siguiente));
    if (limpio && indice < DIGITOS - 1) {
      refs.current[indice + 1]?.focus();
    }
  }

  return (
    <View style={styles.casillasBloque}>
      <View style={styles.filaEtiqueta}>
        <Text style={[tip.etiqueta, { color: error ? tema.peligro : tema.tintaSuave }]}>CÓDIGO</Text>
        <View style={[styles.marcaObligatorio, { backgroundColor: error ? tema.peligro : tema.acento }]} />
      </View>
      <View style={styles.casillasRow}>
        {digitos.map((digito, indice) => {
          const activa = enfocado === indice || Boolean(digito);
          const colorBorde = error ? tema.peligro : activa ? tema.acento : tema.linea;
          return (
            <TextInput
              key={indice}
              ref={(ref) => {
                refs.current[indice] = ref;
              }}
              value={digito}
              onChangeText={(texto) => aplicar(indice, texto)}
              onFocus={() => setEnfocado(indice)}
              onBlur={() => setEnfocado(-1)}
              onKeyPress={({ nativeEvent }) => {
                if (nativeEvent.key === "Backspace" && !digito && indice > 0) {
                  refs.current[indice - 1]?.focus();
                }
              }}
              editable={editable}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
              accessibilityLabel={`Dígito ${indice + 1} de ${DIGITOS} del código`}
              style={[
                styles.casilla,
                tip.titulo,
                { color: tema.tinta, backgroundColor: tema.superficie, borderColor: colorBorde, borderRadius: r.m },
              ]}
            />
          );
        })}
      </View>
      {error ? (
        <Text style={[tip.pequeno, { color: tema.peligro, marginTop: esp.xs }]}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: esp.xxl },
  cabeceraAnim: { overflow: "hidden" },
  cabecera: {
    paddingHorizontal: esp.xl,
    // Deja aire bajo el subtítulo para que la tarjeta (que se superpone 24 px) no lo tape.
    paddingBottom: esp.xxl + esp.sm,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  cabeceraContenido: { alignItems: "flex-start" },
  monograma: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 3,
  },
  tituloMarca: { fontSize: 26, marginTop: esp.md },
  trazo: { width: 56, height: 4, borderRadius: 2, marginTop: esp.sm },
  cabeceraSub: { marginTop: esp.sm, opacity: 0.82 },
  circulos: { position: "absolute", width: 220, height: 220, right: -70, top: -70 },
  puntos: {
    position: "absolute",
    right: esp.lg,
    bottom: esp.lg,
    width: 30,
    flexDirection: "row",
    flexWrap: "wrap",
    opacity: 0.16,
  },
  punto: { width: 4, height: 4, borderRadius: r.pill, margin: 3 },
  tarjetaWrap: {
    alignItems: "center",
    paddingHorizontal: esp.lg,
    marginTop: -esp.xl,
  },
  tarjeta: {
    width: "100%",
    maxWidth: 460,
    padding: esp.xl,
    borderWidth: 1,
  },
  subtitulo: { marginTop: esp.sm, marginBottom: esp.lg },
  segmentoWrap: { marginBottom: esp.lg },
  alerta: {
    flexDirection: "row",
    alignItems: "center",
    padding: esp.md,
    marginTop: esp.sm,
  },
  aviso: {
    flexDirection: "row",
    alignItems: "center",
    padding: esp.md,
    marginTop: esp.sm,
  },
  alertaIcono: { marginRight: esp.sm },
  alertaTexto: { flex: 1 },
  lentitud: { flexDirection: "row", alignItems: "center", marginTop: esp.md },
  botonPrincipal: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: esp.sm,
    paddingHorizontal: esp.lg,
  },
  botonPresionado: { opacity: 0.92 },
  botonTexto: { fontSize: 16, fontWeight: "700" },
  deshabilitado: { opacity: 0.6 },
  botonSecundario: { marginTop: esp.sm },
  divisor: { flexDirection: "row", alignItems: "center", marginTop: esp.xl, marginBottom: esp.lg },
  divisorLinea: { flex: 1, height: 1 },
  socialRow: { flexDirection: "row", gap: esp.md },
  socialBoton: {
    flex: 1,
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: esp.sm,
    borderWidth: 1,
    paddingHorizontal: esp.sm,
  },
  socialBadge: {
    width: 24,
    height: 24,
    borderRadius: r.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  socialLetra: { fontSize: 14, fontWeight: "800" },
  socialTexto: { fontSize: 14, fontWeight: "700" },
  enlace: { minHeight: 44, justifyContent: "center", marginTop: esp.lg },
  reglas: { flexDirection: "row", flexWrap: "wrap", marginTop: -esp.sm, marginBottom: esp.md },
  reglaItem: { width: "50%", flexDirection: "row", alignItems: "center", marginTop: esp.sm, paddingRight: esp.sm },
  reglaMarca: { width: 8, height: 8, borderRadius: r.pill, marginRight: esp.sm },
  casillasBloque: { marginBottom: esp.lg },
  casillasRow: { flexDirection: "row", justifyContent: "center", gap: esp.sm },
  filaEtiqueta: { flexDirection: "row", alignItems: "center", marginBottom: esp.sm, justifyContent: "center" },
  marcaObligatorio: { width: 5, height: 5, borderRadius: r.pill, marginLeft: 5, opacity: 0.85 },
  casilla: {
    flex: 1,
    maxWidth: 52,
    height: 58,
    borderWidth: 1,
    paddingHorizontal: 0,
    paddingVertical: 0,
    textAlign: "center",
    textAlignVertical: "center",
  },
});
