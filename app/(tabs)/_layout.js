import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { Tabs } from "expo-router";
import { r, useMovimientoReducido, useTema } from "../../src/theme/theme";
import { ICONOS, Icono } from "../../src/components/ui/Iconos";

// Pastilla animada detrás del ícono de la pestaña activa.
function TabIcon({ nombre, color, focused }) {
  const tema = useTema();
  const reducido = useMovimientoReducido();
  const avance = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    if (reducido) {
      avance.setValue(focused ? 1 : 0);
      return;
    }
    Animated.timing(avance, {
      toValue: focused ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [focused, avance, reducido]);

  return (
    <View style={styles.icono}>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: r.pill,
            backgroundColor: tema.acentoSuave,
            opacity: avance,
            transform: [{ scale: avance.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }],
          },
        ]}
      />
      <Icono nombre={nombre} color={color} tamano={21} />
    </View>
  );
}

function opciones(nombre, etiqueta) {
  return {
    title: etiqueta,
    tabBarLabel: etiqueta,
    tabBarIcon: ({ color, focused }) => (
      <TabIcon nombre={ICONOS[nombre]} color={color} focused={focused} />
    ),
  };
}

export default function TabsLayout() {
  const tema = useTema();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tema.acento,
        tabBarInactiveTintColor: tema.tintaSuave,
        tabBarShowLabel: true,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: styles.etiqueta,
        tabBarStyle: [
          styles.barra,
          { backgroundColor: tema.superficie, borderTopColor: tema.linea, borderTopWidth: 1 },
        ],
      }}
    >
      <Tabs.Screen name="personas" options={opciones("personas", "Personas")} />
      <Tabs.Screen name="telefonos" options={opciones("telefonos", "Teléfonos")} />
      <Tabs.Screen name="redes" options={opciones("redes", "Redes")} />
      <Tabs.Screen name="perfiles" options={opciones("perfiles", "Perfiles")} />
      <Tabs.Screen name="reportes" options={opciones("reportes", "Reportes")} />
      <Tabs.Screen name="index" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  barra: { height: 76, paddingTop: 8, paddingBottom: 10, paddingHorizontal: 6 },
  etiqueta: { fontSize: 11, fontWeight: "700", marginTop: 2 },
  icono: { width: 48, height: 28, alignItems: "center", justifyContent: "center" },
});
