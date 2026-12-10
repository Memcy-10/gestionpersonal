import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, StyleSheet, Text, View } from "react-native";
import { esp, tip, useMovimientoReducido, useTema } from "../theme/theme";
import { Monograma } from "./ui/Iconos";

export default function LoadingState({ label = "Cargando..." }) {
  const tema = useTema();
  const reducido = useMovimientoReducido();
  const [slow, setSlow] = useState(false);
  const pulso = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (reducido) return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulso, { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.timing(pulso, { toValue: 0.6, duration: 900, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulso, reducido]);

  return (
    <View style={[styles.contenedor, { backgroundColor: tema.fondo }]}>
      <Animated.View style={{ opacity: pulso }}>
        <Monograma color={tema.acento} colorTexto={tema.sobreAcento} tamano={64} radio={20} />
      </Animated.View>
      <ActivityIndicator size="large" color={tema.acento} />
      <Text style={[tip.cuerpo, { color: tema.tinta, fontWeight: "600" }]}>{label}</Text>
      {slow ? (
        <Text style={[tip.pequeno, { color: tema.tintaSuave, textAlign: "center" }]}>
          El servidor puede tardar hasta un minuto en despertar.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, alignItems: "center", justifyContent: "center", gap: esp.lg, padding: esp.xl },
});
