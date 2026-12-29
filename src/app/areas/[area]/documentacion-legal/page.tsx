
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Activo = {
  id: string;
  codigo: string;
  tipo: string;
  nombre: string;
  placa: string | null;
};

type Adjunto = {
  id: string;
  nombreOriginal: string;
  nombreAlmacenado: string;
  tipoMime: string;
  tamanoBytes: number;
};

type Documento = {
  id: string;
  activoId: string | null;
  tipo: string;
  numero: string | null;
  titulo: string;
  entidadEmisora: string | null;
  responsable: string | null;
  fechaEmision: string | null;
  fechaVencimiento: string | null;
  estado: string;
  descripcion: string | null;
  observaciones: string | null;
  activo: Activo | null;
  adjuntos: Adjunto[];
  createdAt: string;
};

const API = "/api/seguridad-legal/documentacion-legal";
const API_ACTIVOS = "/api/seguridad-legal/activos";

const TIPOS = [
  "Licencia de funcionamiento",
  "Registro",
  "Autorización",
  "Certificado",
  "Permiso",
  "Contrato",
  "Póliza de seguro",
  "Otro",
];

const ESTADOS = [
  "Vigente",
  "Por vencer",
  "Vencido",
  "En trámite",
  "Anulado",
];

const FORMULARIO_VACIO = {
  activoId: "",
  tipo: "",
  titulo: "",
  numero: "",
  entidadEmisora: "",
  responsable: "",
  fechaEmision: "",
  fechaVencimiento: "",
  estado: "Vigente",
  descripcion: "",
  observaciones: "",
};

function fechaInput(fecha: string | null) {
  if (!fecha) return "";
  return fecha.slice(0, 10);
}

function fechaMostrar(fecha: string | null) {
  if (!fecha) return "—";

  const valor = fechaInput(fecha).split("-");
  if (valor.length !== 3) return "—";

  return `${valor[2]}/${valor[1]}/${valor[0]}`;
}

function tamanoArchivo(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function calcularEstado(documento: Documento) {
  if (documento.estado === "Anulado") return "Anulado";
  if (documento.estado === "En trámite") return "En trámite";
  if (!documento.fechaVencimiento) return documento.estado;

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const vencimiento = new Date(
    `${fechaInput(documento.fechaVencimiento)}T12:00:00`,
  );

  if (Number.isNaN(vencimiento.getTime())) return documento.estado;

  const dias = Math.ceil(
    (vencimiento.getTime() - hoy.getTime()) / 86400000,
  );

  if (dias < 0) return "Vencido";
  if (dias <= 30) return "Por vencer";

  return "Vigente";
}

export default function DocumentacionLegalPage() {
  const [documentos, setDocumentos] = useState<Documento[]>([]);
  const [activos, setActivos] = useState<Activo[]>([]);
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [editando, setEditando] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const archivoRef = useRef<HTMLInputElement>(null);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const [respuestaDocumentos, respuestaActivos] = await Promise.all([
        fetch(API),
        fetch(API_ACTIVOS),
      ]);

      if (!respuestaDocumentos.ok) {
        throw new Error("No se pudieron cargar los documentos legales.");
      }

      if (!respuestaActivos.ok) {
        throw new Error("No se pudieron cargar los activos operativos.");
      }

      const datosDocumentos = await respuestaDocumentos.json();
      const datosActivos = await respuestaActivos.json();

      setDocumentos(
        Array.isArray(datosDocumentos) ? datosDocumentos : [],
      );
      setActivos(Array.isArray(datosActivos) ? datosActivos : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar la información.",
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  function cambiarCampo(
    campo: keyof typeof FORMULARIO_VACIO,
    valor: string,
  ) {
    setFormulario((actual) => ({
      ...actual,
      [campo]: valor,
    }));
  }

  function limpiarFormulario() {
    setFormulario(FORMULARIO_VACIO);
    setArchivos([]);
    setEditando(null);
    setMensaje("");
    setError("");

    if (archivoRef.current) {
      archivoRef.current.value = "";
    }
  }

  function editarDocumento(documento: Documento) {
    setFormulario({
      activoId: documento.activoId || "",
      tipo: documento.tipo,
      titulo: documento.titulo,
      numero: documento.numero || "",
      entidadEmisora: documento.entidadEmisora || "",
      responsable: documento.responsable || "",
      fechaEmision: fechaInput(documento.fechaEmision),
      fechaVencimiento: fechaInput(documento.fechaVencimiento),
      estado: documento.estado,
      descripcion: documento.descripcion || "",
      observaciones: documento.observaciones || "",
    });

    setEditando(documento.id);
    setArchivos([]);
    setMensaje("");
    setError("");

    if (archivoRef.current) {
      archivoRef.current.value = "";
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function guardarDocumento(
    evento: React.FormEvent<HTMLFormElement>,
  ) {
    evento.preventDefault();
    setMensaje("");
    setError("");

    if (!formulario.tipo || !formulario.titulo.trim()) {
      setError("Completa el tipo y el título del documento.");
      return;
    }

    if (
      formulario.fechaEmision &&
      formulario.fechaVencimiento &&
      formulario.fechaVencimiento < formulario.fechaEmision
    ) {
      setError(
        "La fecha de vencimiento no puede ser anterior a la fecha de emisión.",
      );
      return;
    }

    setGuardando(true);

    try {
      const datos = new FormData();

      Object.entries(formulario).forEach(([campo, valor]) => {
        datos.append(campo, valor);
      });

      if (editando) {
        datos.append("id", editando);
      }

      archivos.forEach((archivo) => {
        datos.append("archivos", archivo);
      });

      const respuesta = await fetch(API, {
        method: editando ? "PUT" : "POST",
        body: datos,
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo guardar el documento.",
        );
      }

      setMensaje(
        editando
          ? "Documento actualizado correctamente."
          : "Documento registrado correctamente.",
      );

      limpiarFormulario();
      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar.",
      );
    } finally {
      setGuardando(false);
    }
  }

  async function eliminarDocumento(documento: Documento) {
    const confirmar = window.confirm(
      `¿Estás seguro de eliminar el documento "${documento.titulo}"?\n\nTambién se eliminarán sus archivos adjuntos.`,
    );

    if (!confirmar) return;

    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch(API, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: documento.id }),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo eliminar el documento.",
        );
      }

      if (editando === documento.id) {
        limpiarFormulario();
      }

      setMensaje("Documento eliminado correctamente.");
      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al eliminar.",
      );
    }
  }

  const documentosFiltrados = documentos.filter((documento) => {
    const termino = busqueda.toLowerCase();

    const coincideBusqueda =
      !termino ||
      documento.titulo.toLowerCase().includes(termino) ||
      (documento.numero || "").toLowerCase().includes(termino) ||
      (documento.entidadEmisora || "").toLowerCase().includes(termino) ||
      (documento.responsable || "").toLowerCase().includes(termino);

    const coincideTipo =
      !filtroTipo || documento.tipo === filtroTipo;

    const coincideEstado =
      !filtroEstado || calcularEstado(documento) === filtroEstado;

    return coincideBusqueda && coincideTipo && coincideEstado;
  });

  const total = documentos.length;
  const vigentes = documentos.filter(
    (d) => calcularEstado(d) === "Vigente",
  ).length;
  const porVencer = documentos.filter(
    (d) => calcularEstado(d) === "Por vencer",
  ).length;
  const vencidos = documentos.filter(
    (d) => calcularEstado(d) === "Vencido",
  ).length;

  function colorEstado(estado: string) {
    switch (estado) {
      case "Vigente":
        return "bg-emerald-50 text-emerald-700";
      case "Por vencer":
        return "bg-amber-50 text-amber-700";
      case "Vencido":
        return "bg-red-50 text-red-700";
      case "En trámite":
        return "bg-blue-50 text-blue-700";
      case "Anulado":
        return "bg-slate-100 text-slate-600";
      default:
        return "bg-slate-100 text-slate-600";
    }
  }

  return (
    <main className="mx-auto max-w-[1500px] px-5 py-8 md:px-10 md:py-10">
      <div className="mb-7">
        <div className="mb-4 text-xs text-slate-400">
          Seguridad Operativa y Legal / Documentación Legal
        </div>

        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9b8350]">
          Módulo 03
        </p>

        <h1 className="mt-2 text-2xl font-semibold text-[#1b3445] md:text-3xl">
          Documentación Legal
        </h1>

        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">
          Registro, organización y seguimiento de documentos,
          autorizaciones, certificados, permisos y requisitos legales
          de ÁNGELES S.R.L.
        </p>
      </div>

      {mensaje && (
        <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {mensaje}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Total de documentos
          </p>
          <p className="mt-3 text-3xl font-semibold text-[#1b3445]">
            {total}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Vigentes
          </p>
          <p className="mt-3 text-3xl font-semibold text-emerald-700">
            {vigentes}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Próximos a vencer
          </p>
          <p className="mt-3 text-3xl font-semibold text-amber-600">
            {porVencer}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Vencidos
          </p>
          <p className="mt-3 text-3xl font-semibold text-red-600">
            {vencidos}
          </p>
        </div>
      </section>

      <section className="mb-8 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:p-7">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#1b3445]">
              {editando ? "Editar documento legal" : "Registrar documento legal"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Introduce la información del documento y sus datos de vigencia.
            </p>
          </div>

          {editando && (
            <button
              type="button"
              onClick={limpiarFormulario}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancelar edición
            </button>
          )}
        </div>

        <form onSubmit={guardarDocumento}>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Tipo de documento *
              </label>
              <select
                required
                value={formulario.tipo}
                onChange={(e) => cambiarCampo("tipo", e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
              >
                <option value="">Seleccionar tipo</option>
                {TIPOS.map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {tipo}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Título o nombre del documento *
              </label>
              <input
                required
                value={formulario.titulo}
                onChange={(e) => cambiarCampo("titulo", e.target.value)}
                placeholder="Ej. Licencia de funcionamiento"
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Número o código
              </label>
              <input
                value={formulario.numero}
                onChange={(e) => cambiarCampo("numero", e.target.value)}
                placeholder="Número de documento"
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Entidad emisora
              </label>
              <input
                value={formulario.entidadEmisora}
                onChange={(e) =>
                  cambiarCampo("entidadEmisora", e.target.value)
                }
                placeholder="Institución que emite el documento"
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Responsable
              </label>
              <input
                value={formulario.responsable}
                onChange={(e) =>
                  cambiarCampo("responsable", e.target.value)
                }
                placeholder="Responsable del documento"
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Activo relacionado
              </label>
              <select
                value={formulario.activoId}
                onChange={(e) => cambiarCampo("activoId", e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
              >
                <option value="">Sin activo relacionado</option>
                {activos.map((activo) => (
                  <option key={activo.id} value={activo.id}>
                    {activo.codigo} - {activo.nombre}
                    {activo.placa ? ` (${activo.placa})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Fecha de emisión
              </label>
              <input
                type="date"
                value={formulario.fechaEmision}
                onChange={(e) =>
                  cambiarCampo("fechaEmision", e.target.value)
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Fecha de vencimiento
              </label>
              <input
                type="date"
                value={formulario.fechaVencimiento}
                onChange={(e) =>
                  cambiarCampo("fechaVencimiento", e.target.value)
                }
                min={formulario.fechaEmision || undefined}
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Estado
              </label>
              <select
                value={formulario.estado}
                onChange={(e) => cambiarCampo("estado", e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
              >
                {ESTADOS.map((estado) => (
                  <option key={estado} value={estado}>
                    {estado}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 xl:col-span-3">
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Descripción
              </label>
              <textarea
                rows={3}
                value={formulario.descripcion}
                onChange={(e) => cambiarCampo("descripcion", e.target.value)}
                placeholder="Detalle del documento, alcance y finalidad..."
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
              />
            </div>

            <div className="md:col-span-2 xl:col-span-3">
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Observaciones
              </label>
              <textarea
                rows={2}
                value={formulario.observaciones}
                onChange={(e) =>
                  cambiarCampo("observaciones", e.target.value)
                }
                placeholder="Observaciones adicionales..."
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
              />
            </div>

            <div className="md:col-span-2 xl:col-span-3">
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Archivos adjuntos
              </label>
              <input
                ref={archivoRef}
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={(e) =>
                  setArchivos(Array.from(e.target.files || []))
                }
                className="block w-full rounded-md border border-slate-300 bg-white text-sm text-slate-600 file:mr-4 file:border-0 file:bg-slate-100 file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-[#1b3445] hover:file:bg-slate-200"
              />
              <p className="mt-2 text-xs text-slate-400">
                Formatos permitidos: PDF, JPG, JPEG, PNG y WEBP. Máximo 10 MB por archivo.
              </p>

              {archivos.length > 0 && (
                <div className="mt-3 rounded-md bg-slate-50 p-3">
                  <p className="mb-2 text-xs font-semibold text-slate-600">
                    Archivos seleccionados:
                  </p>
                  {archivos.map((archivo, index) => (
                    <p
                      key={`${archivo.name}-${index}`}
                      className="text-xs text-slate-500"
                    >
                      {archivo.name} — {tamanoArchivo(archivo.size)}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-7 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
            <button
              type="submit"
              disabled={guardando}
              className="rounded-md bg-[#1b3445] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#294b61] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {guardando
                ? "Guardando..."
                : editando
                  ? "Guardar cambios"
                  : "Registrar documento"}
            </button>

            <button
              type="button"
              onClick={limpiarFormulario}
              className="rounded-md border border-slate-300 px-6 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              Limpiar formulario
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:p-7">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-[#1b3445]">
            Documentos registrados
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Consulta y administra la documentación legal de la empresa.
          </p>
        </div>

        <div className="mb-5 grid gap-3 md:grid-cols-3">
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por título, número, entidad o responsable..."
            className="rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350] md:col-span-1"
          />

          <select
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
          >
            <option value="">Todos los tipos</option>
            {TIPOS.map((tipo) => (
              <option key={tipo} value={tipo}>
                {tipo}
              </option>
            ))}
          </select>

          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
          >
            <option value="">Todos los estados</option>
            {ESTADOS.map((estado) => (
              <option key={estado} value={estado}>
                {estado}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            {documentosFiltrados.length} documento(s) encontrados
          </p>

          <button
            type="button"
            onClick={cargarDatos}
            className="text-sm font-medium text-[#9b8350] hover:text-[#1b3445]"
          >
            Actualizar listado
          </button>
        </div>

        {cargando ? (
          <div className="py-12 text-center text-sm text-slate-400">
            Cargando documentos...
          </div>
        ) : documentosFiltrados.length === 0 ? (
          <div className="rounded-md border border-dashed border-slate-300 py-12 text-center">
            <p className="text-sm font-medium text-slate-500">
              No hay documentos para mostrar.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Registra un documento o modifica los filtros de búsqueda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-3 py-3 text-xs font-semibold uppercase text-slate-500">
                    Documento
                  </th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase text-slate-500">
                    Tipo
                  </th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase text-slate-500">
                    Entidad emisora
                  </th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase text-slate-500">
                    Activo relacionado
                  </th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase text-slate-500">
                    Emisión
                  </th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase text-slate-500">
                    Vencimiento
                  </th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase text-slate-500">
                    Estado
                  </th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase text-slate-500">
                    Adjuntos
                  </th>
                  <th className="px-3 py-3 text-xs font-semibold uppercase text-slate-500">
                    Acciones
                  </th>
                </tr>
              </thead>

              <tbody>
                {documentosFiltrados.map((documento) => {
                  const estado = calcularEstado(documento);

                  return (
                    <tr
                      key={documento.id}
                      className="border-b border-slate-100 transition hover:bg-slate-50"
                    >
                      <td className="px-3 py-4">
                        <p className="text-sm font-semibold text-[#1b3445]">
                          {documento.titulo}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          N.º {documento.numero || "Sin número"}
                        </p>
                        {documento.responsable && (
                          <p className="mt-1 text-xs text-slate-500">
                            Responsable: {documento.responsable}
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-4 text-sm text-slate-600">
                        {documento.tipo}
                      </td>

                      <td className="px-3 py-4 text-sm text-slate-600">
                        {documento.entidadEmisora || "—"}
                      </td>

                      <td className="px-3 py-4 text-sm text-slate-600">
                        {documento.activo
                          ? `${documento.activo.codigo} - ${documento.activo.nombre}`
                          : "General"}
                      </td>

                      <td className="px-3 py-4 text-sm text-slate-600">
                        {fechaMostrar(documento.fechaEmision)}
                      </td>

                      <td className="px-3 py-4 text-sm text-slate-600">
                        {fechaMostrar(documento.fechaVencimiento)}
                      </td>

                      <td className="px-3 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${colorEstado(estado)}`}
                        >
                          {estado}
                        </span>
                      </td>

                      <td className="px-3 py-4">
                        {documento.adjuntos.length > 0 ? (
                          <div className="space-y-1">
                            {documento.adjuntos.map((adjunto) => (
                              <p
                                key={adjunto.id}
                                className="max-w-[180px] truncate text-xs text-slate-600"
                                title={adjunto.nombreOriginal}
                              >
                                {adjunto.nombreOriginal}
                              </p>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Sin archivos
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-4">
                        <div className="flex flex-col items-start gap-2">
                          <button
                            type="button"
                            onClick={() => editarDocumento(documento)}
                            className="text-xs font-semibold text-[#9b8350] hover:text-[#1b3445]"
                          >
                            Editar
                          </button>

                          <button
                            type="button"
                            onClick={() => eliminarDocumento(documento)}
                            className="text-xs font-semibold text-red-600 hover:text-red-800"
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
