import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import AppHeader from "../components/AppHeader";
import { apiFetch, managementEndpoint, readJsonResponse } from "../services/api";
import { colorDeNombre, esp, r, sombra, tip, useTema } from "../theme/theme";
import { Avatar, Boton, Chip, EstadoVacio, SkeletonTarjetas, Tarjeta } from "../components/ui/Base";
import { Campo, ControlSegmentado } from "../components/ui/Formulario";
import { DialogoConfirmar, Hoja, Toast } from "../components/ui/Capas";
import { Icono } from "../components/ui/Iconos";

const blockedPersonFields = new Set([
  "edad", "age", "estado", "status", "verificado", "verificada",
  "verificacion", "verified", "isverified", "telefonos", "phones",
  "perfiles", "perfilessociales", "socialprofiles",
]);

function stripProtectedFields(value, endpoint, isCreate = false) {
  if (Array.isArray(value)) {
    return value.map((item) => stripProtectedFields(item, endpoint, isCreate));
  }
  if (!value || typeof value !== "object") return value;

  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => {
        const normalized = key
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[_-]/g, "");
        if (endpoint === "usuarios" && (
          blockedPersonFields.has(normalized) ||
          normalized.includes("verificacion") ||
          normalized.includes("verified") ||
          normalized.startsWith("estado")
        )) return false;
        if (endpoint === "usuarios" && (
          normalized.includes("telefono") ||
          normalized.includes("phone") ||
          normalized.includes("perfil") ||
          normalized.includes("profile")
        )) return false;
        if (isCreate && (normalized === "id" || normalized === "_id")) return false;
        return true;
      })
      .map(([key, item]) => [key, stripProtectedFields(item, endpoint, isCreate)]),
  );
}

function extractRecords(body) {
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.data?.data)) return body.data.data;
  if (Array.isArray(body?.resultados)) return body.resultados;
  if (Array.isArray(body?.items)) return body.items;
  if (body && typeof body === "object") {
    const array = Object.values(body).find((value) => Array.isArray(value));
    if (array) return array;
  }
  throw new Error("El servidor respondió, pero no se encontró una lista en su respuesta.");
}

function recordId(record, endpoint) {
  const knownId = record?.id ?? record?._id;
  if (knownId != null) return knownId;
  const entries = Object.entries(record || {}).filter(([, value]) => (
    value != null && typeof value !== "object"
  ));
  const normalize = (key) => key.toLowerCase().replace(/[_-]/g, "");
  const preferredIds = {
    usuarios: ["usuarioid", "idusuario", "personaid", "idpersona"],
    telefonos: ["telefonoid", "idtelefono", "phoneid", "idphone"],
    "redes-sociales": ["redsocialid", "idredsocial"],
  }[endpoint] || [];
  for (const preferredId of preferredIds) {
    const match = entries.find(([key]) => normalize(key) === preferredId);
    if (match) return match[1];
  }
  const entry = entries.find(([key]) => ["id", "_id"].includes(key.toLowerCase())) ||
    entries.find(([key]) => {
      const normalized = normalize(key);
      return (normalized.endsWith("id") || normalized.startsWith("id")) &&
        !normalized.includes("usuario") &&
        !normalized.includes("redsocial") &&
        !normalized.includes("telefono") &&
        !normalized.includes("phone");
    });
  return entry ? entry[1] : null;
}

function profilePath(record) {
  const redSocialId = record?.redSocialId ?? record?.red_social_id;
  const usuarioId = record?.usuarioId ?? record?.usuario_id;
  if (redSocialId == null || usuarioId == null) return null;
  return `${encodeURIComponent(redSocialId)}/${encodeURIComponent(usuarioId)}`;
}

function displayRecord(record) {
  const redSocialId = record?.redSocialId ?? record?.red_social_id;
  const usuarioId = record?.usuarioId ?? record?.usuario_id;
  return record?.nombre || record?.nombreCompleto || record?.name ||
    record?.numero || record?.url || record?.url_perfil || record?.urlPerfil ||
    record?.correo ||
    (redSocialId != null && usuarioId != null
      ? `Perfil #${usuarioId} · Red ${redSocialId}`
      : JSON.stringify(record));
}

// Elimina los registros que dependen del registro principal antes de borrarlo.
// El backend no hace cascada, así que la hacemos desde el frontend respetando
// la dirección de la dependencia: teléfono y perfil social dependen de la persona;
// el perfil social depende de la red social (nunca al revés).
async function eliminarDependientes(record, endpoint) {
  const errores = [];

  if (endpoint === "usuarios") {
    const telefonos = Array.isArray(record?.telefonos) ? record.telefonos : [];
    const perfiles = Array.isArray(record?.perfiles_sociales) ? record.perfiles_sociales : [];

    await Promise.all(telefonos.map(async (tel) => {
      try {
        const id = recordId(tel, "telefonos");
        if (id == null) return;
        const response = await apiFetch(managementEndpoint(`telefonos/${encodeURIComponent(id)}`), {
          method: "DELETE",
        });
        await readJsonResponse(response);
      } catch (err) {
        // 404 significa que ya no existe; lo tratamos como éxito.
        if (err.status !== 404) {
          errores.push(tel?.numero || `teléfono #${tel?.id ?? ""}`);
        }
      }
    }));

    await Promise.all(perfiles.map(async (perfil) => {
      try {
        const path = profilePath(perfil);
        if (path == null) return;
        const response = await apiFetch(managementEndpoint(`perfiles-sociales/${path}`), {
          method: "DELETE",
        });
        await readJsonResponse(response);
      } catch (err) {
        if (err.status !== 404) {
          errores.push(perfil?.url_perfil || "un perfil social");
        }
      }
    }));
  }

  if (endpoint === "redes-sociales") {
    const redId = recordId(record, "redes-sociales");
    if (redId != null) {
      try {
        const response = await apiFetch(managementEndpoint("perfiles-sociales"));
        const body = await readJsonResponse(response);
        const perfiles = extractRecords(body);
        const dependientes = perfiles.filter((p) => {
          const pid = p?.red_social_id ?? p?.redSocialId;
          return pid != null && String(pid) === String(redId);
        });
        await Promise.all(dependientes.map(async (perfil) => {
          try {
            const path = profilePath(perfil);
            if (path == null) return;
            const res = await apiFetch(managementEndpoint(`perfiles-sociales/${path}`), {
              method: "DELETE",
            });
            await readJsonResponse(res);
          } catch (err) {
            if (err.status !== 404) {
              errores.push(perfil?.url_perfil || "un perfil social");
            }
          }
        }));
      } catch {
        errores.push("los perfiles de esta red");
      }
    }
  }

  return errores;
}

function buildDeleteMessage(record, endpoint) {
  const nombre = displayRecord(record);
  if (endpoint === "usuarios") {
    const telefonos = Array.isArray(record?.telefonos) ? record.telefonos.length : 0;
    const perfiles = Array.isArray(record?.perfiles_sociales) ? record.perfiles_sociales.length : 0;
    const partes = [];
    if (telefonos) partes.push(`${telefonos} ${telefonos === 1 ? "teléfono" : "teléfonos"}`);
    if (perfiles) partes.push(`${perfiles} ${perfiles === 1 ? "perfil social" : "perfiles sociales"}`);
    const dependientes = partes.length ? ` También se eliminarán ${partes.join(" e ")}.` : "";
    return `${nombre}.${dependientes} Esta acción no se puede deshacer.`;
  }
  if (endpoint === "redes-sociales") {
    return `${nombre}. También se eliminarán los perfiles sociales asociados a esta red. Esta acción no se puede deshacer.`;
  }
  return `${nombre}. Esta acción no se puede deshacer.`;
}

function validatePayload(payload, endpoint) {
  const issues = [];

  function visit(value, parentKey = "") {
    if (!value || typeof value !== "object") {
      if (typeof value !== "string") return;
      const key = parentKey.toLowerCase();
      if ((key.includes("fecha") && key.includes("nacimiento")) &&
        value && new Date(value).getTime() > Date.now()) {
        issues.push("La fecha de nacimiento no puede ser futura.");
      }
      if ((key.includes("url") || key.includes("enlace")) && value &&
        !/^https?:\/\//i.test(value)) {
        issues.push("Las URL deben comenzar con http:// o https://.");
      }
      if (endpoint === "telefonos" &&
        (key.includes("numero") || key.includes("telefono") || key.includes("phone")) &&
        value && !/^\+?\d{7,15}$/.test(value)) {
        issues.push("El número debe tener de 7 a 15 dígitos y puede iniciar con +.");
      }
      if (endpoint === "telefonos" && (key === "tipo" || key === "type") &&
        !["Celular", "Fijo", "Trabajo", "Otro"].includes(value)) {
        issues.push("El tipo debe ser Celular, Fijo, Trabajo u Otro.");
      }
      return;
    }

    Object.entries(value).forEach(([key, child]) => visit(child, key));
  }

  visit(payload);
  return [...new Set(issues)];
}

// Campos exactos que acepta el servicio de gestión (srv-gestion) por endpoint.
const endpointSchema = {
  usuarios: [
    { key: "nombre", label: "Nombre", required: true, placeholder: "Ej. Ana María" },
    { key: "apellido", label: "Apellido", required: true, placeholder: "Ej. Gómez" },
    {
      key: "fecha_nacimiento",
      label: "Fecha de nacimiento",
      required: true,
      placeholder: "AAAA-MM-DD",
      kind: "date",
    },
    { key: "ciudad", label: "Ciudad", required: true, placeholder: "Ej. Bogotá" },
  ],
  telefonos: [
    {
      key: "usuario_id",
      label: "Persona",
      required: true,
      kind: "reference",
      source: "usuarios",
      placeholder: "Elegir persona",
    },
    {
      key: "numero",
      label: "Número",
      required: true,
      placeholder: "Ej. +573001112233",
      kind: "phone",
    },
    {
      key: "tipo",
      label: "Tipo",
      required: true,
      kind: "segment",
      options: ["Celular", "Fijo", "Trabajo", "Otro"],
    },
    { key: "activo", label: "Activo", kind: "boolean" },
  ],
  "redes-sociales": [
    { key: "nombre", label: "Nombre", required: true, placeholder: "Ej. Instagram" },
  ],
  "perfiles-sociales": [
    {
      key: "red_social_id",
      label: "Red social",
      required: true,
      kind: "reference",
      source: "redes-sociales",
      placeholder: "Elegir red social",
    },
    {
      key: "usuario_id",
      label: "Persona",
      required: true,
      kind: "reference",
      source: "usuarios",
      placeholder: "Elegir persona",
    },
    {
      key: "url_perfil",
      label: "URL del perfil",
      required: true,
      placeholder: "https://...",
      kind: "url",
    },
  ],
};

const CONFIG = {
  usuarios: { listPath: "usuarios/detalle", singular: "persona", plural: "personas", crear: "Nueva persona", icono: "personas" },
  telefonos: { listPath: "telefonos", singular: "teléfono", plural: "teléfonos", crear: "Nuevo teléfono", icono: "telefonos" },
  "redes-sociales": { listPath: "redes-sociales", singular: "red social", plural: "redes sociales", crear: "Nueva red social", icono: "redes" },
  "perfiles-sociales": { listPath: "perfiles-sociales", singular: "perfil social", plural: "perfiles sociales", crear: "Nuevo perfil social", icono: "perfiles" },
};

const COLOR_TIPO = (tema, tipo) => ({
  Celular: tema.acento,
  Fijo: tema.calido,
  Trabajo: tema.ambar,
  Otro: tema.tintaSuave,
}[tipo] || tema.tintaSuave);

function fieldsFor(endpoint, records) {
  if (endpointSchema[endpoint]) return endpointSchema[endpoint];
  const keys = new Set();
  records.slice(0, 5).forEach((record) => {
    if (record && typeof record === "object") {
      Object.keys(stripProtectedFields(record, endpoint, true)).forEach((key) => keys.add(key));
    }
  });
  return [...keys].map((key) => ({ key, label: prettyFieldKey(key) }));
}

function initialFormValues(schema) {
  return Object.fromEntries(
    schema.map((field) => [field.key, field.kind === "boolean" ? true : ""]),
  );
}

function formValuesFromRecord(schema, record) {
  return Object.fromEntries(schema.map((field) => {
    const raw = record?.[field.key];
    if (field.kind === "boolean") return [field.key, raw == null ? true : Boolean(raw)];
    return [field.key, raw == null ? "" : String(raw)];
  }));
}

function buildPayload(schema, formValues) {
  const payload = {};
  schema.forEach((field) => {
    const value = formValues[field.key];
    if (field.kind === "boolean") {
      payload[field.key] = value !== false;
      return;
    }
    const text = String(value ?? "").trim();
    if (text === "") return;
    payload[field.key] = text;
  });
  return payload;
}

function prettyFieldKey(key) {
  return key
    .replace(/[_-]/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

const keyboardByKind = { number: "numeric", phone: "phone-pad", url: "url" };

// Dominios conocidos para sugerir el inicio de la URL del perfil al elegir la red social.
const DOMINIOS_RED = {
  instagram: "instagram.com",
  facebook: "facebook.com",
  twitter: "twitter.com",
  x: "x.com",
  tiktok: "tiktok.com",
  linkedin: "linkedin.com",
  youtube: "youtube.com",
  github: "github.com",
  whatsapp: "wa.me",
  telegram: "t.me",
  snapchat: "snapchat.com",
  pinterest: "pinterest.com",
  threads: "threads.net",
  twitch: "twitch.tv",
  discord: "discord.gg",
  reddit: "reddit.com",
};

function prefijoDeRed(nombre) {
  const clave = String(nombre || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9.-]/g, "");
  if (!clave) return "https://";
  return `https://${DOMINIOS_RED[clave] || `${clave}.com`}/`;
}

function mapearDetalles(detalles, camposValidos) {
  const mapa = {};
  (detalles || []).forEach((detalle) => {
    if (typeof detalle !== "string") return;
    const separador = detalle.indexOf(":");
    if (separador === -1) return;
    const campo = detalle.slice(0, separador).trim();
    const motivo = detalle.slice(separador + 1).trim();
    if (campo && camposValidos.has(campo)) mapa[campo] = motivo;
  });
  return mapa;
}

export default function ManagementScreen({ endpoint, title }) {
  const tema = useTema();
  const config = CONFIG[endpoint] || CONFIG.usuarios;

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [slow, setSlow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [erroresCampo, setErroresCampo] = useState({});
  const [confirmError, setConfirmError] = useState("");
  const [aviso, setAviso] = useState(null);
  const [search, setSearch] = useState("");
  const [editorVisible, setEditorVisible] = useState(false);
  const [editorMode, setEditorMode] = useState("create");
  const [fields, setFields] = useState([]);
  const [formValues, setFormValues] = useState({});
  const [editingRecord, setEditingRecord] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [selector, setSelector] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [referencias, setReferencias] = useState({ usuarios: [], "redes-sociales": [] });

  const camposValidos = useMemo(
    () => new Set((endpointSchema[endpoint] || []).map((field) => field.key)),
    [endpoint],
  );

  useEffect(() => {
    if (!loading) {
      setSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, [loading]);

  const cargar = useCallback(async ({ mostrarCarga = true } = {}) => {
    if (mostrarCarga) setLoading(true);
    setError("");
    try {
      const response = await apiFetch(managementEndpoint(config.listPath));
      const body = await readJsonResponse(response);
      setRecords(extractRecords(body));
    } catch (requestError) {
      setError(requestError.message || "No se pudo cargar la información.");
    } finally {
      if (mostrarCarga) setLoading(false);
    }
  }, [config.listPath]);

  const cargarReferencias = useCallback(async () => {
    const objetivos = [];
    if (endpoint !== "usuarios") objetivos.push("usuarios");
    if (endpoint === "perfiles-sociales") objetivos.push("redes-sociales");
    if (!objetivos.length) return;
    const resultado = {};
    await Promise.all(objetivos.map(async (ep) => {
      try {
        const response = await apiFetch(managementEndpoint(ep));
        const body = await readJsonResponse(response);
        resultado[ep] = extractRecords(body);
      } catch (requestError) {
        resultado[ep] = [];
      }
    }));
    setReferencias(resultado);
  }, [endpoint]);

  useEffect(() => {
    cargar();
    cargarReferencias();
  }, [cargar, cargarReferencias]);

  const recargar = useCallback(() => cargar({ mostrarCarga: false }), [cargar]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([cargar({ mostrarCarga: false }), cargarReferencias()]);
    setRefreshing(false);
  }, [cargar, cargarReferencias]);

  const nombreDePersona = useCallback((usuarioId) => {
    const encontrado = (referencias.usuarios || []).find(
      (usuario) => String(usuario.id) === String(usuarioId),
    );
    if (!encontrado) return "";
    return `${encontrado.nombre ?? ""} ${encontrado.apellido ?? ""}`.trim();
  }, [referencias]);

  const nombreDeRed = useCallback((redId) => {
    const encontrada = (referencias["redes-sociales"] || []).find(
      (red) => String(red.id) === String(redId),
    );
    return encontrada ? encontrada.nombre : "";
  }, [referencias]);

  const opcionesReferencia = useCallback((source) => {
    if (source === "usuarios") {
      return (referencias.usuarios || []).map((usuario) => ({
        valor: String(usuario.id),
        etiqueta: `${usuario.nombre ?? ""} ${usuario.apellido ?? ""}`.trim() || `Persona #${usuario.id}`,
        sub: usuario.ciudad,
      }));
    }
    if (source === "redes-sociales") {
      return (referencias["redes-sociales"] || []).map((red) => ({
        valor: String(red.id),
        etiqueta: red.nombre,
        sub: "",
      }));
    }
    return [];
  }, [referencias]);

  const filtrados = useMemo(() => {
    const consulta = search.trim().toLowerCase();
    if (!consulta) return records;
    return records.filter((record) => {
      let texto = "";
      if (endpoint === "usuarios") {
        texto = `${record.nombre ?? ""} ${record.apellido ?? ""} ${record.ciudad ?? ""}`;
      } else if (endpoint === "telefonos") {
        texto = `${record.numero ?? ""} ${record.tipo ?? ""} ${nombreDePersona(record.usuario_id)}`;
      } else if (endpoint === "redes-sociales") {
        texto = `${record.nombre ?? ""}`;
      } else if (endpoint === "perfiles-sociales") {
        texto = `${record.url_perfil ?? ""} ${nombreDeRed(record.red_social_id)} ${nombreDePersona(record.usuario_id)}`;
      }
      return texto.toLowerCase().includes(consulta);
    });
  }, [records, search, endpoint, nombreDePersona, nombreDeRed]);

  function openCreate() {
    setEditorMode("create");
    setEditingRecord(null);
    const schema = fieldsFor(endpoint, records);
    setFields(schema);
    setFormValues(initialFormValues(schema));
    setFormError("");
    setErroresCampo({});
    setSelector(null);
    setEditorVisible(true);
  }

  function openEdit(record) {
    setEditorMode("edit");
    setEditingRecord(record);
    const schema = fieldsFor(endpoint, records);
    setFields(schema);
    setFormValues(formValuesFromRecord(schema, record));
    setFormError("");
    setErroresCampo({});
    setSelector(null);
    setEditorVisible(true);
  }

  function cerrarEditor() {
    if (busy) return;
    setEditorVisible(false);
    setSelector(null);
    setFormError("");
    setErroresCampo({});
  }

  function setFormValue(key, value) {
    setFormValues((previous) => ({ ...previous, [key]: value }));
    setErroresCampo((previous) => {
      if (!previous[key]) return previous;
      const copia = { ...previous };
      delete copia[key];
      return copia;
    });
  }

  function abrirSelector(field) {
    setBusqueda("");
    setSelector(field);
  }

  function elegirOpcionReferencia(opcion) {
    setFormValue(selector.key, opcion.valor);
    // Al elegir una red social, sugiere el inicio de la URL (ej. https://instagram.com/).
    if (endpoint === "perfiles-sociales" && selector.key === "red_social_id") {
      const actual = String(formValues.url_perfil ?? "").trim();
      const soloPrefijo = actual === "" || /^https?:\/\/[^\s/]+\/?$/.test(actual);
      if (soloPrefijo) setFormValue("url_perfil", prefijoDeRed(opcion.etiqueta));
    }
    setSelector(null);
  }

  function abrirDetalle(id) {
    if (id == null) return;
    router.push({ pathname: "/personas/[id]", params: { id: String(id) } });
  }

  function erroresLocales() {
    const mapa = {};
    fields.forEach((field) => {
      const valor = formValues[field.key];
      const vacio = valor === "" || valor == null;
      if (field.required && vacio) {
        mapa[field.key] = "Este campo es obligatorio.";
        return;
      }
      if (field.kind === "date" && !vacio && !/^\d{4}-\d{2}-\d{2}$/.test(String(valor))) {
        mapa[field.key] = "Usa el formato AAAA-MM-DD.";
      }
    });
    return mapa;
  }

  async function saveRecord() {
    setFormError("");
    const locales = erroresLocales();
    if (Object.keys(locales).length) {
      setErroresCampo(locales);
      return;
    }
    setErroresCampo({});

    const payload = buildPayload(fields, formValues);
    const cleanPayload = stripProtectedFields(payload, endpoint, editorMode === "create");
    const issues = validatePayload(cleanPayload, endpoint);
    if (issues.length) {
      setFormError(issues.join("\n"));
      return;
    }

    let resourcePath = endpoint;
    if (editorMode === "edit") {
      const itemPath = endpoint === "perfiles-sociales"
        ? profilePath(editingRecord)
        : recordId(editingRecord, endpoint) == null
          ? null
          : encodeURIComponent(recordId(editingRecord, endpoint));
      if (itemPath == null) {
        setFormError("El registro no contiene el identificador requerido por la ruta del servicio.");
        return;
      }
      resourcePath += `/${itemPath}`;
    }

    setBusy(true);
    setFormError("");
    try {
      const response = await apiFetch(managementEndpoint(resourcePath), {
        method: editorMode === "create" ? "POST" : "PUT",
        body: JSON.stringify(cleanPayload),
      });
      await readJsonResponse(response);
      setEditorVisible(false);
      setAviso({ tipo: "exito", mensaje: editorMode === "create" ? "Registro creado." : "Cambios guardados." });
      await recargar();
    } catch (requestError) {
      setErroresCampo(mapearDetalles(requestError.detalles, camposValidos));
      setFormError(requestError.message || "No se pudo guardar el registro.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteRecord(record) {
    setConfirmError("");
    const itemPath = endpoint === "perfiles-sociales"
      ? profilePath(record)
      : recordId(record, endpoint) == null
        ? null
        : encodeURIComponent(recordId(record, endpoint));
    if (itemPath == null) {
      setConfirmError("No se encontró el identificador requerido para eliminar este registro.");
      return;
    }

    setBusy(true);
    try {
      // Borra primero los registros dependientes (el backend no hace cascada).
      const erroresDependientes = await eliminarDependientes(record, endpoint);
      if (erroresDependientes.length) {
        setConfirmError(
          `No se pudieron eliminar algunos registros dependientes (${erroresDependientes.join(", ")}). ` +
          "No se eliminó el registro principal para evitar datos huérfanos.",
        );
        return;
      }

      const response = await apiFetch(managementEndpoint(`${endpoint}/${itemPath}`), {
        method: "DELETE",
      });
      await readJsonResponse(response);
      setDeleteTarget(null);
      setAviso({ tipo: "exito", mensaje: "Registro eliminado." });
      await recargar();
    } catch (requestError) {
      setConfirmError(requestError.message || "No se pudo eliminar el registro.");
    } finally {
      setBusy(false);
    }
  }

  const claveDe = (record, index) => {
    const id = recordId(record, endpoint);
    if (id != null) return String(id);
    if (endpoint === "perfiles-sociales") {
      return `${record.red_social_id ?? record.redSocialId}-${record.usuario_id ?? record.usuarioId}`;
    }
    return `${endpoint}-${index}`;
  };

  function renderCampo(field) {
    const valor = formValues[field.key];
    const error = erroresCampo[field.key];

    if (field.kind === "segment") {
      return (
        <View key={field.key} style={styles.grupoCampo}>
          <Text style={[tip.etiqueta, { color: tema.tintaSuave, marginBottom: esp.sm }]}>
            {field.label.toUpperCase()}{field.required ? " *" : ""}
          </Text>
          <ControlSegmentado
            opciones={(field.options || []).map((opcion) => ({ valor: opcion, etiqueta: opcion }))}
            valor={valor}
            onChange={(nuevo) => setFormValue(field.key, nuevo)}
            deshabilitado={busy}
          />
          {error ? <Text style={[tip.pequeno, { color: tema.peligro, marginTop: esp.xs }]}>{error}</Text> : null}
        </View>
      );
    }

    if (field.kind === "boolean") {
      return (
        <View key={field.key} style={styles.grupoCampo}>
          <Text style={[tip.etiqueta, { color: tema.tintaSuave, marginBottom: esp.sm }]}>
            {field.label.toUpperCase()}
          </Text>
          <ControlSegmentado
            opciones={[{ valor: true, etiqueta: "Sí" }, { valor: false, etiqueta: "No" }]}
            valor={valor}
            onChange={(nuevo) => setFormValue(field.key, nuevo)}
            deshabilitado={busy}
          />
        </View>
      );
    }

    if (field.kind === "reference") {
      const etiquetaSeleccionada = opcionesReferencia(field.source)
        .find((opcion) => opcion.valor === String(valor))?.etiqueta || "";
      return (
        <View key={field.key} style={styles.grupoCampo}>
          <Text style={[tip.etiqueta, { color: tema.tintaSuave, marginBottom: esp.sm }]}>
            {field.label.toUpperCase()}{field.required ? " *" : ""}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${field.label}: ${etiquetaSeleccionada || "sin elegir"}`}
            disabled={busy}
            onPress={() => abrirSelector(field)}
            style={({ pressed }) => [
              styles.select,
              {
                backgroundColor: tema.superficie,
                borderColor: error ? tema.peligro : tema.linea,
                borderRadius: r.m,
              },
              pressed && styles.presionado,
            ]}
          >
            <Text
              style={[tip.cuerpo, { flex: 1, color: etiquetaSeleccionada ? tema.tinta : tema.tintaSuave }]}
              numberOfLines={1}
            >
              {etiquetaSeleccionada || field.placeholder || "Elegir…"}
            </Text>
            <Icono nombre="avanzar" tamano={18} color={tema.tintaSuave} />
          </Pressable>
          {error ? <Text style={[tip.pequeno, { color: tema.peligro, marginTop: esp.xs }]}>{error}</Text> : null}
        </View>
      );
    }

    if (field.kind === "date") {
      const invalida = Boolean(valor) && !/^\d{4}-\d{2}-\d{2}$/.test(String(valor));
      return (
        <Campo
          key={field.key}
          etiqueta={field.label}
          requerido={field.required}
          valor={valor}
          onChangeText={(texto) => setFormValue(field.key, texto)}
          placeholder={field.placeholder || "AAAA-MM-DD"}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
          error={error || (invalida ? "Usa el formato AAAA-MM-DD." : undefined)}
          ayuda="Formato AAAA-MM-DD"
        />
      );
    }

    return (
      <Campo
        key={field.key}
        etiqueta={field.label}
        requerido={field.required}
        valor={valor}
        onChangeText={(texto) => setFormValue(field.key, texto)}
        placeholder={field.placeholder}
        keyboardType={keyboardByKind[field.kind] || "default"}
        autoCapitalize={field.kind === "url" ? "none" : "sentences"}
        autoCorrect={false}
        editable={!busy}
        error={error}
      />
    );
  }

  function renderRecord({ item: record, index }) {
    const key = claveDe(record, index);

    if (endpoint === "usuarios") {
      const id = recordId(record, endpoint);
      const nombre = `${record.nombre ?? ""} ${record.apellido ?? ""}`.trim() || `Persona #${record.id}`;
      const telefonos = Array.isArray(record.telefonos) ? record.telefonos.length : 0;
      const perfiles = Array.isArray(record.perfiles_sociales) ? record.perfiles_sociales.length : 0;
      return (
        <Tarjeta key={key}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ver detalle de ${nombre}`}
            onPress={() => abrirDetalle(id)}
            style={({ pressed }) => [styles.filaPersona, pressed && styles.presionado]}
          >
            <Avatar nombre={nombre} tamano={48} />
            <View style={styles.personaInfo}>
              <View style={styles.filaEntre}>
                <Text style={[tip.seccion, { color: tema.tinta, flex: 1 }]} numberOfLines={1}>{nombre}</Text>
                {record.edad != null ? <Chip etiqueta={`${record.edad} años`} /> : null}
              </View>
              {record.ciudad ? (
                <View style={styles.filaIcono}>
                  <Icono nombre="ubicacion" tamano={15} color={tema.tintaSuave} />
                  <Text style={[tip.pequeno, { color: tema.tintaSuave }]} numberOfLines={1}>{record.ciudad}</Text>
                </View>
              ) : null}
              <View style={styles.filaIcono}>
                <Icono nombre="telefonos" tamano={14} color={tema.tintaSuave} />
                <Text style={[tip.pequeno, { color: tema.tintaSuave }]}>
                  {telefonos} {telefonos === 1 ? "teléfono" : "teléfonos"}
                </Text>
                <Text style={[tip.pequeno, { color: tema.linea }]}>·</Text>
                <Icono nombre="perfiles" tamano={14} color={tema.tintaSuave} />
                <Text style={[tip.pequeno, { color: tema.tintaSuave }]}>
                  {perfiles} {perfiles === 1 ? "perfil" : "perfiles"}
                </Text>
              </View>
            </View>
          </Pressable>
          <View style={styles.acciones}>
            <IconButton icono="editar" etiqueta={`Editar ${nombre}`} onPress={() => openEdit(record)} />
            <IconButton icono="eliminar" etiqueta={`Eliminar ${nombre}`} peligro onPress={() => setDeleteTarget(record)} />
          </View>
        </Tarjeta>
      );
    }

    if (endpoint === "redes-sociales") {
      return (
        <Tarjeta key={key}>
          <View style={styles.filaEntre}>
            <Chip etiqueta={record.nombre || "Red social"} colorPunto={colorDeNombre(record.nombre)} />
            <View style={styles.acciones}>
              <IconButton icono="editar" etiqueta={`Editar ${record.nombre}`} onPress={() => openEdit(record)} />
              <IconButton icono="eliminar" etiqueta={`Eliminar ${record.nombre}`} peligro onPress={() => setDeleteTarget(record)} />
            </View>
          </View>
        </Tarjeta>
      );
    }

    if (endpoint === "telefonos") {
      const color = COLOR_TIPO(tema, record.tipo);
      const persona = nombreDePersona(record.usuario_id);
      return (
        <Tarjeta key={key}>
          <View style={styles.filaItem}>
            <View style={[styles.badge, { backgroundColor: tema.superficie2 }]}>
              <Icono nombre="telefonos" tamano={18} color={color} />
            </View>
            <View style={{ flex: 1, gap: esp.xs }}>
              <Text style={[tip.cuerpo, { color: tema.tinta, fontWeight: "700" }]} numberOfLines={1}>
                {record.numero || "Sin número"}
              </Text>
              <View style={styles.filaIcono}>
                <Chip etiqueta={record.tipo || "Otro"} colorPunto={color} />
                <View style={[styles.puntoEstado, { backgroundColor: record.activo ? tema.exito : tema.tintaSuave }]} />
                <Text style={[tip.pequeno, { color: tema.tintaSuave }]}>
                  {record.activo ? "Activo" : "Inactivo"}
                </Text>
              </View>
            </View>
          </View>
          <View style={styles.filaEntre}>
            <Text style={[tip.pequeno, { color: tema.tintaSuave, flex: 1 }]} numberOfLines={1}>
              {persona ? `De ${persona}` : record.usuario_id != null ? `Usuario #${record.usuario_id}` : ""}
            </Text>
            <View style={styles.acciones}>
              <IconButton icono="editar" etiqueta="Editar teléfono" onPress={() => openEdit(record)} />
              <IconButton icono="eliminar" etiqueta="Eliminar teléfono" peligro onPress={() => setDeleteTarget(record)} />
            </View>
          </View>
        </Tarjeta>
      );
    }

    // perfiles-sociales
    const red = nombreDeRed(record.red_social_id);
    const persona = nombreDePersona(record.usuario_id);
    return (
      <Tarjeta key={key}>
        <View style={styles.filaIcono}>
          <Chip etiqueta={red || `Red #${record.red_social_id}`} colorPunto={colorDeNombre(red || String(record.red_social_id))} />
        </View>
        <Text style={[tip.pequeno, { color: tema.tinta, marginTop: esp.sm }]} numberOfLines={2}>
          {record.url_perfil || "Sin URL"}
        </Text>
        {persona ? (
          <Text style={[tip.pequeno, { color: tema.tintaSuave, marginTop: esp.xs }]} numberOfLines={1}>
            De {persona}
          </Text>
        ) : null}
        <View style={styles.acciones}>
          <IconButton icono="editar" etiqueta="Editar perfil" onPress={() => openEdit(record)} />
          <IconButton icono="eliminar" etiqueta="Eliminar perfil" peligro onPress={() => setDeleteTarget(record)} />
        </View>
      </Tarjeta>
    );
  }

  const opcionesFiltradas = selector
    ? opcionesReferencia(selector.source).filter((opcion) => {
      const consulta = busqueda.trim().toLowerCase();
      if (!consulta) return true;
      return `${opcion.etiqueta} ${opcion.sub || ""}`.toLowerCase().includes(consulta);
    })
    : [];

  const conteo = loading
    ? "Cargando…"
    : `${filtrados.length} ${filtrados.length === 1 ? config.singular : config.plural}`;

  const mensajeBorrado = deleteTarget
    ? buildDeleteMessage(deleteTarget, endpoint)
    : "";

  return (
    <View style={[styles.pantalla, { backgroundColor: tema.fondo }]}>
      <AppHeader />

      <View style={styles.encabezado}>
        <Text style={[tip.display, { color: tema.tinta }]} numberOfLines={1}>{title}</Text>
        <Text style={[tip.pequeno, { color: tema.tintaSuave, marginTop: esp.xs }]}>{conteo}</Text>
      </View>

      <View style={styles.buscadorWrap}>
        <Buscador valor={search} onChangeText={setSearch} placeholder={`Buscar en ${config.plural}…`} />
      </View>

      {error ? (
        <View
          accessibilityRole="alert"
          style={[styles.avisoError, { backgroundColor: tema.peligroSuave, borderLeftColor: tema.peligro }]}
        >
          <View style={styles.filaIcono}>
            <Icono nombre="alerta" tamano={18} color={tema.peligro} />
            <Text style={[tip.pequeno, { color: tema.peligro, flex: 1 }]}>{error}</Text>
          </View>
          <Boton titulo="Reintentar" variante="secondary" compacto onPress={() => cargar()} estilo={{ marginTop: esp.md }} />
        </View>
      ) : null}

      {loading && !refreshing ? (
        <View style={styles.cargaWrap}>
          <SkeletonTarjetas filas={4} />
          {slow ? (
            <Text style={[tip.pequeno, { color: tema.ambar, marginTop: esp.lg, textAlign: "center" }]}>
              El servidor puede tardar hasta un minuto en despertar.
            </Text>
          ) : null}
        </View>
      ) : (
        <FlatList
          data={filtrados}
          keyExtractor={claveDe}
          renderItem={renderRecord}
          style={styles.listaFlex}
          contentContainerStyle={styles.lista}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={(
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={tema.acento}
              colors={[tema.acento]}
              progressBackgroundColor={tema.superficie}
            />
          )}
          ListEmptyComponent={(
            <EstadoVacio
              titulo={search ? "Sin resultados" : `Aún no hay ${config.plural}`}
              mensaje={search ? "Prueba con otra búsqueda." : `Crea la primera ${config.singular} para empezar.`}
              icono={config.icono === "redes" ? "redes" : "vacio"}
              accion={search ? undefined : (
                <Boton titulo={config.crear} icono="nuevo" onPress={openCreate} />
              )}
            />
          )}
        />
      )}

      <FAB onPress={openCreate} etiqueta={config.crear} />

      <Hoja
        visible={editorVisible}
        onClose={cerrarEditor}
        titulo={editorMode === "create" ? config.crear : `Editar ${config.singular}`}
        teclado
      >
        {fields.length === 0 ? (
          <View style={[styles.sinCampos, { backgroundColor: tema.superficie2, borderRadius: r.m }]}>
            <Icono nombre="detalle" tamano={18} color={tema.tintaSuave} />
            <Text style={[tip.pequeno, { color: tema.tintaSuave, flex: 1 }]}>
              No hay campos disponibles para este formulario.
            </Text>
          </View>
        ) : fields.map(renderCampo)}

        {formError ? (
          <View
            accessibilityRole="alert"
            style={[styles.bloqueError, { backgroundColor: tema.peligroSuave, borderLeftColor: tema.peligro, borderRadius: r.s }]}
          >
            <Icono nombre="alerta" tamano={18} color={tema.peligro} />
            <Text style={[tip.pequeno, { color: tema.peligro, flex: 1 }]}>{formError}</Text>
          </View>
        ) : null}

        {slow ? (
          <Text style={[tip.pequeno, { color: tema.ambar, marginBottom: esp.md }]}>
            El servidor puede tardar hasta un minuto en despertar.
          </Text>
        ) : null}

        <Boton
          titulo={editorMode === "create" ? "Crear" : "Guardar"}
          icono="confirmar"
          cargando={busy}
          deshabilitado={busy}
          onPress={saveRecord}
        />
      </Hoja>

      <Hoja
        visible={Boolean(selector)}
        onClose={() => setSelector(null)}
        titulo={selector ? `Elegir ${selector.label.toLowerCase()}` : ""}
        teclado
      >
        <Buscador valor={busqueda} onChangeText={setBusqueda} placeholder="Buscar…" />
        {opcionesFiltradas.length === 0 ? (
          <EstadoVacio
            titulo="Sin opciones"
            mensaje="No hay coincidencias para tu búsqueda."
            icono="buscar"
          />
        ) : (
          <View style={{ marginTop: esp.md, gap: esp.sm }}>
            {opcionesFiltradas.map((opcion) => {
              const activo = String(formValues[selector.key]) === opcion.valor;
              return (
                <Pressable
                  key={opcion.valor}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                  onPress={() => {
                    elegirOpcionReferencia(opcion);
                  }}
                  style={({ pressed }) => [
                    styles.opcion,
                    {
                      backgroundColor: activo ? tema.acentoSuave : tema.superficie,
                      borderColor: activo ? tema.acento : tema.linea,
                      borderRadius: r.m,
                    },
                    pressed && styles.presionado,
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[tip.cuerpo, { color: tema.tinta, fontWeight: "600" }]} numberOfLines={1}>
                      {opcion.etiqueta}
                    </Text>
                    {opcion.sub ? (
                      <Text style={[tip.pequeno, { color: tema.tintaSuave }]} numberOfLines={1}>{opcion.sub}</Text>
                    ) : null}
                  </View>
                  {activo ? <Icono nombre="confirmar" tamano={20} color={tema.acento} /> : null}
                </Pressable>
              );
            })}
          </View>
        )}
      </Hoja>

      <DialogoConfirmar
        visible={Boolean(deleteTarget)}
        titulo="Eliminar registro"
        mensaje={mensajeBorrado}
        textoConfirmar="Eliminar"
        onCancelar={() => {
          setDeleteTarget(null);
          setConfirmError("");
        }}
        onConfirmar={() => deleteRecord(deleteTarget)}
        cargando={busy}
        error={confirmError}
      />

      <Toast
        mensaje={aviso?.mensaje}
        tipo={aviso?.tipo || "exito"}
        onClose={() => setAviso(null)}
      />
    </View>
  );
}

function Buscador({ valor, onChangeText, placeholder }) {
  const tema = useTema();
  return (
    <View style={[styles.buscador, { backgroundColor: tema.superficie, borderColor: tema.linea, borderRadius: r.m }]}>
      <Icono nombre="buscar" tamano={18} color={tema.tintaSuave} />
      <TextInput
        value={valor}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={tema.tintaSuave}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        accessibilityLabel={placeholder}
        style={[tip.cuerpo, { flex: 1, color: tema.tinta, paddingVertical: esp.md }]}
      />
      {valor ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Borrar búsqueda" onPress={() => onChangeText("")} hitSlop={8}>
          <Icono nombre="cerrar" tamano={16} color={tema.tintaSuave} />
        </Pressable>
      ) : null}
    </View>
  );
}

function IconButton({ icono, etiqueta, onPress, peligro = false }) {
  const tema = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.iconButton,
        {
          backgroundColor: peligro ? tema.peligroSuave : tema.superficie2,
          borderColor: tema.linea,
          borderRadius: r.m,
        },
        pressed && styles.presionado,
      ]}
    >
      <Icono nombre={icono} tamano={18} color={peligro ? tema.peligro : tema.acento} />
    </Pressable>
  );
}

function FAB({ onPress, etiqueta }) {
  const tema = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      style={({ pressed }) => [
        styles.fab,
        { backgroundColor: tema.acento },
        sombra(tema, { opacidad: 0.3, radio: 12, y: 6, elevacion: 6 }),
        pressed && styles.presionado,
      ]}
    >
      <Icono nombre="nuevo" tamano={26} color={tema.sobreAcento} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1 },
  encabezado: { paddingHorizontal: esp.lg, paddingTop: esp.md, paddingBottom: esp.sm },
  buscadorWrap: { paddingHorizontal: esp.lg, paddingBottom: esp.sm },
  buscador: { flexDirection: "row", alignItems: "center", gap: esp.sm, borderWidth: 1, paddingHorizontal: esp.md, minHeight: 48 },
  cargaWrap: { flex: 1, paddingHorizontal: esp.lg, paddingTop: esp.md },
  listaFlex: { flex: 1 },
  lista: { padding: esp.lg, paddingBottom: 112, gap: esp.md },
  filaPersona: { flexDirection: "row", alignItems: "center", gap: esp.md },
  personaInfo: { flex: 1, gap: esp.xs },
  filaEntre: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: esp.sm },
  filaIcono: { flexDirection: "row", alignItems: "center", gap: esp.xs, flexWrap: "wrap" },
  filaItem: { flexDirection: "row", alignItems: "center", gap: esp.md },
  badge: { width: 40, height: 40, borderRadius: r.m, alignItems: "center", justifyContent: "center" },
  puntoEstado: { width: 8, height: 8, borderRadius: r.pill, marginLeft: esp.sm },
  acciones: { flexDirection: "row", alignItems: "center", gap: esp.sm, justifyContent: "flex-end", marginTop: esp.md },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  fab: { position: "absolute", right: esp.lg, bottom: esp.xl, width: 56, height: 56, borderRadius: r.pill, alignItems: "center", justifyContent: "center" },
  presionado: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  avisoError: { marginHorizontal: esp.lg, marginBottom: esp.sm, padding: esp.md, borderLeftWidth: 4 },
  bloqueError: { flexDirection: "row", alignItems: "flex-start", gap: esp.sm, padding: esp.md, borderLeftWidth: 4, marginBottom: esp.md },
  sinCampos: { flexDirection: "row", alignItems: "flex-start", gap: esp.sm, padding: esp.md },
  grupoCampo: { marginBottom: esp.lg },
  select: { flexDirection: "row", alignItems: "center", gap: esp.sm, borderWidth: 1, minHeight: 48, paddingHorizontal: esp.lg, paddingVertical: esp.md },
  opcion: { flexDirection: "row", alignItems: "center", gap: esp.sm, borderWidth: 1, padding: esp.md, minHeight: 48 },
});
