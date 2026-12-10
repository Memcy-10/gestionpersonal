import { useEffect, useRef } from "react";
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { colorDeNombre, esp, iniciales, r, sombra, tip, useMovimientoReducido, useTema } from "../../theme/theme";
import { Icono } from "./Iconos";

export function Tarjeta({ children, style, onPress, padding = esp.lg, accessibilityLabel }) {
  const tema = useTema();
  const base = [
    styles.tarjeta,
    { backgroundColor: tema.superficie, borderColor: tema.linea, borderRadius: r.m, padding },
    sombra(tema, { opacidad: 0.1, radio: 16, y: 8, elevacion: 3 }),
    style,
  ];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [...base, pressed && styles.presionado]}
    >
      {children}
    </Pressable>
  );
}

export function Chip({ etiqueta, colorPunto, activo = false, onPress, deshabilitado = false }) {
  const tema = useTema();
  const contenido = (
    <>
      {colorPunto ? <View style={[styles.punto, { backgroundColor: colorPunto }]} /> : null}
      <Text
        style={[
          tip.pequeno,
          { fontWeight: "700" },
          { color: activo ? tema.sobreAcento : tema.tintaSuave },
        ]}
        numberOfLines={1}
      >
        {etiqueta}
      </Text>
    </>
  );
  const base = [
    styles.chip,
    {
      borderRadius: r.pill,
      borderColor: activo ? tema.acento : tema.linea,
      backgroundColor: activo ? tema.acento : tema.superficie,
    },
  ];
  if (!onPress) return <View style={base}>{contenido}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: activo, disabled: deshabilitado }}
      disabled={deshabilitado}
      onPress={onPress}
      style={({ pressed }) => [...base, pressed && styles.presionado]}
    >
      {contenido}
    </Pressable>
  );
}

export function Avatar({ nombre, tamano = 44, color }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: tamano,
        height: tamano,
        borderRadius: r.pill,
        backgroundColor: color || colorDeNombre(nombre),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: Math.round(tamano * 0.36) }}>
        {iniciales(nombre)}
      </Text>
    </View>
  );
}

export function Boton({
  titulo,
  onPress,
  variante = "primary",
  icono,
  cargando = false,
  deshabilitado = false,
  compacto = false,
  estilo,
  accessibilityLabel,
}) {
  const tema = useTema();
  const apagado = deshabilitado || cargando;
  const variantes = {
    primary: { backgroundColor: tema.acento, borderWidth: 0 },
    secondary: { backgroundColor: "transparent", borderWidth: 1, borderColor: tema.linea },
    ghost: { backgroundColor: "transparent", borderWidth: 0 },
    danger: { backgroundColor: tema.peligro, borderWidth: 0 },
  };
  const colorTexto = {
    primary: tema.sobreAcento,
    secondary: tema.tinta,
    ghost: tema.acento,
    danger: tema.modo === "oscuro" ? "#2A0F0B" : "#FFFFFF",
  }[variante];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || titulo}
      accessibilityState={{ disabled: apagado, busy: cargando }}
      disabled={apagado}
      onPress={onPress}
      style={({ pressed }) => [
        styles.boton,
        {
          minHeight: compacto ? 40 : 50,
          paddingHorizontal: compacto ? esp.md : esp.lg,
          borderRadius: r.m,
        },
        variantes[variante],
        apagado && styles.apagado,
        pressed && !apagado && styles.presionado,
        estilo,
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={colorTexto} />
      ) : (
        <>
          {icono ? <Icono nombre={icono} tamano={compacto ? 16 : 18} color={colorTexto} /> : null}
          <Text style={[tip.cuerpo, { color: colorTexto, fontWeight: "700", fontSize: compacto ? 14 : 15 }]}>
            {titulo}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function EstadoVacio({ titulo, mensaje, icono = "vacio", accion }) {
  const tema = useTema();
  return (
    <View style={[styles.vacio, { backgroundColor: tema.superficie, borderColor: tema.linea }]}>
      <View style={[styles.vacioIcono, { backgroundColor: tema.acentoSuave, borderRadius: r.l }]}>
        <Icono nombre={icono} tamano={26} color={tema.acento} />
      </View>
      <Text style={[tip.seccion, { color: tema.tinta, textAlign: "center" }]}>{titulo}</Text>
      {mensaje ? (
        <Text style={[tip.pequeno, { color: tema.tintaSuave, textAlign: "center", marginTop: esp.xs }]}>
          {mensaje}
        </Text>
      ) : null}
      {accion ? <View style={{ marginTop: esp.lg, alignSelf: "stretch" }}>{accion}</View> : null}
    </View>
  );
}

export function Skeleton({ ancho = "100%", alto = 14, radio = r.s, style }) {
  const tema = useTema();
  const reducido = useMovimientoReducido();
  const opacidad = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    if (reducido) {
      opacidad.setValue(0.75);
      return undefined;
    }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(opacidad, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(opacidad, { toValue: 0.55, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [opacidad, reducido]);

  return (
    <Animated.View
      style={[
        { width: ancho, height: alto, borderRadius: radio, backgroundColor: tema.superficie2, opacity: opacidad },
        style,
      ]}
    />
  );
}

export function SkeletonTarjetas({ filas = 4 }) {
  const tema = useTema();
  return (
    <View style={{ gap: esp.md }}>
      {Array.from({ length: filas }).map((_, indice) => (
        <View
          key={indice}
          style={[
            styles.tarjeta,
            { backgroundColor: tema.superficie, borderColor: tema.linea, borderRadius: r.m, padding: esp.lg },
          ]}
        >
          <View style={styles.filaSkeleton}>
            <Skeleton ancho={44} alto={44} radio={r.pill} />
            <View style={{ flex: 1, gap: esp.sm }}>
              <Skeleton ancho="70%" alto={16} />
              <Skeleton ancho="45%" alto={12} />
            </View>
          </View>
          <Skeleton ancho="100%" alto={12} style={{ marginTop: esp.md }} />
          <Skeleton ancho="85%" alto={12} style={{ marginTop: esp.sm }} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: { borderWidth: 1, overflow: "hidden" },
  presionado: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  apagado: { opacity: 0.55 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: esp.sm,
    minHeight: 34,
    paddingHorizontal: esp.md,
    borderWidth: 1,
  },
  punto: { width: 8, height: 8, borderRadius: r.pill },
  boton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: esp.sm },
  vacio: { alignItems: "center", padding: esp.xxl, borderRadius: r.l, borderWidth: 1 },
  vacioIcono: { width: 58, height: 58, alignItems: "center", justifyContent: "center", marginBottom: esp.md },
  filaSkeleton: { flexDirection: "row", alignItems: "center", gap: esp.md },
});
