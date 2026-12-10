import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { esp, r, tip, useMovimientoReducido, useTema } from "../../theme/theme";
import { Icono } from "./Iconos";

export function Campo({
  etiqueta,
  valor,
  onChangeText,
  error,
  ayuda,
  requerido = false,
  multiline = false,
  editable = true,
  icono,
  secureTextEntry = false,
  placeholderTextColor,
  inputRef,
  style,
  ...rest
}) {
  const tema = useTema();
  const [enfocado, setEnfocado] = useState(false);
  const [visible, setVisible] = useState(false);
  const colorBorde = error ? tema.peligro : enfocado ? tema.acento : tema.linea;
  const colorIcono = error ? tema.peligro : enfocado ? tema.acento : tema.tintaSuave;
  const halo = enfocado && !error
    ? { borderWidth: 2, shadowColor: tema.acento, shadowOpacity: 0.16, shadowRadius: 9, shadowOffset: { width: 0, height: 3 } }
    : null;

  return (
    <View style={[{ marginBottom: esp.lg }, style]}>
      {etiqueta ? (
        <View style={styles.filaEtiqueta}>
          <Text style={[tip.etiqueta, { color: error ? tema.peligro : tema.tintaSuave }]}>
            {etiqueta.toUpperCase()}
          </Text>
          {requerido ? (
            <View
              accessibilityElementsHidden
              importantForAccessibility="no"
              style={[styles.marcaObligatorio, { backgroundColor: error ? tema.peligro : tema.acento }]}
            />
          ) : null}
        </View>
      ) : null}
      <View
        style={[
          styles.contenedor,
          {
            backgroundColor: tema.superficie,
            borderColor: colorBorde,
            borderRadius: r.m,
            minHeight: multiline ? 96 : 52,
            alignItems: multiline ? "flex-start" : "center",
          },
          halo,
          !editable && styles.apagado,
        ]}
      >
        {icono ? (
          <Icono nombre={icono} tamano={20} color={colorIcono} style={styles.iconoCampo} />
        ) : null}
        <TextInput
          ref={inputRef}
          value={valor}
          onChangeText={onChangeText}
          editable={editable}
          multiline={multiline}
          secureTextEntry={secureTextEntry ? !visible : false}
          onFocus={() => setEnfocado(true)}
          onBlur={() => setEnfocado(false)}
          placeholderTextColor={placeholderTextColor || tema.tintaSuave}
          style={[
            styles.input,
            tip.cuerpo,
            { color: tema.tinta },
            multiline && styles.inputMultilinea,
          ]}
          {...rest}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
            onPress={() => setVisible((valorVisible) => !valorVisible)}
            hitSlop={8}
            style={styles.toggle}
          >
            <Icono nombre={visible ? "ocultar" : "ver"} tamano={20} color={tema.tintaSuave} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={[tip.pequeno, { color: tema.peligro, marginTop: esp.xs }]}>{error}</Text>
      ) : ayuda ? (
        <Text style={[tip.pequeno, { color: tema.tintaSuave, marginTop: esp.xs }]}>{ayuda}</Text>
      ) : null}
    </View>
  );
}

export function ControlSegmentado({ opciones, valor, onChange, deshabilitado = false }) {
  const tema = useTema();
  const reducido = useMovimientoReducido();
  const [ancho, setAncho] = useState(0);
  const mover = useRef(new Animated.Value(0)).current;
  const indice = Math.max(0, opciones.findIndex((o) => o.valor === valor));
  const relleno = esp.xs;
  const anchoItem = ancho > 0 ? (ancho - relleno * 2) / opciones.length : 0;

  useEffect(() => {
    if (reducido) {
      mover.setValue(indice);
      return;
    }
    Animated.timing(mover, { toValue: indice, duration: 200, useNativeDriver: true }).start();
  }, [indice, mover, reducido]);

  return (
    <View
      onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
      style={[styles.segmentado, { backgroundColor: tema.superficie2, borderRadius: r.m, padding: relleno }]}
    >
      {anchoItem > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicador,
            {
              width: anchoItem,
              borderRadius: r.s,
              backgroundColor: tema.superficie,
              transform: [{ translateX: Animated.multiply(mover, anchoItem) }],
            },
          ]}
        />
      ) : null}
      {opciones.map((opcion) => {
        const activo = opcion.valor === valor;
        return (
          <Pressable
            key={String(opcion.valor)}
            accessibilityRole="button"
            accessibilityState={{ selected: activo, disabled: deshabilitado }}
            disabled={deshabilitado}
            onPress={() => onChange(opcion.valor)}
            style={styles.segmentadoItem}
          >
            <Text
              numberOfLines={1}
              style={[tip.pequeno, { fontWeight: "700", textAlign: "center", color: activo ? tema.acento : tema.tintaSuave }]}
            >
              {opcion.etiqueta}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flexDirection: "row",
    borderWidth: 1,
    paddingHorizontal: esp.md,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: esp.sm,
    paddingHorizontal: 0,
  },
  inputMultilinea: { textAlignVertical: "top", minHeight: 76 },
  iconoCampo: { marginRight: esp.sm },
  toggle: { paddingLeft: esp.sm, justifyContent: "center", alignSelf: "stretch" },
  filaEtiqueta: { flexDirection: "row", alignItems: "center", marginBottom: esp.sm },
  marcaObligatorio: { width: 5, height: 5, borderRadius: r.pill, marginLeft: 5, opacity: 0.85 },
  apagado: { opacity: 0.6 },
  segmentado: { flexDirection: "row", position: "relative" },
  indicador: { position: "absolute", top: esp.xs, left: esp.xs, bottom: esp.xs },
  segmentadoItem: { flex: 1, minHeight: 38, alignItems: "center", justifyContent: "center", paddingHorizontal: esp.sm },
});
