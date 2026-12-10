import { Stack } from "expo-router";
import { useTema } from "../../../src/theme/theme";

// Stack anidado dentro de la pestaña Personas: listado -> detalle.
export default function PersonasLayout() {
  const tema = useTema();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: tema.fondo },
      }}
    />
  );
}
