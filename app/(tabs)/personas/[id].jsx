import { useLocalSearchParams } from "expo-router";
import PersonaDetailScreen from "../../../src/management/PersonaDetailScreen";

export default function PersonaDetailRoute() {
  const { id } = useLocalSearchParams();
  return <PersonaDetailScreen id={String(id ?? "")} />;
}
