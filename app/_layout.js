import { Stack, router, usePathname } from "expo-router";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { AuthProvider, useAuth } from "../src/providers/AuthContext";
import LoadingState from "../src/components/LoadingState";
import { useTema } from "../src/theme/theme";

// Navegador raíz. Decide qué mostrar según la sesión:
// - cargando -> pantalla de marca (sin redirigir, el servicio puede tardar).
// - sin sesión -> grupo de autenticación (login / callback OAuth).
// - con sesión -> zona privada con pestañas.
function RouteGate() {
  const { estaAutenticado, cargando } = useAuth();
  const tema = useTema();
  const pathname = usePathname();
  const isLogin = pathname === "/login";
  const isCallback = pathname === "/auth/callback";
  const redirectPath = !estaAutenticado && !isLogin && !isCallback
    ? "/login"
    : estaAutenticado && isLogin
      ? "/personas"
      : null;

  useEffect(() => {
    if (!cargando && redirectPath) router.replace(redirectPath);
  }, [cargando, redirectPath]);

  if (cargando && !isCallback) return <LoadingState label="Restaurando sesión..." />;
  if (redirectPath) return <LoadingState label="Abriendo la pantalla..." />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: tema.fondo },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="login" />
      <Stack.Screen name="auth/callback" />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

export default function RootLayout() {
  const tema = useTema();
  return (
    <AuthProvider>
      <StatusBar style={tema.modo === "oscuro" ? "light" : "dark"} />
      <RouteGate />
    </AuthProvider>
  );
}
