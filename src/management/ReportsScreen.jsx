import { useEffect, useState } from "react";
import { Platform, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import AppHeader from "../components/AppHeader";
import { apiFetch, readJsonResponse, reportsEndpoint } from "../services/api";
import { esp, r, tip, useTema } from "../theme/theme";
import { Boton, Tarjeta } from "../components/ui/Base";
import { Icono } from "../components/ui/Iconos";
import { ProgresoIndeterminado, Toast } from "../components/ui/Capas";

function getFilename(contentDisposition) {
  const encoded = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1].replace(/["']/g, ""));
    } catch (error) {
      console.error("El nombre del archivo del reporte no está codificado correctamente.", error);
    }
  }
  const standard = contentDisposition.match(/filename="?([^";]+)"?/i);
  return standard?.[1] || "reporte-personas.pdf";
}

function blobAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("No se pudo preparar el PDF para compartir."));
    };
    reader.onerror = () => reject(new Error("No se pudo leer el PDF descargado."));
    reader.readAsDataURL(blob);
  });
}

export default function ReportsScreen() {
  const tema = useTema();
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!loading) {
      setSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(timer);
  }, [loading]);

  async function downloadReport() {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const response = await apiFetch(reportsEndpoint("reportes/personas"));
      if (!response.ok) await readJsonResponse(response);
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        await readJsonResponse(response);
        throw new Error("El servidor devolvió una respuesta JSON en lugar del PDF.");
      }

      const filename = getFilename(response.headers.get("content-disposition") || "");
      const blob = await response.blob();
      if (!blob.size) throw new Error("El archivo PDF recibido está vacío.");

      if (Platform.OS === "web") {
        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      } else {
        const dataUrl = await blobAsDataUrl(blob);
        await Share.share({ title: filename, message: filename, url: dataUrl });
      }
      setNotice(`Reporte preparado: ${filename}`);
    } catch (requestError) {
      setError(requestError.message || "No se pudo descargar el reporte.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: tema.fondo }]}>
      <AppHeader />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Tarjeta padding={esp.xl} style={styles.card}>
          <View style={styles.docWrap}>
            <View style={[styles.doc, { backgroundColor: tema.superficie2, borderColor: tema.linea }]}>
              <View style={[styles.docLine, { backgroundColor: tema.linea }]} />
              <View style={[styles.docLine, styles.docLineCorta, { backgroundColor: tema.linea }]} />
              <View style={[styles.docLine, { backgroundColor: tema.linea }]} />
              <View style={[styles.docLine, styles.docLineCorta, { backgroundColor: tema.linea }]} />
            </View>
            <View style={[styles.docDetalle, { backgroundColor: tema.acento }]} />
          </View>

          <Text style={[tip.titulo, { color: tema.tinta }]}>Reporte de personal</Text>
          <Text style={[tip.pequeno, styles.descripcion, { color: tema.tintaSuave }]}>
            Incluye todas las personas activas con sus teléfonos y perfiles sociales.
          </Text>

          {loading ? (
            <View style={styles.progreso}>
              <ProgresoIndeterminado color={tema.acento} />
              {slow ? (
                <Text style={[tip.pequeno, styles.aviso, { color: tema.tintaSuave }]}>
                  Esto puede tardar un momento si el servidor estaba dormido.
                </Text>
              ) : null}
            </View>
          ) : null}

          {error ? (
            <View
              accessibilityRole="alert"
              style={[
                styles.error,
                { backgroundColor: tema.peligroSuave, borderLeftColor: tema.peligro, borderRadius: r.s },
              ]}
            >
              <Icono nombre="alerta" color={tema.peligro} tamano={18} />
              <Text style={[tip.pequeno, styles.errorTexto, { color: tema.peligro }]}>{error}</Text>
            </View>
          ) : null}

          <Boton
            titulo="Obtener PDF"
            variante="primary"
            icono="descargar"
            cargando={loading}
            deshabilitado={loading}
            onPress={downloadReport}
            estilo={styles.boton}
          />
        </Tarjeta>
      </ScrollView>

      <Toast mensaje={notice} tipo="exito" onClose={() => setNotice("")} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: esp.xl,
  },
  card: { width: "100%", maxWidth: 560, borderRadius: r.l },
  docWrap: { alignSelf: "flex-start", marginBottom: esp.lg },
  doc: {
    width: 76,
    height: 96,
    borderWidth: 1,
    borderRadius: r.s,
    padding: esp.md,
    justifyContent: "center",
    gap: esp.sm,
  },
  docLine: { height: 6, borderRadius: r.pill, width: "100%" },
  docLineCorta: { width: "60%" },
  docDetalle: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: r.s,
  },
  descripcion: { marginTop: esp.xs, marginBottom: esp.lg },
  progreso: { marginBottom: esp.lg },
  aviso: { marginTop: esp.sm },
  error: {
    flexDirection: "row",
    alignItems: "center",
    gap: esp.sm,
    padding: esp.md,
    borderLeftWidth: 4,
    marginBottom: esp.lg,
  },
  errorTexto: { flex: 1 },
  boton: { marginTop: esp.xs },
});
