
"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";

type Activo = {
  id: string;
  codigo: string;
  nombre: string;
  tipo: string;
  placa?: string | null;
};

type Adjunto = {
  id: string;
  nombreOriginal: string;
  nombreAlmacenado: string;
  tamanoBytes: number;
};

type Incidente = {
  id: string;
  numero: string;
  tipo: string;
  gravedad: string;
  fecha: string;
  lugar: string;
  personaReporta: string;
  descripcion: string;
  causas: string | null;
  consecuencias: string | null;
  medidasAdoptadas: string | null;
  accionesCorrectivas: string | null;
  responsable: string | null;
  fechaSeguimiento: string | null;
  estado: string;
  activoId: string | null;
  activo: Activo | null;
  adjuntos: Adjunto[];
};

type Formulario = {
  numero: string;
  tipo: string;
  gravedad: string;
  fecha: string;
  lugar: string;
  personaReporta: string;
  descripcion: string;
  causas: string;
  consecuencias: string;
  medidasAdoptadas: string;
  accionesCorrectivas: string;
  responsable: string;
  fechaSeguimiento: string;
  estado: string;
  activoId: string;
};

const FORMULARIO_VACIO: Formulario = {
  numero: "",
  tipo: "Incidente operativo",
  gravedad: "Leve",
  fecha: new Date().toISOString().slice(0, 10),
  lugar: "",
  personaReporta: "",
  descripcion: "",
  causas: "",
  consecuencias: "",
  medidasAdoptadas: "",
  accionesCorrectivas: "",
  responsable: "",
  fechaSeguimiento: "",
  estado: "Abierto",
  activoId: "",
};

const TIPOS = [
  "Accidente laboral",
  "Incidente operativo",
  "Fuga de GLP",
  "Incendio",
  "Derrame",
  "Daño material",
  "Falla de equipo",
  "Otro",
];

const GRAVEDADES = ["Leve", "Moderada", "Grave", "Crítica"];

const ESTADOS = [
  "Abierto",
  "En investigación",
  "En seguimiento",
  "Cerrado",
];

function fechaCorta(valor: string | null) {
  if (!valor) return "—";

  return new Date(valor).toLocaleDateString("es-BO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

function fechaInput(valor: string | null) {
  if (!valor) return "";

  return new Date(valor).toISOString().slice(0, 10);
}

function tamanoArchivo(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function IncidentesPage() {
  const [incidentes, setIncidentes] = useState<Incidente[]>([]);
  const [activos, setActivos] = useState<Activo[]>([]);
  const [formulario, setFormulario] = useState<Formulario>(FORMULARIO_VACIO);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroGravedad, setFiltroGravedad] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const archivoRef = useRef<HTMLInputElement>(null);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const parametros = new URLSearchParams();

      if (busqueda.trim()) parametros.set("busqueda", busqueda.trim());
      if (filtroTipo) parametros.set("tipo", filtroTipo);
      if (filtroGravedad) parametros.set("gravedad", filtroGravedad);
      if (filtroEstado) parametros.set("estado", filtroEstado);

      const [respuestaIncidentes, respuestaActivos] = await Promise.all([
        fetch(`/api/seguridad-legal/incidentes?${parametros.toString()}`),
        fetch("/api/seguridad-legal/activos"),
      ]);

      if (!respuestaIncidentes.ok) {
        throw new Error("No se pudieron cargar los incidentes.");
      }

      if (!respuestaActivos.ok) {
        throw new Error("No se pudieron cargar los activos operativos.");
      }

      const datosIncidentes = await respuestaIncidentes.json();
      const datosActivos = await respuestaActivos.json();

      setIncidentes(Array.isArray(datosIncidentes) ? datosIncidentes : []);
      setActivos(Array.isArray(datosActivos) ? datosActivos : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ocurrió un error al cargar los datos.",
      );
    } finally {
      setCargando(false);
    }
  }, [busqueda, filtroTipo, filtroGravedad, filtroEstado]);

  useEffect(() => {
    const temporizador = setTimeout(() => {
      void cargarDatos();
    }, 250);

    return () => clearTimeout(temporizador);
  }, [cargarDatos]);

  const estadisticas = useMemo(() => ({
    total: incidentes.length,
    abiertos: incidentes.filter((i) => i.estado === "Abierto").length,
    investigacion: incidentes.filter((i) => i.estado === "En investigación").length,
    seguimiento: incidentes.filter((i) => i.estado === "En seguimiento").length,
    cerrados: incidentes.filter((i) => i.estado === "Cerrado").length,
    graves: incidentes.filter(
      (i) => i.gravedad === "Grave" || i.gravedad === "Crítica",
    ).length,
  }), [incidentes]);

  function cambiarCampo(
    evento: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = evento.target;

    setFormulario((actual) => ({
      ...actual,
      [name]: value,
    }));
  }

  function seleccionarArchivos(evento: ChangeEvent<HTMLInputElement>) {
    const seleccionados = Array.from(evento.target.files || []);
    setArchivos(seleccionados);
  }

  function limpiarFormulario() {
    setFormulario(FORMULARIO_VACIO);
    setArchivos([]);
    setEditandoId(null);

    if (archivoRef.current) {
      archivoRef.current.value = "";
    }
  }

  async function guardarIncidente(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    setGuardando(true);
    setError("");
    setMensaje("");

    try {
      const datos = new FormData();

      Object.entries(formulario).forEach(([campo, valor]) => {
        datos.append(campo, valor);
      });

      archivos.forEach((archivo) => {
        datos.append("archivos", archivo);
      });

      if (editandoId) {
        datos.append("id", editandoId);
      }

      const respuesta = await fetch("/api/seguridad-legal/incidentes", {
        method: editandoId ? "PUT" : "POST",
        body: datos,
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo guardar el incidente.");
      }

      setMensaje(
        editandoId
          ? "Incidente actualizado correctamente."
          : "Incidente registrado correctamente.",
      );

      limpiarFormulario();
      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ocurrió un error al guardar.",
      );
    } finally {
      setGuardando(false);
    }
  }

  function editarIncidente(incidente: Incidente) {
    setFormulario({
      numero: incidente.numero,
      tipo: incidente.tipo,
      gravedad: incidente.gravedad,
      fecha: fechaInput(incidente.fecha),
      lugar: incidente.lugar,
      personaReporta: incidente.personaReporta,
      descripcion: incidente.descripcion,
      causas: incidente.causas || "",
      consecuencias: incidente.consecuencias || "",
      medidasAdoptadas: incidente.medidasAdoptadas || "",
      accionesCorrectivas: incidente.accionesCorrectivas || "",
      responsable: incidente.responsable || "",
      fechaSeguimiento: fechaInput(incidente.fechaSeguimiento),
      estado: incidente.estado,
      activoId: incidente.activoId || "",
    });

    setEditandoId(incidente.id);
    setArchivos([]);

    if (archivoRef.current) {
      archivoRef.current.value = "";
    }

    setMensaje("");
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function eliminarIncidente(incidente: Incidente) {
    const confirmar = window.confirm(
      `¿Estás seguro de eliminar el incidente ${incidente.numero}? Esta acción no se puede deshacer.`,
    );

    if (!confirmar) return;

    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch("/api/seguridad-legal/incidentes", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: incidente.id }),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo eliminar el incidente.");
      }

      if (editandoId === incidente.id) {
        limpiarFormulario();
      }

      setMensaje("Incidente eliminado correctamente.");
      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ocurrió un error al eliminar.",
      );
    }
  }

  function colorGravedad(gravedad: string) {
    switch (gravedad) {
      case "Leve":
        return "bg-emerald-100 text-emerald-800";
      case "Moderada":
        return "bg-amber-100 text-amber-800";
      case "Grave":
        return "bg-orange-100 text-orange-800";
      case "Crítica":
        return "bg-red-100 text-red-800";
      default:
        return "bg-slate-100 text-slate-700";
    }
  }

  function colorEstado(estado: string) {
    switch (estado) {
      case "Abierto":
        return "bg-red-100 text-red-800";
      case "En investigación":
        return "bg-amber-100 text-amber-800";
      case "En seguimiento":
        return "bg-blue-100 text-blue-800";
      case "Cerrado":
        return "bg-emerald-100 text-emerald-800";
      default:
        return "bg-slate-100 text-slate-700";
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">

        <div className="rounded-2xl bg-slate-900 p-6 text-white shadow-lg">
          <p className="text-sm font-semibold uppercase tracking-wider text-amber-400">
            Seguridad Operativa y Legal
          </p>

          <h1 className="mt-2 text-2xl font-bold md:text-3xl">
            Gestión de Incidentes
          </h1>

          <p className="mt-2 max-w-3xl text-sm text-slate-300">
            Registro, investigación, seguimiento y control de incidentes
            relacionados con las operaciones de ÁNGELES S.R.L.
          </p>
        </div>

        {mensaje && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
            {mensaje}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {[
            { titulo: "Total", valor: estadisticas.total, color: "text-slate-900" },
            { titulo: "Abiertos", valor: estadisticas.abiertos, color: "text-red-700" },
            { titulo: "En investigación", valor: estadisticas.investigacion, color: "text-amber-700" },
            { titulo: "En seguimiento", valor: estadisticas.seguimiento, color: "text-blue-700" },
            { titulo: "Cerrados", valor: estadisticas.cerrados, color: "text-emerald-700" },
            { titulo: "Graves / Críticos", valor: estadisticas.graves, color: "text-orange-700" },
          ].map((item) => (
            <div
              key={item.titulo}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-xs font-medium text-slate-500">
                {item.titulo}
              </p>
              <p className={`mt-2 text-2xl font-bold ${item.color}`}>
                {item.valor}
              </p>
            </div>
          ))}
        </div>

        <form
          onSubmit={guardarIncidente}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {editandoId ? "Editar incidente" : "Registrar incidente"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Los campos marcados con * son obligatorios.
              </p>
            </div>

            {editandoId && (
              <button
                type="button"
                onClick={limpiarFormulario}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancelar edición
              </button>
            )}
          </div>

          <div>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-600">
              1. Información general
            </h3>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Número de incidente *
                </label>
                <input
                  name="numero"
                  value={formulario.numero}
                  onChange={cambiarCampo}
                  required
                  placeholder="Ej. INC-001"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Tipo de incidente *
                </label>
                <select
                  name="tipo"
                  value={formulario.tipo}
                  onChange={cambiarCampo}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-amber-500"
                >
                  {TIPOS.map((tipo) => (
                    <option key={tipo} value={tipo}>{tipo}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Gravedad *
                </label>
                <select
                  name="gravedad"
                  value={formulario.gravedad}
                  onChange={cambiarCampo}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-amber-500"
                >
                  {GRAVEDADES.map((gravedad) => (
                    <option key={gravedad} value={gravedad}>{gravedad}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Fecha del incidente *
                </label>
                <input
                  type="date"
                  name="fecha"
                  value={formulario.fecha}
                  onChange={cambiarCampo}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Lugar del incidente *
                </label>
                <input
                  name="lugar"
                  value={formulario.lugar}
                  onChange={cambiarCampo}
                  required
                  placeholder="Ej. Área de almacenamiento"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Persona que reporta *
                </label>
                <input
                  name="personaReporta"
                  value={formulario.personaReporta}
                  onChange={cambiarCampo}
                  required
                  placeholder="Nombre completo"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-amber-500"
                />
              </div>

              <div className="md:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Activo relacionado
                </label>
                <select
                  name="activoId"
                  value={formulario.activoId}
                  onChange={cambiarCampo}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-amber-500"
                >
                  <option value="">Sin activo relacionado</option>
                  {activos.map((activo) => (
                    <option key={activo.id} value={activo.id}>
                      {activo.codigo} - {activo.nombre} ({activo.tipo})
                      {activo.placa ? ` - ${activo.placa}` : ""}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  Puedes asociar el incidente a un camión, instalación, equipo u otro activo registrado.
                </p>
              </div>

              <div className="md:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Descripción del incidente *
                </label>
                <textarea
                  name="descripcion"
                  value={formulario.descripcion}
                  onChange={cambiarCampo}
                  required
                  rows={3}
                  placeholder="Describe lo sucedido..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-600">
              2. Investigación del incidente
            </h3>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Causas identificadas
                </label>
                <textarea
                  name="causas"
                  value={formulario.causas}
                  onChange={cambiarCampo}
                  rows={3}
                  placeholder="Describe las causas del incidente..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Consecuencias
                </label>
                <textarea
                  name="consecuencias"
                  value={formulario.consecuencias}
                  onChange={cambiarCampo}
                  rows={3}
                  placeholder="Daños personales, materiales u operativos..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Medidas adoptadas
                </label>
                <textarea
                  name="medidasAdoptadas"
                  value={formulario.medidasAdoptadas}
                  onChange={cambiarCampo}
                  rows={3}
                  placeholder="Acciones inmediatas realizadas..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Acciones correctivas
                </label>
                <textarea
                  name="accionesCorrectivas"
                  value={formulario.accionesCorrectivas}
                  onChange={cambiarCampo}
                  rows={3}
                  placeholder="Acciones para evitar que vuelva a ocurrir..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-600">
              3. Seguimiento y documentación
            </h3>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Responsable del seguimiento
                </label>
                <input
                  name="responsable"
                  value={formulario.responsable}
                  onChange={cambiarCampo}
                  placeholder="Nombre del responsable"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Fecha de seguimiento
                </label>
                <input
                  type="date"
                  name="fechaSeguimiento"
                  value={formulario.fechaSeguimiento}
                  onChange={cambiarCampo}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Estado del incidente *
                </label>
                <select
                  name="estado"
                  value={formulario.estado}
                  onChange={cambiarCampo}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-amber-500"
                >
                  {ESTADOS.map((estado) => (
                    <option key={estado} value={estado}>{estado}</option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Fotografías y documentos adjuntos
                </label>
                <input
                  ref={archivoRef}
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={seleccionarArchivos}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:font-semibold file:text-white"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Formatos permitidos: PDF, JPG, PNG y WEBP. Máximo 10 MB por archivo.
                  Al editar, los nuevos archivos se agregarán a los existentes.
                </p>

                {archivos.length > 0 && (
                  <div className="mt-3 rounded-lg bg-slate-50 p-3">
                    <p className="mb-2 text-xs font-bold text-slate-600">
                      Archivos seleccionados:
                    </p>
                    {archivos.map((archivo, indice) => (
                      <p key={`${archivo.name}-${indice}`} className="text-sm text-slate-700">
                        {archivo.name} · {tamanoArchivo(archivo.size)}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-5">
            <button
              type="submit"
              disabled={guardando}
              className="rounded-lg bg-slate-900 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {guardando
                ? "Guardando..."
                : editandoId
                  ? "Guardar cambios"
                  : "Registrar incidente"}
            </button>

            <button
              type="button"
              onClick={limpiarFormulario}
              className="rounded-lg border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Limpiar formulario
            </button>
          </div>
        </form>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-xl font-bold text-slate-900">
              Registro de incidentes
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Consulta y administra los incidentes registrados.
            </p>

            <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por número, lugar, descripción..."
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-amber-500 lg:col-span-2"
              />

              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-amber-500"
              >
                <option value="">Todos los tipos</option>
                {TIPOS.map((tipo) => (
                  <option key={tipo} value={tipo}>{tipo}</option>
                ))}
              </select>

              <select
                value={filtroGravedad}
                onChange={(e) => setFiltroGravedad(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-amber-500"
              >
                <option value="">Todas las gravedades</option>
                {GRAVEDADES.map((gravedad) => (
                  <option key={gravedad} value={gravedad}>{gravedad}</option>
                ))}
              </select>

              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-amber-500"
              >
                <option value="">Todos los estados</option>
                {ESTADOS.map((estado) => (
                  <option key={estado} value={estado}>{estado}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setBusqueda("");
                  setFiltroTipo("");
                  setFiltroGravedad("");
                  setFiltroEstado("");
                }}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Limpiar filtros
              </button>
            </div>
          </div>

          {cargando ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Cargando incidentes...
            </div>
          ) : incidentes.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-semibold text-slate-700">
                No se encontraron incidentes.
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Registra un incidente o modifica los filtros de búsqueda.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Número / Fecha</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Lugar / Activo</th>
                    <th className="px-4 py-3">Gravedad</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Responsable</th>
                    <th className="px-4 py-3">Adjuntos</th>
                    <th className="px-4 py-3 text-center">Acciones</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {incidentes.map((incidente) => (
                    <tr key={incidente.id} className="transition hover:bg-slate-50">
                      <td className="px-4 py-4">
                        <p className="font-bold text-slate-900">
                          {incidente.numero}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {fechaCorta(incidente.fecha)}
                        </p>
                      </td>

                      <td className="px-4 py-4 text-slate-700">
                        {incidente.tipo}
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-medium text-slate-800">
                          {incidente.lugar}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {incidente.activo
                            ? `${incidente.activo.codigo} - ${incidente.activo.nombre}`
                            : "Sin activo relacionado"}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${colorGravedad(incidente.gravedad)}`}>
                          {incidente.gravedad}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${colorEstado(incidente.estado)}`}>
                          {incidente.estado}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-slate-700">
                        {incidente.responsable || "Sin asignar"}
                      </td>

                      <td className="px-4 py-4 text-slate-700">
                        {incidente.adjuntos?.length || 0} archivo(s)
                        {incidente.adjuntos?.map((adjunto) => (
                          <p
                            key={adjunto.id}
                            title={adjunto.nombreOriginal}
                            className="mt-1 max-w-40 truncate text-xs text-slate-500"
                          >
                            {adjunto.nombreOriginal}
                          </p>
                        ))}
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => editarIncidente(incidente)}
                            className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                          >
                            Editar
                          </button>

                          <button
                            type="button"
                            onClick={() => eliminarIncidente(incidente)}
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500">
            Registros encontrados: {incidentes.length}
          </div>
        </section>
      </div>
    </div>
  );
}
