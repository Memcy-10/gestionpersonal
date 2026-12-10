import { useCallback, useEffect, useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch, managementEndpoint, readJsonResponse } from "../services/api";
import { colorDeNombre, esp, r, sombra, tip, useTema } from "../theme/theme";
import { Avatar, Boton, Chip, EstadoVacio, SkeletonTarjetas, Tarjeta } from "../components/ui/Base";
import { Icono } from "../components/ui/Iconos";
import { Campo, ControlSegmentado } from "../components/ui/Formulario";
import { DialogoConfirmar, Hoja } from "../components/ui/Capas";

const COLOR_TIPO = (tema, tipo) => ({
  Celular: tema.acento,
  Fijo: tema.calido,
  Trabajo: tema.ambar,
  Otro: tema.tintaSuave,
}[tipo] || tema.tintaSuave);

const TIPOS_TELEFONO = ["Celular", "Fijo", "Trabajo", "Otro"].map((tipo) => ({ valor: tipo, etiqueta: tipo }));

const DOMINIOS_RED = {
  instagram: "instagram.com", facebook: "facebook.com", twitter: "twitter.com",
  x: "x.com", tiktok: "tiktok.com", linkedin: "linkedin.com", youtube: "youtube.com",
  github: "github.com", whatsapp: "wa.me", telegram: "t.me", snapchat: "snapchat.com",
  pinterest: "pinterest.com", threads: "threads.net", twitch: "twitch.tv",
  discord: "discord.gg", reddit: "reddit.com",
};

// Sugiere el inicio de la URL al elegir una red (ej. https://instagram.com/).
function prefijoDeRed(nombre) {
  const clave = String(nombre || "").trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "-").replace(/[^a-z0-9.-]/g, "");
  if (!clave) return "https://";
  return `https://${DOMINIOS_RED[clave] || `${clave}.com`}/`;
}

function extraerPersona(body) {
  if (!body || typeof body !== "object") return null;
  if (body.usuario && typeof body.usuario === "object") return body.usuario;
  return body;
}

// Extrae el ID de un teléfono de la misma forma que ManagementScreen,
// porque el servicio puede devolverlo como id, _id, telefono_id, etc.
function idTelefono(telefono) {
  if (telefono == null) return null;
  if (telefono.id != null) return telefono.id;
  if (telefono._id != null) return telefono._id;
  const normalize = (key) => key.toLowerCase().replace(/[_-]/g, "");
  const candidatas = Object.entries(telefono).filter(([, value]) => (
    value != null && typeof value !== "object"
  ));
  const preferidos = ["telefonoid", "idtelefono", "phoneid", "idphone"];
  for (const preferido of preferidos) {
    const match = candidatas.find(([key]) => normalize(key) === preferido);
    if (match) return match[1];
  }
  const entry = candidatas.find(([key]) => {
    const normalized = normalize(key);
    return (normalized.endsWith("id") || normalized.startsWith("id")) &&
      !normalized.includes("usuario");
  });
  return entry ? entry[1] : null;
}

// Ruta compuesta para borrar un perfil social (mismo formato que ManagementScreen).
function rutaPerfil(perfil) {
  const redSocialId = perfil?.redSocialId ?? perfil?.red_social_id;
  const usuarioId = perfil?.usuarioId ?? perfil?.usuario_id;
  if (redSocialId == null || usuarioId == null) return null;
  return `${encodeURIComponent(redSocialId)}/${encodeURIComponent(usuarioId)}`;
}

export default function PersonaDetailScreen({ id }) {
  const tema = useTema();
  const insets = useSafeAreaInsets();

  const [persona, setPersona] = useState(null);
  const [redes, setRedes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState("");
  const [noEncontrada, setNoEncontrada] = useState(false);

  // Alta rápida desde el detalle: teléfono o perfil social de esta persona.
  const [agregar, setAgregar] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [formError, setFormError] = useState("");
  const [numNuevo, setNumNuevo] = useState("");
  const [tipoNuevo, setTipoNuevo] = useState("Celular");
  const [redNueva, setRedNueva] = useState(null);
  const [urlNueva, setUrlNueva] = useState("");

  // Borrado directo desde el detalle.
  const [borrarObjetivo, setBorrarObjetivo] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const [borrarError, setBorrarError] = useState("");

  useEffect(() => {
    if (!loading) {
      setSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, [loading]);

  const cargar = useCallback(async () => {
    if (id == null || id === "") {
      setNoEncontrada(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    setNoEncontrada(false);
    try {
      const [respuesta, respuestaRedes] = await Promise.all([
        apiFetch(managementEndpoint(`usuarios/${encodeURIComponent(id)}`)),
        apiFetch(managementEndpoint("redes-sociales")).catch(() => null),
      ]);
      const cuerpo = await readJsonResponse(respuesta);
      setPersona(extraerPersona(cuerpo));
      if (respuestaRedes) {
        try {
          const cuerpoRedes = await readJsonResponse(respuestaRedes);
          const lista = Array.isArray(cuerpoRedes)
            ? cuerpoRedes
            : Array.isArray(cuerpoRedes?.data) ? cuerpoRedes.data : [];
          setRedes(lista);
        } catch (redError) {
          setRedes([]);
        }
      }
    } catch (requestError) {
      if (requestError.status === 404) {
        setNoEncontrada(true);
      } else {
        setError(requestError.message || "No se pudo cargar la persona.");
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const telefonos = Array.isArray(persona?.telefonos) ? persona.telefonos : [];
  const perfiles = Array.isArray(persona?.perfiles_sociales) ? persona.perfiles_sociales : [];

  const nombreRed = useCallback((redId) => {
    const encontrada = (redes || []).find((red) => String(red.id) === String(redId));
    return encontrada?.nombre || "";
  }, [redes]);

  const nombreCompleto = useMemo(() => {
    if (!persona) return "";
    return `${persona.nombre ?? ""} ${persona.apellido ?? ""}`.trim() || `Persona #${persona.id}`;
  }, [persona]);

  function abrirUrl(url) {
    if (!url) return;
    Linking.openURL(url).catch(() => {});
  }

  function volver() {
    if (router.canGoBack?.()) router.back();
    else router.replace("/personas");
  }

  const usuarioId = persona?.id ?? (id !== "" && id != null ? id : null);

  function abrirAgregar(cual) {
    setFormError("");
    setNumNuevo("");
    setTipoNuevo("Celular");
    setRedNueva(null);
    setUrlNueva("");
    setAgregar(cual);
  }

  function cerrarAgregar() {
    if (guardando) return;
    setAgregar(null);
    setFormError("");
  }

  function elegirRed(red) {
    setRedNueva(red.id);
    const actual = String(urlNueva || "").trim();
    if (actual === "" || /^https?:\/\/[^\s/]+\/?$/.test(actual)) {
      setUrlNueva(prefijoDeRed(red.nombre));
    }
  }

  async function guardarTelefono() {
    setFormError("");
    const numero = numNuevo.trim();
    if (!numero) return setFormError("Ingresa el número.");
    if (!/^\+?\d{7,15}$/.test(numero)) {
      return setFormError("El número debe tener de 7 a 15 dígitos y puede iniciar con +.");
    }
    if (usuarioId == null) return setFormError("No se pudo identificar a la persona.");
    setGuardando(true);
    try {
      const response = await apiFetch(managementEndpoint("telefonos"), {
        method: "POST",
        body: JSON.stringify({ usuario_id: usuarioId, numero, tipo: tipoNuevo, activo: true }),
      });
      await readJsonResponse(response);
      setAgregar(null);
      await cargar();
    } catch (requestError) {
      setFormError(requestError.message || "No se pudo agregar el teléfono.");
    } finally {
      setGuardando(false);
    }
  }

  async function guardarRed() {
    setFormError("");
    const url = urlNueva.trim();
    if (redNueva == null) return setFormError("Elige una red social.");
    if (!url) return setFormError("Ingresa la URL del perfil.");
    if (!/^https?:\/\//i.test(url)) return setFormError("La URL debe comenzar con http:// o https://.");
    if (usuarioId == null) return setFormError("No se pudo identificar a la persona.");
    setGuardando(true);
    try {
      const response = await apiFetch(managementEndpoint("perfiles-sociales"), {
        method: "POST",
        body: JSON.stringify({ red_social_id: redNueva, usuario_id: usuarioId, url_perfil: url }),
      });
      await readJsonResponse(response);
      setAgregar(null);
      await cargar();
    } catch (requestError) {
      setFormError(requestError.message || "No se pudo agregar el perfil social.");
    } finally {
      setGuardando(false);
    }
  }

  function pedirBorrarTelefono(telefono) {
    setBorrarError("");
    setBorrarObjetivo({ tipo: "telefono", registro: telefono });
  }

  function pedirBorrarPerfil(perfil) {
    setBorrarError("");
    setBorrarObjetivo({ tipo: "perfil", registro: perfil });
  }

  function cerrarBorrado() {
    if (borrando) return;
    setBorrarObjetivo(null);
    setBorrarError("");
  }

  async function confirmarBorrado() {
    if (!borrarObjetivo) return;
    const { tipo, registro } = borrarObjetivo;
    setBorrando(true);
    setBorrarError("");
    try {
      if (tipo === "telefono") {
        const id = idTelefono(registro);
        if (id == null) throw new Error("No se encontró el identificador del teléfono.");
        const response = await apiFetch(managementEndpoint(`telefonos/${encodeURIComponent(id)}`), {
          method: "DELETE",
        });
        await readJsonResponse(response);
      } else {
        const path = rutaPerfil(registro);
        if (path == null) {
          throw new Error("No se encontraron los identificadores del perfil social.");
        }
        const response = await apiFetch(managementEndpoint(`perfiles-sociales/${path}`), {
          method: "DELETE",
        });
        await readJsonResponse(response);
      }
      setBorrarObjetivo(null);
      await cargar();
    } catch (requestError) {
      setBorrarError(requestError.message || "No se pudo eliminar el registro.");
    } finally {
      setBorrando(false);
    }
  }

  return (
    <View style={[styles.pantalla, { backgroundColor: tema.fondo }]}>
      <View
        style={[
          styles.barra,
          {
            backgroundColor: tema.superficie,
            borderBottomColor: tema.linea,
            paddingTop: insets.top + esp.sm,
          },
          sombra(tema, { opacidad: 0.05, radio: 10, y: 4, elevacion: 2 }),
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver al listado"
          onPress={volver}
          hitSlop={8}
          style={({ pressed }) => [
            styles.botonVolver,
            { backgroundColor: tema.superficie2, borderRadius: r.m },
            pressed && styles.presionado,
          ]}
        >
          <Icono nombre="atras" tamano={22} color={tema.acento} />
        </Pressable>
        <Text style={[tip.seccion, { color: tema.tinta, flex: 1 }]} numberOfLines={1}>
          Detalle de la persona
        </Text>
      </View>

      {loading ? (
        <View style={styles.cargaWrap}>
          <SkeletonTarjetas filas={3} />
          {slow ? (
            <Text style={[tip.pequeno, { color: tema.ambar, marginTop: esp.lg, textAlign: "center" }]}>
              El servidor puede tardar hasta un minuto en despertar.
            </Text>
          ) : null}
        </View>
      ) : error ? (
        <View style={styles.centroWrap}>
          <View
            accessibilityRole="alert"
            style={[styles.bloqueError, { backgroundColor: tema.peligroSuave, borderLeftColor: tema.peligro, borderRadius: r.s }]}
          >
            <Icono nombre="alerta" tamano={18} color={tema.peligro} />
            <Text style={[tip.pequeno, { color: tema.peligro, flex: 1 }]}>{error}</Text>
          </View>
          <Boton titulo="Reintentar" variante="secondary" icono="reenviar" onPress={cargar} />
        </View>
      ) : noEncontrada || !persona ? (
        <View style={styles.centroWrap}>
          <EstadoVacio
            titulo="Persona no encontrada"
            mensaje="Puede que ya no esté disponible en el directorio."
            icono="buscar"
            accion={<Boton titulo="Volver al listado" icono="atras" onPress={volver} />}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.lista}
          showsVerticalScrollIndicator={false}
        >
          <Tarjeta>
            <View style={styles.ficha}>
              <Avatar nombre={nombreCompleto} tamano={72} />
              <View style={styles.fichaInfo}>
                <Text style={[tip.titulo, { color: tema.tinta }]} numberOfLines={2}>{nombreCompleto}</Text>
                <View style={styles.filaChips}>
                  {persona.edad != null ? <Chip etiqueta={`${persona.edad} años`} colorPunto={tema.acento} /> : null}
                  {persona.ciudad ? (
                    <View style={styles.filaIcono}>
                      <Icono nombre="ubicacion" tamano={15} color={tema.tintaSuave} />
                      <Text style={[tip.pequeno, { color: tema.tintaSuave }]} numberOfLines={1}>{persona.ciudad}</Text>
                    </View>
                  ) : null}
                </View>
                {persona.fecha_nacimiento ? (
                  <Text style={[tip.pequeno, { color: tema.tintaSuave, marginTop: esp.xs }]}>
                    Nacimiento: {persona.fecha_nacimiento}
                  </Text>
                ) : null}
              </View>
            </View>
          </Tarjeta>

          <View style={styles.seccion}>
            <View style={styles.seccionCabecera}>
              <View style={styles.seccionTitulo}>
                <Text style={[tip.etiqueta, { color: tema.tintaSuave }]}>TELÉFONOS</Text>
                <Text style={[tip.pequeno, { color: tema.tintaSuave }]}>{telefonos.length}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Agregar teléfono"
                onPress={() => abrirAgregar("telefono")}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.botonMas,
                  { backgroundColor: tema.acentoSuave, borderRadius: r.m },
                  pressed && styles.presionado,
                ]}
              >
                <Icono nombre="nuevo" tamano={20} color={tema.acento} />
              </Pressable>
            </View>
            {telefonos.length === 0 ? (
              <Tarjeta>
                <Text style={[tip.pequeno, { color: tema.tintaSuave }]}>Sin teléfonos registrados.</Text>
              </Tarjeta>
            ) : (
              <Tarjeta padding={0}>
                {telefonos.map((telefono, indice) => {
                  const color = COLOR_TIPO(tema, telefono.tipo);
                  return (
                    <View
                      key={String(telefono.id ?? indice)}
                      style={[
                        styles.filaTelefono,
                        indice > 0 && { borderTopWidth: 1, borderTopColor: tema.linea },
                      ]}
                    >
                      <View style={[styles.badge, { backgroundColor: tema.superficie2 }]}>
                        <Icono nombre="telefonos" tamano={18} color={color} />
                      </View>
                      <View style={{ flex: 1, gap: esp.xs }}>
                        <Text style={[tip.cuerpo, { color: tema.tinta, fontWeight: "700" }]} numberOfLines={1}>
                          {telefono.numero || "Sin número"}
                        </Text>
                        <View style={styles.filaIcono}>
                          <Chip etiqueta={telefono.tipo || "Otro"} colorPunto={color} />
                          <View style={[styles.puntoEstado, { backgroundColor: telefono.activo ? tema.exito : tema.tintaSuave }]} />
                          <Text style={[tip.pequeno, { color: tema.tintaSuave }]}>
                            {telefono.activo ? "Activo" : "Inactivo"}
                          </Text>
                        </View>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Eliminar teléfono ${telefono.numero || ""}`}
                        onPress={() => pedirBorrarTelefono(telefono)}
                        hitSlop={6}
                        style={({ pressed }) => [
                          styles.botonEliminar,
                          { backgroundColor: tema.peligroSuave, borderColor: tema.linea, borderRadius: r.m },
                          pressed && styles.presionado,
                        ]}
                      >
                        <Icono nombre="eliminar" tamano={16} color={tema.peligro} />
                      </Pressable>
                    </View>
                  );
                })}
              </Tarjeta>
            )}
          </View>

          <View style={styles.seccion}>
            <View style={styles.seccionCabecera}>
              <View style={styles.seccionTitulo}>
                <Text style={[tip.etiqueta, { color: tema.tintaSuave }]}>PERFILES SOCIALES</Text>
                <Text style={[tip.pequeno, { color: tema.tintaSuave }]}>{perfiles.length}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Agregar perfil social"
                onPress={() => abrirAgregar("red")}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.botonMas,
                  { backgroundColor: tema.acentoSuave, borderRadius: r.m },
                  pressed && styles.presionado,
                ]}
              >
                <Icono nombre="nuevo" tamano={20} color={tema.acento} />
              </Pressable>
            </View>
            {perfiles.length === 0 ? (
              <Tarjeta>
                <Text style={[tip.pequeno, { color: tema.tintaSuave }]}>Sin perfiles sociales registrados.</Text>
              </Tarjeta>
            ) : (
              <View style={styles.filaChipsWrap}>
                {perfiles.map((perfil, indice) => {
                  const red = nombreRed(perfil.red_social_id);
                  const etiqueta = red || `Red #${perfil.red_social_id ?? "?"}`;
                  return (
                    <View
                      key={`${perfil.red_social_id}-${indice}`}
                      style={[
                        styles.chipUnido,
                        { backgroundColor: tema.superficie, borderColor: tema.linea, borderRadius: r.pill },
                      ]}
                    >
                      <Pressable
                        accessibilityRole="link"
                        accessibilityLabel={`Abrir perfil de ${etiqueta}`}
                        onPress={() => abrirUrl(perfil.url_perfil)}
                        style={({ pressed }) => [styles.chipContenido, pressed && styles.presionado]}
                      >
                        <View style={[styles.puntoRed, { backgroundColor: colorDeNombre(etiqueta) }]} />
                        <Text style={[tip.pequeno, { color: tema.tinta, fontWeight: "700" }]} numberOfLines={1}>
                          {etiqueta}
                        </Text>
                        <Icono nombre="enlace" tamano={14} color={tema.acento} />
                      </Pressable>
                      <View style={[styles.chipSeparador, { backgroundColor: tema.linea }]} />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Eliminar perfil de ${etiqueta}`}
                        onPress={() => pedirBorrarPerfil(perfil)}
                        hitSlop={8}
                        style={({ pressed }) => [styles.chipCerrar, pressed && styles.presionado]}
                      >
                        <Icono nombre="cerrar" tamano={14} color={tema.tintaSuave} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>
      )}

      <Hoja visible={agregar === "telefono"} onClose={cerrarAgregar} titulo="Nuevo teléfono" teclado>
        <Campo
          etiqueta="Número"
          valor={numNuevo}
          onChangeText={setNumNuevo}
          requerido
          icono="telefonos"
          placeholder="Ej. +573001112233"
          keyboardType="phone-pad"
          autoCapitalize="none"
          returnKeyType="done"
          onSubmitEditing={guardarTelefono}
        />
        <Text style={[tip.etiqueta, { color: tema.tintaSuave, marginBottom: esp.sm }]}>TIPO</Text>
        <ControlSegmentado
          opciones={TIPOS_TELEFONO}
          valor={tipoNuevo}
          onChange={setTipoNuevo}
          deshabilitado={guardando}
        />
        <BloqueError texto={formError} />
        <Boton
          titulo="Agregar teléfono"
          icono="nuevo"
          onPress={guardarTelefono}
          cargando={guardando}
          estilo={styles.accionHoja}
        />
      </Hoja>

      <Hoja visible={agregar === "red"} onClose={cerrarAgregar} titulo="Nuevo perfil social" teclado>
        <Text style={[tip.etiqueta, { color: tema.tintaSuave, marginBottom: esp.sm }]}>RED SOCIAL</Text>
        {redes.length === 0 ? (
          <Text style={[tip.pequeno, { color: tema.tintaSuave, marginBottom: esp.lg }]}>
            Primero crea una red social en la sección de gestión.
          </Text>
        ) : (
          <View style={styles.chipsRed}>
            {redes.map((red) => {
              const activa = String(redNueva) === String(red.id);
              return (
                <Pressable
                  key={String(red.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activa }}
                  accessibilityLabel={`Red ${red.nombre}`}
                  onPress={() => elegirRed(red)}
                  style={({ pressed }) => [
                    styles.chipRed,
                    {
                      borderColor: activa ? tema.acento : tema.linea,
                      backgroundColor: activa ? tema.acentoSuave : tema.superficie,
                      borderRadius: r.pill,
                    },
                    pressed && styles.presionado,
                  ]}
                >
                  <View style={[styles.puntoRed, { backgroundColor: colorDeNombre(red.nombre) }]} />
                  <Text style={[tip.pequeno, { color: activa ? tema.acento : tema.tinta, fontWeight: "700" }]}>
                    {red.nombre}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
        <Campo
          etiqueta="URL del perfil"
          valor={urlNueva}
          onChangeText={setUrlNueva}
          requerido
          icono="enlace"
          placeholder="https://..."
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={guardarRed}
        />
        <BloqueError texto={formError} />
        <Boton
          titulo="Agregar perfil"
          icono="nuevo"
          onPress={guardarRed}
          cargando={guardando}
          estilo={styles.accionHoja}
        />
      </Hoja>

      <DialogoConfirmar
        visible={Boolean(borrarObjetivo)}
        titulo="Eliminar registro"
        mensaje={borrarObjetivo
          ? borrarObjetivo.tipo === "telefono"
            ? `¿Eliminar el teléfono ${borrarObjetivo.registro?.numero || ""}? Esta acción no se puede deshacer.`
            : `¿Eliminar el perfil de ${nombreRed(borrarObjetivo.registro?.red_social_id) || "esta red"}? Esta acción no se puede deshacer.`
          : ""}
        textoConfirmar="Eliminar"
        onCancelar={cerrarBorrado}
        onConfirmar={confirmarBorrado}
        cargando={borrando}
        error={borrarError}
      />
    </View>
  );
}

function BloqueError({ texto }) {
  const tema = useTema();
  if (!texto) return null;
  return (
    <View
      accessibilityRole="alert"
      style={[styles.bloqueError, { backgroundColor: tema.peligroSuave, borderLeftColor: tema.peligro, borderRadius: r.s, marginTop: esp.md }]}
    >
      <Icono nombre="alerta" tamano={18} color={tema.peligro} />
      <Text style={[tip.pequeno, { color: tema.peligro, flex: 1 }]}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1 },
  barra: {
    flexDirection: "row",
    alignItems: "center",
    gap: esp.md,
    paddingHorizontal: esp.lg,
    paddingBottom: esp.md,
    borderBottomWidth: 1,
  },
  botonVolver: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  cargaWrap: { flex: 1, paddingHorizontal: esp.lg, paddingTop: esp.lg },
  centroWrap: { flex: 1, justifyContent: "center", padding: esp.lg, gap: esp.lg },
  bloqueError: { flexDirection: "row", alignItems: "flex-start", gap: esp.sm, padding: esp.md, borderLeftWidth: 4 },
  lista: { padding: esp.lg, paddingBottom: esp.xxl, gap: esp.lg },
  ficha: { flexDirection: "row", alignItems: "center", gap: esp.lg },
  fichaInfo: { flex: 1, gap: esp.xs },
  filaChips: { flexDirection: "row", alignItems: "center", gap: esp.sm, flexWrap: "wrap" },
  filaIcono: { flexDirection: "row", alignItems: "center", gap: esp.xs, flexWrap: "wrap" },
  seccion: { gap: esp.sm },
  seccionCabecera: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: esp.xs },
  seccionTitulo: { flexDirection: "row", alignItems: "center", gap: esp.sm },
  botonMas: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  chipsRed: { flexDirection: "row", flexWrap: "wrap", gap: esp.sm, marginBottom: esp.lg },
  chipRed: { flexDirection: "row", alignItems: "center", gap: esp.sm, minHeight: 36, paddingHorizontal: esp.md, borderWidth: 1 },
  accionHoja: { marginTop: esp.lg },
  filaTelefono: { flexDirection: "row", alignItems: "center", gap: esp.md, padding: esp.lg },
  badge: { width: 40, height: 40, borderRadius: r.m, alignItems: "center", justifyContent: "center" },
  puntoEstado: { width: 8, height: 8, borderRadius: r.pill, marginLeft: esp.sm },
  filaChipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: esp.sm },
  chipUnido: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    overflow: "hidden",
  },
  chipContenido: {
    flexDirection: "row",
    alignItems: "center",
    gap: esp.sm,
    minHeight: 38,
    paddingHorizontal: esp.md,
  },
  chipSeparador: { width: 1, height: 22, opacity: 0.6 },
  chipCerrar: {
    alignItems: "center",
    justifyContent: "center",
    width: 34,
    minHeight: 38,
  },
  puntoRed: { width: 8, height: 8, borderRadius: r.pill },
  botonEliminar: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  presionado: { opacity: 0.9, transform: [{ scale: 0.98 }] },
});
