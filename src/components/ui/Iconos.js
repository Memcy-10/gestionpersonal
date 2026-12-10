import { Text, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

// Nombres de íconos (MaterialIcons, ya incluido en @expo/vector-icons) centralizados.
export const ICONOS = {
  personas: "groups",
  telefonos: "call",
  redes: "public",
  perfiles: "link",
  reportes: "picture-as-pdf",
  nuevo: "add",
  editar: "edit",
  eliminar: "delete-outline",
  detalle: "info-outline",
  cerrar: "close",
  confirmar: "check",
  alerta: "error-outline",
  exito: "check-circle-outline",
  reloj: "schedule",
  ubicacion: "place",
  correo: "mail-outline",
  candado: "lock-outline",
  ver: "visibility",
  ocultar: "visibility-off",
  persona: "person-outline",
  codigo: "verified-outline",
  reenviar: "refresh",
  avanzar: "arrow-forward",
  atras: "arrow-back",
  salir: "logout",
  buscar: "search",
  vacio: "inbox",
  documento: "description",
  descargar: "download",
  enlace: "open-in-new",
  carpeta: "folder-open",
  relojBloqueado: "hourglass-top",
};

export function Icono({ nombre, tamano = 22, color, style }) {
  // Acepta tanto la clave de ICONOS ("buscar") como el nombre real del glifo
  // de MaterialIcons ("search"), para no depender del nombre exacto en cada uso.
  const glifo = ICONOS[nombre] ?? nombre;
  return <MaterialIcons name={glifo} size={tamano} color={color} style={style} />;
}

// Monograma de marca: una "G" sobre un cuadrado de esquinas redondeadas.
export function Monograma({ color, colorTexto, tamano = 40, radio }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: tamano,
        height: tamano,
        borderRadius: radio ?? Math.round(tamano * 0.28),
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: color,
      }}
    >
      <Text
        style={{
          color: colorTexto,
          fontSize: Math.round(tamano * 0.5),
          fontWeight: "800",
          letterSpacing: -0.5,
        }}
      >
        G
      </Text>
    </View>
  );
}
