import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { Boton } from "../src/components/ui/Base";
import { Monograma } from "../src/components/ui/Iconos";
import { esp, tip, useTema } from "../src/theme/theme";

export default function NotFoundRoute() {
  const tema = useTema();
  return (
    <View style={[styles.contenedor, { backgroundColor: tema.fondo }]}>
      <Monograma color={tema.acento} colorTexto={tema.sobreAcento} tamano={48} />
      <Text style={[styles.codigo, { color: tema.calido }]}>404</Text>
      <Text style={[tip.cuerpo, styles.mensaje, { color: tema.tintaSuave }]}>
        No encontramos esta pantalla.
      </Text>
      <Boton
        titulo="Volver al inicio"
        variante="primary"
        icono="atras"
        onPress={() => router.replace("/")}
        estilo={styles.boton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: esp.xl,
    gap: esp.md,
  },
  codigo: { fontSize: 72, fontWeight: "800", letterSpacing: -2 },
  mensaje: { textAlign: "center" },
  boton: { alignSelf: "stretch", maxWidth: 280, width: "100%", marginTop: esp.sm },
});
