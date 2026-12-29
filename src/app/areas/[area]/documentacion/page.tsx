
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Empleado = {
  id: string;
  ci: string | null;
  nombres: string;
  apellidos: string;
  cargo: string;
  area: string;
  estado: string;
};

type Adjunto = {
  id: string;
  nombreOriginal: string;
  tipoMime: string;
  extension: string;
  tamanoBytes: number;
  createdAt: string;
};

type Documento = {
  id: string;
  empleadoId: string;
  tipo: string;
  titulo: string;
  descripcion: string | null;
  fechaEmision: string | null;
  fechaVencimiento: string | null;
  estado: string;
  createdAt: string;
  empleado: Empleado;
  adjuntos: Adjunto[];
};

const TIPOS_DOCUMENTO = [
  "Contrato",
  "Cédula de identidad",
  "Certificado médico",
  "Certificado de trabajo",
  "Licencia de conducir",
  "Memorándum",
  "Formulario",
  "Hoja de vida",
  "Certificado de capacitación",
  "Otro",
];

const ESTADOS = ["Vigente", "Vencido", "Archivado", "Pendiente"];

const FORMULARIO_VACIO = {
  empleadoId: "",
  tipo: "Contrato",
  titulo: "",
  descripcion: "",
  fechaEmision: "",
  fechaVencimiento: "",
  estado: "Vigente",
};

function fechaInput(valor: string | null) {
  if (!valor) return "";
  return new Date(valor).toISOString().slice(0, 10);
}

function fechaTexto(valor: string | null) {
  if (!valor) return "No registrada";

  return new Date(valor).toLocaleDateString("es-BO", {
    timeZone: "UTC",
  });
}

function tamanoArchivo(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function estadoVisual(estado: string) {
  switch (estado) {
    case "Vigente":
      return "bg-emerald-50 text-emerald-700";
    case "Vencido":
      return "bg-red-50 text-red-700";
    case "Pendiente":
      return "bg-amber-50 text-amber-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

export default function DocumentacionPage() {
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [documentos, setDocumentos] = useState<Documento[]>([]);
  const [formulario, setFormulario] = useState({ ...FORMULARIO_VACIO });

  const [busqueda, setBusqueda] = useState("");
  const [filtroEmpleado, setFiltroEmpleado] = useState("Todos");
  const [filtroTipo, setFiltroTipo] = useState("Todos");
  const [filtroEstado, setFiltroEstado] = useState("Todos");

  const [editando, setEditando] = useState<string | null>(null);
  const [documentoSeleccionado, setDocumentoSeleccionado] =
    useState<Documento | null>(null);

  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [eliminando, setEliminando] = useState<string | null>(null);

  const [archivos, setArchivos] = useState<File[]>([]);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const cargarEmpleados = useCallback(async () => {
    const respuesta = await fetch(
      "/api/recursos-humanos/empleados?estado=Todos"
    );

    const datos = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(datos.error || "No se pudieron cargar los trabajadores.");
    }

    setEmpleados(Array.isArray(datos) ? datos : []);
  }, []);

  const cargarDocumentos = useCallback(async () => {
    try {
      setCargando(true);

      const parametros = new URLSearchParams();

      if (busqueda.trim()) parametros.set("busqueda", busqueda.trim());
      if (filtroEmpleado !== "Todos") {
        parametros.set("empleadoId", filtroEmpleado);
      }
      if (filtroTipo !== "Todos") parametros.set("tipo", filtroTipo);
      if (filtroEstado !== "Todos") parametros.set("estado", filtroEstado);

      const respuesta = await fetch(
        `/api/recursos-humanos/documentacion?${parametros.toString()}`
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudieron cargar los documentos.");
      }

      setDocumentos(Array.isArray(datos) ? datos : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al cargar documentos."
      );
    } finally {
      setCargando(false);
    }
  }, [busqueda, filtroEmpleado, filtroTipo, filtroEstado]);

  useEffect(() => {
    cargarEmpleados().catch((err) => {
      setError(
        err instanceof Error ? err.message : "Error al cargar trabajadores."
      );
    });
  }, [cargarEmpleados]);

  useEffect(() => {
    const temporizador = setTimeout(() => {
      cargarDocumentos();
    }, 250);

    return () => clearTimeout(temporizador);
  }, [cargarDocumentos]);

  const estadisticas = useMemo(() => {
    return {
      total: documentos.length,
      vigentes: documentos.filter((d) => d.estado === "Vigente").length,
      vencidos: documentos.filter((d) => d.estado === "Vencido").length,
      pendientes: documentos.filter((d) => d.estado === "Pendiente").length,
    };
  }, [documentos]);

  function actualizarCampo(
    campo: keyof typeof FORMULARIO_VACIO,
    valor: string
  ) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
  }

  function nuevoDocumento() {
    setFormulario({ ...FORMULARIO_VACIO });
    setEditando(null);
    setArchivos([]);
    setError("");
    setMensaje("");
    setMostrarFormulario(true);
  }

  function editarDocumento(documento: Documento) {
    setFormulario({
      empleadoId: documento.empleadoId,
      tipo: documento.tipo,
      titulo: documento.titulo,
      descripcion: documento.descripcion || "",
      fechaEmision: fechaInput(documento.fechaEmision),
      fechaVencimiento: fechaInput(documento.fechaVencimiento),
      estado: documento.estado,
    });

    setEditando(documento.id);
    setArchivos([]);
    setError("");
    setMensaje("");
    setMostrarFormulario(true);
  }

  async function guardarDocumento(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError("");
    setMensaje("");

    try {
      setGuardando(true);

      const respuesta = await fetch(
        "/api/recursos-humanos/documentacion",
        {
          method: editando ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(editando ? { id: editando } : {}),
            ...formulario,
            descripcion: formulario.descripcion.trim() || null,
            fechaEmision: formulario.fechaEmision || null,
            fechaVencimiento: formulario.fechaVencimiento || null,
          }),
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo guardar el documento.");
      }

      const documentoId = editando || datos.documento?.id;

      if (archivos.length > 0 && documentoId) {
        const formularioArchivos = new FormData();

        formularioArchivos.append("documentoId", documentoId);

        archivos.forEach((archivo) => {
          formularioArchivos.append("archivos", archivo);
        });

        const respuestaArchivos = await fetch(
          "/api/recursos-humanos/documentacion/adjuntos",
          {
            method: "POST",
            body: formularioArchivos,
          }
        );

        const datosArchivos = await respuestaArchivos.json();

        if (!respuestaArchivos.ok) {
          throw new Error(
            datosArchivos.error ||
              "El documento se guardó, pero falló la carga de archivos."
          );
        }
      }

      setMostrarFormulario(false);
      setEditando(null);
      setFormulario({ ...FORMULARIO_VACIO });
      setArchivos([]);

      setMensaje(
        editando
          ? "Documento actualizado correctamente."
          : "Documento registrado correctamente."
      );

      await cargarDocumentos();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al guardar el documento."
      );
    } finally {
      setGuardando(false);
    }
  }

  async function cargarAdjuntos(documento: Documento) {
    setDocumentoSeleccionado(documento);
    setError("");

    try {
      const respuesta = await fetch(
        `/api/recursos-humanos/documentacion/adjuntos?documentoId=${encodeURIComponent(documento.id)}`
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudieron cargar los adjuntos.");
      }

      setDocumentoSeleccionado((actual) =>
        actual
          ? { ...actual, adjuntos: Array.isArray(datos) ? datos : [] }
          : actual
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al consultar adjuntos."
      );
    }
  }

  async function subirAdjuntos(
    evento: React.FormEvent<HTMLFormElement>
  ) {
    evento.preventDefault();

    if (!documentoSeleccionado || archivos.length === 0) return;

    setError("");
    setMensaje("");

    try {
      setSubiendo(true);

      const datos = new FormData();
      datos.append("documentoId", documentoSeleccionado.id);

      archivos.forEach((archivo) => {
        datos.append("archivos", archivo);
      });

      const respuesta = await fetch(
        "/api/recursos-humanos/documentacion/adjuntos",
        {
          method: "POST",
          body: datos,
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudieron subir los archivos."
        );
      }

      setArchivos([]);
      setMensaje("Archivos adjuntados correctamente.");

      await cargarAdjuntos(documentoSeleccionado);
      await cargarDocumentos();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al subir archivos."
      );
    } finally {
      setSubiendo(false);
    }
  }

  async function eliminarAdjunto(adjunto: Adjunto) {
    if (!window.confirm(`¿Eliminar el archivo "${adjunto.nombreOriginal}"?`)) {
      return;
    }

    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch(
        `/api/recursos-humanos/documentacion/adjuntos?id=${encodeURIComponent(adjunto.id)}`,
        { method: "DELETE" }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo eliminar el archivo.");
      }

      setMensaje(datos.mensaje || "Archivo eliminado correctamente.");

      if (documentoSeleccionado) {
        await cargarAdjuntos(documentoSeleccionado);
      }

      await cargarDocumentos();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al eliminar el archivo."
      );
    }
  }

  async function eliminarDocumento(documento: Documento) {
    const confirmado = window.confirm(
      `¿Estás seguro de eliminar el documento "${documento.titulo}"?\n\nTambién se eliminarán todos sus archivos adjuntos. Esta acción no se puede deshacer.`
    );

    if (!confirmado) return;

    setError("");
    setMensaje("");

    try {
      setEliminando(documento.id);

      const respuesta = await fetch(
        `/api/recursos-humanos/documentacion?id=${encodeURIComponent(documento.id)}`,
        { method: "DELETE" }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo eliminar el documento.");
      }

      if (documentoSeleccionado?.id === documento.id) {
        setDocumentoSeleccionado(null);
        setArchivos([]);
      }

      if (editando === documento.id) {
        setMostrarFormulario(false);
        setEditando(null);
        setFormulario({ ...FORMULARIO_VACIO });
        setArchivos([]);
      }

      setMensaje(datos.mensaje || "Documento eliminado correctamente.");

      await cargarDocumentos();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al eliminar el documento."
      );
    } finally {
      setEliminando(null);
    }
  }

  function cerrarDetalle() {
    setDocumentoSeleccionado(null);
    setArchivos([]);
  }

  return (
    <main className="mx-auto max-w-[1400px] px-6 py-8 md:px-10 md:py-10">
      <div className="mb-6 flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <Link href="/" className="hover:text-[#9b8350]">
          Panel general
        </Link>
        <span>/</span>
        <Link
          href="/areas/recursos-humanos"
          className="hover:text-[#9b8350]"
        >
          Recursos Humanos
        </Link>
        <span>/</span>
        <span className="text-slate-600">Documentación</span>
      </div>

      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.16em] text-[#9b8350]">
            Recursos Humanos
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-[#1b3445] md:text-3xl">
            Gestión documental
          </h1>
          <p className="mt-3 text-sm text-slate-500">
            Archivo, control y seguimiento de documentos de los trabajadores de ÁNGELES S.R.L.
          </p>
        </div>

        <button
          type="button"
          onClick={nuevoDocumento}
          className="rounded-md bg-[#1b3445] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#294b61]"
        >
          + Registrar documento
        </button>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Documentos encontrados</p>
          <p className="mt-2 text-2xl font-semibold text-[#1b3445]">
            {estadisticas.total}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Vigentes</p>
          <p className="mt-2 text-2xl font-semibold text-emerald-700">
            {estadisticas.vigentes}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Vencidos</p>
          <p className="mt-2 text-2xl font-semibold text-red-700">
            {estadisticas.vencidos}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Pendientes</p>
          <p className="mt-2 text-2xl font-semibold text-amber-700">
            {estadisticas.pendientes}
          </p>
        </div>
      </div>

      {mensaje && (
        <div className="mb-5 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {mensaje}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {mostrarFormulario && (
        <section className="mb-8 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#1b3445]">
                {editando ? "Editar documento" : "Registrar nuevo documento"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Completa la información documental del trabajador.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setMostrarFormulario(false)}
              className="text-sm text-slate-500 hover:text-red-600"
            >
              Cerrar ✕
            </button>
          </div>

          <form onSubmit={guardarDocumento}>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              <div className="md:col-span-2 xl:col-span-3">
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Trabajador *
                </label>
                <select
                  required
                  value={formulario.empleadoId}
                  onChange={(e) => actualizarCampo("empleadoId", e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                >
                  <option value="">Seleccionar trabajador</option>
                  {empleados.map((empleado) => (
                    <option key={empleado.id} value={empleado.id}>
                      {empleado.apellidos} {empleado.nombres}
                      {empleado.ci ? ` - CI: ${empleado.ci}` : ""}
                      {empleado.estado === "Inactivo" ? " (Inactivo)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Tipo de documento *
                </label>
                <select
                  required
                  value={formulario.tipo}
                  onChange={(e) => actualizarCampo("tipo", e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                >
                  {TIPOS_DOCUMENTO.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {tipo}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Título o nombre del documento *
                </label>
                <input
                  required
                  maxLength={180}
                  value={formulario.titulo}
                  onChange={(e) => actualizarCampo("titulo", e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                  placeholder="Ej. Contrato laboral indefinido"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Fecha de emisión
                </label>
                <input
                  type="date"
                  value={formulario.fechaEmision}
                  onChange={(e) =>
                    actualizarCampo("fechaEmision", e.target.value)
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Fecha de vencimiento
                </label>
                <input
                  type="date"
                  min={formulario.fechaEmision || undefined}
                  value={formulario.fechaVencimiento}
                  onChange={(e) =>
                    actualizarCampo("fechaVencimiento", e.target.value)
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Estado
                </label>
                <select
                  value={formulario.estado}
                  onChange={(e) => actualizarCampo("estado", e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                >
                  {ESTADOS.map((estado) => (
                    <option key={estado} value={estado}>
                      {estado}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 xl:col-span-3">
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Descripción y observaciones
                </label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={formulario.descripcion}
                  onChange={(e) =>
                    actualizarCampo("descripcion", e.target.value)
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                  placeholder="Detalles adicionales del documento..."
                />
              </div>

              <div className="md:col-span-2 xl:col-span-3">
                <label className="mb-2 block text-sm font-medium text-slate-600">
                  Adjuntar archivos (opcional)
                </label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={(e) =>
                    setArchivos(Array.from(e.target.files || []))
                  }
                  className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <p className="mt-1 text-xs text-slate-400">
                  PDF, JPG, PNG o WEBP. Máximo 10 archivos de hasta 10 MB cada uno.
                </p>
                {archivos.length > 0 && (
                  <p className="mt-2 text-sm text-[#1b3445]">
                    {archivos.length} archivo(s) seleccionado(s).
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={() => setMostrarFormulario(false)}
                className="rounded-md border border-slate-300 px-5 py-2.5 text-sm text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={guardando || empleados.length === 0}
                className="rounded-md bg-[#1b3445] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#294b61] disabled:opacity-50"
              >
                {guardando
                  ? "Guardando..."
                  : editando
                    ? "Guardar cambios"
                    : "Registrar documento"}
              </button>
            </div>
          </form>
        </section>
      )}

      {documentoSeleccionado && (
        <section className="mb-8 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#9b8350]">
                Archivo documental
              </p>
              <h2 className="mt-1 text-lg font-semibold text-[#1b3445]">
                {documentoSeleccionado.titulo}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {documentoSeleccionado.empleado.nombres}{" "}
                {documentoSeleccionado.empleado.apellidos}
              </p>
            </div>

            <button
              type="button"
              onClick={cerrarDetalle}
              className="text-sm text-slate-500 hover:text-red-600"
            >
              Cerrar ✕
            </button>
          </div>

          <form onSubmit={subirAdjuntos} className="mb-6">
            <label className="mb-2 block text-sm font-medium text-slate-600">
              Agregar archivos
            </label>
            <div className="flex flex-col gap-3 md:flex-row">
              <input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={(e) =>
                  setArchivos(Array.from(e.target.files || []))
                }
                className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={subiendo || archivos.length === 0}
                className="rounded-md bg-[#1b3445] px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {subiendo ? "Subiendo..." : "Subir archivos"}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Máximo 10 archivos por carga, 10 MB por archivo.
            </p>
          </form>

          <h3 className="mb-3 text-sm font-semibold text-[#1b3445]">
            Archivos adjuntos ({documentoSeleccionado.adjuntos.length})
          </h3>

          {documentoSeleccionado.adjuntos.length === 0 ? (
            <p className="rounded-md bg-slate-50 px-4 py-6 text-center text-sm text-slate-400">
              Este documento todavía no tiene archivos adjuntos.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-md border border-slate-100">
              {documentoSeleccionado.adjuntos.map((adjunto) => (
                <div
                  key={adjunto.id}
                  className="flex flex-col justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="break-all text-sm font-medium text-[#1b3445]">
                      {adjunto.nombreOriginal}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {adjunto.extension.toUpperCase()} ·{" "}
                      {tamanoArchivo(adjunto.tamanoBytes)} ·{" "}
                      {fechaTexto(adjunto.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <a
                      href={`/api/recursos-humanos/documentacion/adjuntos/${adjunto.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[#9b8350] hover:underline"
                    >
                      Visualizar
                    </a>

                    <a
                      href={`/api/recursos-humanos/documentacion/adjuntos/${adjunto.id}?download=1`}
                      className="font-medium text-[#1b3445] hover:underline"
                    >
                      Descargar
                    </a>

                    <button
                      type="button"
                      onClick={() => eliminarAdjunto(adjunto)}
                      className="text-red-600 hover:underline"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-semibold text-[#1b3445]">
            Registro de documentos del personal
          </h2>

          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar título, trabajador o CI..."
              className="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
            />

            <select
              value={filtroEmpleado}
              onChange={(e) => setFiltroEmpleado(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
            >
              <option value="Todos">Todos los trabajadores</option>
              {empleados.map((empleado) => (
                <option key={empleado.id} value={empleado.id}>
                  {empleado.apellidos} {empleado.nombres}
                </option>
              ))}
            </select>

            <select
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
            >
              <option value="Todos">Todos los tipos</option>
              {TIPOS_DOCUMENTO.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>

            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
            >
              <option value="Todos">Todos los estados</option>
              {ESTADOS.map((estado) => (
                <option key={estado} value={estado}>
                  {estado}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-4">Trabajador</th>
                <th className="px-5 py-4">Documento</th>
                <th className="px-5 py-4">Emisión</th>
                <th className="px-5 py-4">Vencimiento</th>
                <th className="px-5 py-4">Estado</th>
                <th className="px-5 py-4">Adjuntos</th>
                <th className="px-5 py-4">Acciones</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {cargando ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    Cargando documentos...
                  </td>
                </tr>
              ) : documentos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    No se encontraron documentos registrados.
                  </td>
                </tr>
              ) : (
                documentos.map((documento) => (
                  <tr key={documento.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-[#1b3445]">
                        {documento.empleado.nombres}{" "}
                        {documento.empleado.apellidos}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {documento.empleado.cargo}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-medium text-[#1b3445]">
                        {documento.titulo}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {documento.tipo}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {fechaTexto(documento.fechaEmision)}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {fechaTexto(documento.fechaVencimiento)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${estadoVisual(documento.estado)}`}
                      >
                        {documento.estado}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {documento.adjuntos.length} archivo(s)
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => editarDocumento(documento)}
                          className="font-medium text-[#9b8350] hover:underline"
                        >
                          Editar
                        </button>

                        <button
                          type="button"
                          onClick={() => cargarAdjuntos(documento)}
                          className="font-medium text-[#1b3445] hover:underline"
                        >
                          Archivos
                        </button>

                        <button
                          type="button"
                          onClick={() => eliminarDocumento(documento)}
                          disabled={eliminando === documento.id}
                          className="font-medium text-red-600 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {eliminando === documento.id
                            ? "Eliminando..."
                            : "Eliminar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-100 px-5 py-4 text-xs text-slate-400">
          {documentos.length} documento(s) encontrados.
        </div>
      </section>
    </main>
  );
}
