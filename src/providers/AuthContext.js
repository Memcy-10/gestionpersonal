import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch, authEndpoint, readJsonResponse, registerAuthHandlers } from "../services/api";

const AuthContext = createContext(undefined);
const TOKEN_KEY = "@gestion-personas/auth-token";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [errorSesion, setErrorSesion] = useState("");
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const cerrarSesion = useCallback(async () => {
    setToken(null);
    setUsuario(null);
    setErrorSesion("");
    try {
      await AsyncStorage.removeItem(TOKEN_KEY);
    } catch (error) {
      console.error("No se pudo borrar el token guardado.", error);
      setErrorSesion("No se pudo borrar la sesión guardada en este dispositivo.");
    }
  }, []);

  useEffect(() => {
    return registerAuthHandlers(
      () => tokenRef.current,
      cerrarSesion,
    );
  }, [cerrarSesion]);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      let savedToken;
      try {
        savedToken = await AsyncStorage.getItem(TOKEN_KEY);
      } catch (error) {
        console.error("No se pudo leer la sesión guardada.", error);
        if (active) {
          setErrorSesion("No se pudo leer la sesión guardada en este dispositivo.");
        }
      }

      if (!active) return;
      if (!savedToken) {
        setCargando(false);
        return;
      }

      setToken(savedToken);
      try {
        const response = await apiFetch(authEndpoint("perfil"), { token: savedToken });
        if (response.status === 401) {
          await cerrarSesion();
          return;
        }
        if (!response.ok) {
          throw await readJsonResponse(response);
        }
        const profile = await response.json();
        if (active) setUsuario(profile.usuario ?? profile.cuenta ?? profile.data ?? profile);
      } catch (error) {
        console.error("No se pudo validar la sesión guardada.", error);
        if (active) {
          setErrorSesion(error.message || "No se pudo validar la sesión.");
        }
      } finally {
        if (active) setCargando(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, [cerrarSesion]);

  const iniciarSesion = useCallback(async (newToken) => {
    setCargando(true);
    setErrorSesion("");
    setToken(newToken);
    try {
      await AsyncStorage.setItem(TOKEN_KEY, newToken);
      const response = await apiFetch(authEndpoint("perfil"), { token: newToken });
      if (!response.ok) throw await readJsonResponse(response);
      const profile = await response.json();
      setUsuario(profile.usuario ?? profile.cuenta ?? profile.data ?? profile);
    } catch (error) {
      await cerrarSesion();
      throw error;
    } finally {
      setCargando(false);
    }
  }, [cerrarSesion]);

  const value = useMemo(() => ({
    token,
    usuario,
    estaAutenticado: Boolean(token),
    cargando,
    errorSesion,
    iniciarSesion,
    cerrarSesion,
  }), [token, usuario, cargando, errorSesion, iniciarSesion, cerrarSesion]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth() debe usarse dentro de un AuthProvider.");
  }
  return context;
}
