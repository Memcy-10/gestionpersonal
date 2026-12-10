import { useEffect, useRef, useState } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { esp, r, sombra, tip, useMovimientoReducido, useTema } from "../../theme/theme";
import { Icono } from "./Iconos";
import { Boton } from "./Base";

export function Hoja({ visible, onClose, titulo, children, teclado = false, scroll = true }) {
  const tema = useTema();
  const insets = useSafeAreaInsets();

  const cuerpo = scroll ? (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: esp.lg, paddingBottom: esp.xl }}>
      {children}
    </ScrollView>
  ) : (
    <View style={{ padding: esp.lg }}>{children}</View>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: tema.overlay }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Cerrar" />
        <View
          accessibilityViewIsModal
          style={[
            styles.hoja,
            {
              backgroundColor: tema.fondo,
              paddingBottom: insets.bottom + esp.md,
              borderTopLeftRadius: r.l,
              borderTopRightRadius: r.l,
            },
          ]}
        >
          <View style={{ alignItems: "center", paddingTop: esp.sm }}>
            <View style={{ width: 42, height: 4, borderRadius: r.pill, backgroundColor: tema.linea }} />
          </View>
          <View style={styles.hojaCabecera}>
            <Text style={[tip.titulo, { color: tema.tinta, flex: 1 }]} numberOfLines={2}>{titulo}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              onPress={onClose}
              hitSlop={8}
              style={[styles.cerrar, { backgroundColor: tema.superficie2, borderRadius: r.m }]}
            >
              <Icono nombre="close" color={tema.acento} tamano={20} />
            </Pressable>
          </View>
          {teclado ? (
            <KeyboardAvoidingView
              style={{ flexShrink: 1 }}
              behavior="padding"
            >
              {cuerpo}
            </KeyboardAvoidingView>
          ) : cuerpo}
        </View>
      </View>
    </Modal>
  );
}

export function DialogoConfirmar({
  visible,
  titulo,
  mensaje,
  textoConfirmar = "Eliminar",
  textoCancelar = "Cancelar",
  onConfirmar,
  onCancelar,
  cargando = false,
  error,
}) {
  const tema = useTema();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancelar} statusBarTranslucent>
      <View style={[styles.overlay, { backgroundColor: tema.overlay, justifyContent: "center", padding: esp.xl }]}>
        <View
          accessibilityViewIsModal
          style={[
            styles.dialogo,
            { backgroundColor: tema.superficie, borderColor: tema.linea, borderRadius: r.l, padding: esp.xl },
          ]}
        >
          <View style={[styles.dialogoIcono, { backgroundColor: tema.calidoSuave, borderRadius: r.l }]}>
            <Icono nombre="alerta" tamano={26} color={tema.calido} />
          </View>
          <Text style={[tip.seccion, { color: tema.tinta }]}>{titulo}</Text>
          {mensaje ? (
            <Text style={[tip.cuerpo, { color: tema.tintaSuave, marginTop: esp.sm }]}>{mensaje}</Text>
          ) : null}
          {error ? (
            <View
              accessibilityRole="alert"
              style={[
                styles.dialogoError,
                { backgroundColor: tema.peligroSuave, borderLeftColor: tema.peligro, borderRadius: r.s, marginTop: esp.md },
              ]}
            >
              <Text style={[tip.pequeno, { color: tema.peligro }]}>{error}</Text>
            </View>
          ) : null}
          <View style={{ flexDirection: "row", gap: esp.md, marginTop: esp.xl }}>
            <View style={{ flex: 1 }}>
              <Boton titulo={textoCancelar} variante="secondary" onPress={onCancelar} deshabilitado={cargando} />
            </View>
            <View style={{ flex: 1 }}>
              <Boton titulo={textoConfirmar} variante="danger" onPress={onConfirmar} cargando={cargando} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function Toast({ mensaje, tipo = "exito", onClose, duracion = 4000 }) {
  const tema = useTema();
  const insets = useSafeAreaInsets();
  const reducido = useMovimientoReducido();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!mensaje) return undefined;
    Animated.timing(anim, { toValue: 1, duration: reducido ? 0 : 200, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: reducido ? 0 : 200, useNativeDriver: true }).start(({ finished }) => {
        if (finished) onClose?.();
      });
    }, duracion);
    return () => clearTimeout(timer);
  }, [mensaje, duracion, anim, onClose, reducido]);

  if (!mensaje) return null;

  const color = { exito: tema.exito, peligro: tema.peligro, info: tema.acento, aviso: tema.ambar }[tipo] || tema.acento;
  const fondo = { exito: tema.exitoSuave, peligro: tema.peligroSuave, info: tema.acentoSuave, aviso: tema.ambarSuave }[tipo] || tema.acentoSuave;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.toast,
        {
          top: insets.top + esp.sm,
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) }],
        },
      ]}
    >
      <View
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={[styles.toastCaja, { backgroundColor: fondo, borderLeftColor: color, borderRadius: r.m }, sombra(tema, { opacidad: 0.15 })]}
      >
        <Icono nombre={tipo === "peligro" ? "alerta" : "exito"} color={color} tamano={18} />
        <Text style={[tip.pequeno, { flex: 1, color: tema.tinta, fontWeight: "600" }]}>{mensaje}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar aviso" onPress={onClose} hitSlop={8}>
          <Icono nombre="close" color={tema.tintaSuave} tamano={16} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

export function ProgresoIndeterminado({ color }) {
  const tema = useTema();
  const reducido = useMovimientoReducido();
  const [ancho, setAncho] = useState(0);
  const avance = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducido || ancho === 0) return undefined;
    const loop = Animated.loop(Animated.timing(avance, { toValue: 1, duration: 1200, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [avance, ancho, reducido]);

  return (
    <View
      onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
      style={{ height: 6, borderRadius: r.pill, backgroundColor: tema.superficie2, overflow: "hidden" }}
    >
      <Animated.View
        style={{
          width: "40%",
          height: "100%",
          borderRadius: r.pill,
          backgroundColor: color || tema.acento,
          transform: [{ translateX: avance.interpolate({ inputRange: [0, 1], outputRange: [-ancho * 0.5, ancho] }) }],
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  hoja: { maxHeight: "92%", overflow: "hidden" },
  hojaCabecera: {
    flexDirection: "row",
    alignItems: "center",
    gap: esp.md,
    paddingHorizontal: esp.lg,
    paddingTop: esp.md,
    paddingBottom: esp.sm,
  },
  cerrar: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  dialogo: { width: "100%", maxWidth: 420, alignSelf: "center", borderWidth: 1 },
  dialogoIcono: { width: 56, height: 56, alignItems: "center", justifyContent: "center", marginBottom: esp.md },
  dialogoError: { padding: esp.md, borderLeftWidth: 4 },
  toast: { position: "absolute", left: esp.lg, right: esp.lg, zIndex: 50 },
  toastCaja: { flexDirection: "row", alignItems: "center", gap: esp.sm, padding: esp.md, borderLeftWidth: 4 },
});
