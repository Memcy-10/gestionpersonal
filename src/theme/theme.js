import { useEffect, useState } from "react";
import { AccessibilityInfo, useColorScheme } from "react-native";

// Escala de espaciado en múltiplos de 4.
export const esp = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

// Radios.
export const r = { s: 8, m: 14, l: 22, pill: 999 };

// Escala tipográfica. La identidad se logra con jerarquía, peso y espaciado.
export const tip = {
  display: { fontSize: 30, fontWeight: "700", letterSpacing: -0.6 },
  titulo: { fontSize: 24, fontWeight: "700", letterSpacing: -0.4 },
  seccion: { fontSize: 18, fontWeight: "700", letterSpacing: -0.2 },
  cuerpo: { fontSize: 16, lineHeight: 24 },
  pequeno: { fontSize: 13, lineHeight: 19 },
  etiqueta: { fontSize: 12, fontWeight: "700", letterSpacing: 0.8 },
};

// Paleta de color determinista para avatares (funciona en ambos modos).
export const coloresAvatar = [
  "#1F6F5C",
  "#C8553D",
  "#3E6B8C",
  "#7A5CA8",
  "#2F8F5B",
  "#B07C2A",
  "#A64D6B",
];

const claro = {
  modo: "claro",
  fondo: "#F6F1E9",
  superficie: "#FFFDF8",
  superficie2: "#EFE8DC",
  superficieElevada: "#FFFFFF",
  tinta: "#1E2A27",
  tintaSuave: "#5C6A66",
  linea: "#DDD3C3",
  acento: "#1F6F5C",
  acentoSuave: "#D6EBE3",
  sobreAcento: "#FFFFFF",
  marca: "#173B33",
  marcaTexto: "#FFFFFF",
  marcaDetalle: "#8FE0C4",
  calido: "#C8553D",
  calidoSuave: "#F3DED7",
  ambar: "#A5721C",
  ambarSuave: "#F6EBD3",
  exito: "#2F8F5B",
  exitoSuave: "#DDEBE1",
  peligro: "#B3372B",
  peligroSuave: "#F5DEDA",
  overlay: "rgba(30,42,39,0.45)",
  sombra: "#1E2A27",
};

const oscuro = {
  modo: "oscuro",
  fondo: "#14201D",
  superficie: "#1B2B27",
  superficie2: "#22352F",
  superficieElevada: "#213530",
  tinta: "#EDE7DA",
  tintaSuave: "#A5B3AE",
  linea: "#2C403A",
  acento: "#5FC7A8",
  acentoSuave: "#1F3A33",
  sobreAcento: "#0E1A17",
  marca: "#0E241E",
  marcaTexto: "#EDE7DA",
  marcaDetalle: "#5FC7A8",
  calido: "#E58A73",
  calidoSuave: "#3A2622",
  ambar: "#D9A441",
  ambarSuave: "#3A3020",
  exito: "#5FC7A8",
  exitoSuave: "#1E3327",
  peligro: "#E5725F",
  peligroSuave: "#3A2320",
  overlay: "rgba(0,0,0,0.6)",
  sombra: "#000000",
};

export const temas = { claro, oscuro };

// Entrega el tema activo según el esquema de color del sistema.
export function useTema() {
  const esquema = useColorScheme();
  return esquema === "dark" ? temas.oscuro : temas.claro;
}

// Sombra multiplataforma suave y cálida.
export function sombra(tema, { opacidad = 0.12, radio = 16, y = 8, elevacion = 4 } = {}) {
  return {
    shadowColor: tema.sombra,
    shadowOpacity: tema.modo === "oscuro" ? opacidad * 0.7 : opacidad,
    shadowRadius: radio,
    shadowOffset: { width: 0, height: y },
    elevation: elevacion,
  };
}

// Color de avatar determinista a partir de un texto.
export function colorDeNombre(texto) {
  const base = String(texto || "?").trim();
  let suma = 0;
  for (let i = 0; i < base.length; i += 1) suma += base.charCodeAt(i);
  return coloresAvatar[suma % coloresAvatar.length];
}

export function iniciales(texto) {
  const partes = String(texto || "").trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

// Respeta la preferencia del sistema de reducir movimiento.
export function useMovimientoReducido() {
  const [reducido, setReducido] = useState(false);
  useEffect(() => {
    let activo = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((valor) => {
      if (activo) setReducido(Boolean(valor));
    }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", (valor) => {
      setReducido(Boolean(valor));
    });
    return () => {
      activo = false;
      sub?.remove?.();
    };
  }, []);
  return reducido;
}
