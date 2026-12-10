import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../providers/AuthContext";
import { esp, r, sombra, tip, useTema } from "../theme/theme";
import { Icono, Monograma } from "./ui/Iconos";
import { Avatar, Boton } from "./ui/Base";
import { Hoja } from "./ui/Capas";

// Avatar de la cuenta: iniciales si hay identidad, ícono de persona si no.
function AvatarCuenta({ nombre, tamano }) {
  const tema = useTema();
  if (nombre) return <Avatar nombre={nombre} tamano={tamano} />;
  return (
    <View
      style={{
        width: tamano,
        height: tamano,
        borderRadius: r.pill,
        backgroundColor: tema.acentoSuave,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icono nombre="persona" tamano={Math.round(tamano * 0.5)} color={tema.acento} />
    </View>
  );
}

export default function AppHeader() {
  const tema = useTema();
  const insets = useSafeAreaInsets();
  const { usuario, estaAutenticado, errorSesion, cerrarSesion } = useAuth();
  const [menuVisible, setMenuVisible] = useState(false);

  const identidad = usuario?.nombre || usuario?.correo || usuario?.email || "";
  const correo = usuario?.correo || usuario?.email || "";

  if (!estaAutenticado) return null;

  async function salir() {
    setMenuVisible(false);
    await cerrarSesion();
    router.replace("/login");
  }

  return (
    <View
      style={[
        styles.contenedor,
        {
          backgroundColor: tema.superficie,
          borderBottomColor: tema.linea,
          paddingTop: insets.top + esp.sm,
          borderBottomWidth: 1,
        },
        sombra(tema, { opacidad: 0.05, radio: 10, y: 4, elevacion: 2 }),
      ]}
    >
      <View style={styles.marca}>
        <Monograma color={tema.acento} colorTexto={tema.sobreAcento} tamano={34} />
        <Text style={[tip.seccion, { color: tema.tinta, marginLeft: esp.sm }]} numberOfLines={1}>
          Gestión de personas
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cuenta y cerrar sesión"
        onPress={() => setMenuVisible(true)}
        hitSlop={8}
      >
        <AvatarCuenta nombre={identidad || correo} tamano={38} />
      </Pressable>

      <Hoja visible={menuVisible} onClose={() => setMenuVisible(false)} titulo="Tu cuenta" scroll={false}>
        <View style={styles.cuenta}>
          <AvatarCuenta nombre={identidad || correo} tamano={54} />
          <View style={{ flex: 1 }}>
            {identidad ? (
              <Text style={[tip.cuerpo, { color: tema.tinta, fontWeight: "700" }]} numberOfLines={1}>
                {identidad}
              </Text>
            ) : null}
            {correo ? (
              <Text style={[tip.pequeno, { color: tema.tintaSuave }]} numberOfLines={1}>
                {correo}
              </Text>
            ) : null}
          </View>
        </View>
        {errorSesion ? (
          <Text style={[tip.pequeno, { color: tema.ambar, marginTop: esp.md }]}>{errorSesion}</Text>
        ) : null}
        <View style={{ marginTop: esp.xl }}>
          <Boton titulo="Cerrar sesión" variante="danger" icono="salir" onPress={salir} />
        </View>
      </Hoja>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: esp.lg,
    paddingBottom: esp.md,
  },
  marca: { flexDirection: "row", alignItems: "center", flexShrink: 1, paddingRight: esp.sm },
  cuenta: { flexDirection: "row", alignItems: "center", gap: esp.md },
});
