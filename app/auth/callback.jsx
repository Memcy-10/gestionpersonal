import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "../../src/providers/AuthContext";
import { apiFetch, authEndpoint, readJsonResponse } from "../../src/services/api";
import LoadingState from "../../src/components/LoadingState";
import { Boton, Tarjeta } from "../../src/components/ui/Base";
import { Icono } from "../../src/components/ui/Iconos";
import { esp, r, tip, useTema } from "../../src/theme/theme";

export default function OAuthCallback() {
  const params = useLocalSearchParams();
  const { iniciarSesion } = useAuth();
  const tema = useTema();
  const handled = useRef(false);
  const [error, setError] = useState("");
  const code = typeof params.codigo === "string" ? params.codigo : "";
  const oauthError = typeof params.error_description === "string"
    ? params.error_description
    : typeof params.error === "string"
      ? params.error
      : "";

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    async function exchangeCode() {
      if (oauthError || !code) {
        setError(oauthError || "No se recibió el código de autorización.");
        router.replace("/auth/callback");
        return;
      }

      try {
        const response = await apiFetch(authEndpoint("oauth/token"), {
          method: "POST",
          auth: false,
          body: JSON.stringify({ codigo: code }),
        });
        const data = await readJsonResponse(response);
        if (!data.token) throw new Error("El servidor no devolvió un token de sesión.");
        await iniciarSesion(data.token);
        router.replace("/personas");
      } catch (requestError) {
        setError(requestError.message || "No se pudo completar el inicio de sesión.");
        router.replace("/auth/callback");
      }
    }

    exchangeCode();
  }, [code, oauthError, iniciarSesion]);

  if (!error) return <LoadingState label="Completando inicio de sesión..." />;
  return (
    <View style={[styles.contenedor, { backgroundColor: tema.fondo }]}>
      <Tarjeta padding={esp.xl} style={styles.tarjeta}>
        <View style={[styles.icono, { backgroundColor: tema.peligroSuave, borderRadius: r.pill }]}>
          <Icono nombre="alerta" color={tema.peligro} tamano={28} />
        </View>
        <Text style={[tip.titulo, styles.titulo, { color: tema.tinta }]}>
          No se pudo iniciar sesión
        </Text>
        <Text accessibilityRole="alert" style={[tip.pequeno, styles.error, { color: tema.tintaSuave }]}>
          {error}
        </Text>
        <Boton
          titulo="Volver al inicio de sesión"
          variante="primary"
          icono="atras"
          onPress={() => router.replace("/login")}
          estilo={styles.boton}
        />
      </Tarjeta>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: esp.xl,
  },
  tarjeta: { width: "100%", maxWidth: 460, alignItems: "center" },
  icono: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: esp.md,
  },
  titulo: { textAlign: "center" },
  error: { textAlign: "center", marginTop: esp.sm },
  boton: { alignSelf: "stretch", marginTop: esp.lg },
});
