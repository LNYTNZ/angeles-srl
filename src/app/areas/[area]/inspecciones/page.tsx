
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Activo = {
  id: string;
  codigo: string;
  nombre: string;
  tipo: string;
  placa: string | null;
  estado: string;
};

type Adjunto = {
  id: string;
  nombreOriginal: string;
  nombreAlmacenado: string;
  tipoMime: string;
  tamanoBytes: number;
};

type Inspeccion = {
  id: string;
  activoId: string | null;
  numero: string;
  tipo: string;
  fecha: string;
  inspector: string;
  resultado: string;
  estado: string;
  observaciones: string | null;
  hallazgos: string | null;
  accionesCorrectivas: string | null;
  fechaSeguimiento: string | null;
  activo: Activo | null;
  adjuntos: Adjunto[];
};

const RESULTADOS = [
  "Pendiente",
  "Con observaciones",
  "Conforme",
  "No conforme",
];

const ESTADOS = [
  "Pendiente",
  "En seguimiento",
  "Finalizada",
];

const TIPOS_INSPECCION = [
  "Inspección de seguridad",
  "Inspección técnica",
  "Inspección de instalaciones",
  "Inspección de vehículos",
  "Inspección de equipos",
  "Inspección periódica",
  "Inspección extraordinaria",
  "Otra",
];

const FORMULARIO_VACIO = {
  numero: "",
  activoId: "",
  tipo: "Inspección de seguridad",
  fecha: new Date().toISOString().slice(0, 10),
  inspector: "",
  resultado: "Pendiente",
  estado: "Pendiente",
  observaciones: "",
  hallazgos: "",
  accionesCorrectivas: "",
  fechaSeguimiento: "",
};

function fechaParaInput(fecha: string | null) {
  if (!fecha) return "";

  return new Date(fecha).toISOString().slice(0, 10);
}

function fechaLegible(fecha: string | null) {
  if (!fecha) return "—";

  return new Date(fecha).toLocaleDateString("es-BO", {
    timeZone: "UTC",
  });
}

function tamanoArchivo(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function InspeccionesPage() {
  const [inspecciones, setInspecciones] = useState<Inspeccion[]>([]);
  const [activos, setActivos] = useState<Activo[]>([]);

  const [formulario, setFormulario] = useState(FORMULARIO_VACIO);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [inspeccionEditando, setInspeccionEditando] = useState<string | null>(
    null
  );

  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [filtroResultado, setFiltroResultado] = useState("");

  const [cargando, setCargando] = useState(true);
  const [cargandoActivos, setCargandoActivos] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const cargarInspecciones = useCallback(async () => {
    try {
      setCargando(true);
      setError("");

      const parametros = new URLSearchParams();

      if (busqueda.trim()) {
        parametros.set("busqueda", busqueda.trim());
      }

      if (filtroEstado) {
        parametros.set("estado", filtroEstado);
      }

      if (filtroResultado) {
        parametros.set("resultado", filtroResultado);
      }

      const respuesta = await fetch(
        `/api/seguridad-legal/inspecciones?${parametros.toString()}`
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudieron cargar las inspecciones."
        );
      }

      setInspecciones(datos);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar las inspecciones."
      );
    } finally {
      setCargando(false);
    }
  }, [busqueda, filtroEstado, filtroResultado]);

  const cargarActivos = useCallback(async () => {
    try {
      setCargandoActivos(true);

      const respuesta = await fetch("/api/seguridad-legal/activos");
      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudieron cargar los activos operativos."
        );
      }

      setActivos(datos);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron consultar los activos."
      );
    } finally {
      setCargandoActivos(false);
    }
  }, []);

  useEffect(() => {
    const temporizador = setTimeout(() => {
      void cargarInspecciones();
    }, 250);

    return () => clearTimeout(temporizador);
  }, [cargarInspecciones]);

  useEffect(() => {
    void cargarActivos();
  }, [cargarActivos]);

  const estadisticas = useMemo(() => {
    return {
      total: inspecciones.length,
      pendientes: inspecciones.filter(
        (i) => i.estado === "Pendiente"
      ).length,
      seguimiento: inspecciones.filter(
        (i) => i.estado === "En seguimiento"
      ).length,
      conformes: inspecciones.filter(
        (i) => i.resultado === "Conforme"
      ).length,
      observaciones: inspecciones.filter(
        (i) =>
          i.resultado === "Con observaciones" ||
          i.resultado === "No conforme"
      ).length,
    };
  }, [inspecciones]);

  function actualizarCampo(
    campo: keyof typeof FORMULARIO_VACIO,
    valor: string
  ) {
    setFormulario((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));
  }

  function limpiarFormulario() {
    setFormulario({
      ...FORMULARIO_VACIO,
      fecha: new Date().toISOString().slice(0, 10),
    });

    setArchivos([]);
    setInspeccionEditando(null);
    setMensaje("");
    setError("");
  }

  function prepararEdicion(inspeccion: Inspeccion) {
    setInspeccionEditando(inspeccion.id);

    setFormulario({
      numero: inspeccion.numero,
      activoId: inspeccion.activoId || "",
      tipo: inspeccion.tipo,
      fecha: fechaParaInput(inspeccion.fecha),
      inspector: inspeccion.inspector,
      resultado: inspeccion.resultado,
      estado: inspeccion.estado,
      observaciones: inspeccion.observaciones || "",
      hallazgos: inspeccion.hallazgos || "",
      accionesCorrectivas: inspeccion.accionesCorrectivas || "",
      fechaSeguimiento: fechaParaInput(inspeccion.fechaSeguimiento),
    });

    setArchivos([]);
    setMensaje("");
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function guardarInspeccion(
    evento: React.FormEvent<HTMLFormElement>
  ) {
    evento.preventDefault();

    try {
      setGuardando(true);
      setMensaje("");
      setError("");

      const datos = new FormData();

      Object.entries(formulario).forEach(([campo, valor]) => {
        datos.append(campo, valor);
      });

      if (inspeccionEditando) {
        datos.append("id", inspeccionEditando);
      }

      archivos.forEach((archivo) => {
        datos.append("archivos", archivo);
      });

      const respuesta = await fetch(
        "/api/seguridad-legal/inspecciones",
        {
          method: inspeccionEditando ? "PUT" : "POST",
          body: datos,
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo guardar la inspección."
        );
      }

      setMensaje(
        inspeccionEditando
          ? "Inspección actualizada correctamente."
          : "Inspección registrada correctamente."
      );

      limpiarFormulario();
      await cargarInspecciones();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar la inspección."
      );
    } finally {
      setGuardando(false);
    }
  }

  async function eliminarInspeccion(inspeccion: Inspeccion) {
    const confirmar = window.confirm(
      `¿Estás seguro de eliminar la inspección ${inspeccion.numero}? También se eliminarán sus registros de adjuntos.`
    );

    if (!confirmar) return;

    try {
      setError("");
      setMensaje("");

      const respuesta = await fetch(
        "/api/seguridad-legal/inspecciones",
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: inspeccion.id,
          }),
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudo eliminar la inspección."
        );
      }

      if (inspeccionEditando === inspeccion.id) {
        limpiarFormulario();
      }

      setMensaje(
        datos.mensaje || "Inspección eliminada correctamente."
      );

      await cargarInspecciones();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al eliminar."
      );
    }
  }

  function colorEstado(estado: string) {
    if (estado === "Finalizada") {
      return "bg-emerald-100 text-emerald-800";
    }

    if (estado === "En seguimiento") {
      return "bg-amber-100 text-amber-800";
    }

    return "bg-slate-200 text-slate-700";
  }

  function colorResultado(resultado: string) {
    if (resultado === "Conforme") {
      return "bg-emerald-100 text-emerald-800";
    }

    if (resultado === "No conforme") {
      return "bg-red-100 text-red-800";
    }

    if (resultado === "Con observaciones") {
      return "bg-amber-100 text-amber-800";
    }

    return "bg-slate-200 text-slate-700";
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* ENCABEZADO */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#9b8350]">
              ÁNGELES S.R.L. / Seguridad Operativa y Legal
            </p>

            <h1 className="mt-1 text-2xl font-bold text-[#1b3445] md:text-3xl">
              Inspecciones
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              Registro, seguimiento y control de inspecciones de seguridad,
              vehículos, instalaciones y equipos.
            </p>
          </div>

          <button
            type="button"
            onClick={limpiarFormulario}
            className="rounded-lg bg-[#1b3445] px-5 py-3 text-sm font-semibold text-white hover:bg-[#294b61]"
          >
            + Nueva inspección
          </button>
        </div>

        {/* ESTADÍSTICAS */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            {
              titulo: "Total registradas",
              valor: estadisticas.total,
            },
            {
              titulo: "Pendientes",
              valor: estadisticas.pendientes,
            },
            {
              titulo: "En seguimiento",
              valor: estadisticas.seguimiento,
            },
            {
              titulo: "Conformes",
              valor: estadisticas.conformes,
            },
            {
              titulo: "Con observaciones",
              valor: estadisticas.observaciones,
            },
          ].map((item) => (
            <div
              key={item.titulo}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-sm text-slate-500">
                {item.titulo}
              </p>

              <p className="mt-2 text-2xl font-bold text-[#1b3445]">
                {item.valor}
              </p>
            </div>
          ))}
        </div>

        {/* MENSAJES */}
        {(mensaje || error) && (
          <div
            className={`rounded-lg border p-4 text-sm ${
              error
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            {error || mensaje}
          </div>
        )}

        {/* FORMULARIO */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-[#1b3445]">
              {inspeccionEditando
                ? "Editar inspección"
                : "Registrar inspección"}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Completa la información de la inspección y registra los
              hallazgos encontrados.
            </p>
          </div>

          <form onSubmit={guardarInspeccion} className="space-y-5">

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Número de inspección *
                </label>

                <input
                  required
                  maxLength={50}
                  value={formulario.numero}
                  onChange={(e) =>
                    actualizarCampo("numero", e.target.value)
                  }
                  placeholder="Ej. INS-001"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Tipo de inspección *
                </label>

                <select
                  required
                  value={formulario.tipo}
                  onChange={(e) =>
                    actualizarCampo("tipo", e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                >
                  {TIPOS_INSPECCION.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {tipo}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Fecha de inspección *
                </label>

                <input
                  type="date"
                  required
                  value={formulario.fecha}
                  onChange={(e) =>
                    actualizarCampo("fecha", e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Inspector responsable *
                </label>

                <input
                  required
                  maxLength={120}
                  value={formulario.inspector}
                  onChange={(e) =>
                    actualizarCampo("inspector", e.target.value)
                  }
                  placeholder="Nombre del inspector"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Activo relacionado
                </label>

                <select
                  value={formulario.activoId}
                  onChange={(e) =>
                    actualizarCampo("activoId", e.target.value)
                  }
                  disabled={cargandoActivos}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445] disabled:bg-slate-100"
                >
                  <option value="">
                    Sin activo relacionado
                  </option>

                  {activos.map((activo) => (
                    <option key={activo.id} value={activo.id}>
                      {activo.codigo} - {activo.nombre}
                      {activo.placa ? ` (${activo.placa})` : ""}
                    </option>
                  ))}
                </select>

                {cargandoActivos && (
                  <p className="mt-1 text-xs text-slate-500">
                    Cargando activos...
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Resultado *
                </label>

                <select
                  required
                  value={formulario.resultado}
                  onChange={(e) =>
                    actualizarCampo("resultado", e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                >
                  {RESULTADOS.map((resultado) => (
                    <option key={resultado} value={resultado}>
                      {resultado}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Estado de la inspección *
                </label>

                <select
                  required
                  value={formulario.estado}
                  onChange={(e) =>
                    actualizarCampo("estado", e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                >
                  {ESTADOS.map((estado) => (
                    <option key={estado} value={estado}>
                      {estado}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Fecha de seguimiento
                </label>

                <input
                  type="date"
                  value={formulario.fechaSeguimiento}
                  onChange={(e) =>
                    actualizarCampo("fechaSeguimiento", e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div className="md:col-span-3">
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Hallazgos
                </label>

                <textarea
                  rows={3}
                  maxLength={3000}
                  value={formulario.hallazgos}
                  onChange={(e) =>
                    actualizarCampo("hallazgos", e.target.value)
                  }
                  placeholder="Describe las condiciones encontradas, riesgos, fallas o incumplimientos..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div className="md:col-span-3">
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Acciones correctivas
                </label>

                <textarea
                  rows={3}
                  maxLength={3000}
                  value={formulario.accionesCorrectivas}
                  onChange={(e) =>
                    actualizarCampo("accionesCorrectivas", e.target.value)
                  }
                  placeholder="Describe las medidas necesarias para corregir los hallazgos..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div className="md:col-span-3">
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Observaciones adicionales
                </label>

                <textarea
                  rows={2}
                  maxLength={3000}
                  value={formulario.observaciones}
                  onChange={(e) =>
                    actualizarCampo("observaciones", e.target.value)
                  }
                  placeholder="Información complementaria..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div className="md:col-span-3">
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Documentos adjuntos
                </label>

                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={(e) =>
                    setArchivos(Array.from(e.target.files || []))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm file:mr-4 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-[#1b3445]"
                />

                <p className="mt-1 text-xs text-slate-500">
                  Formatos permitidos: PDF, JPG, PNG y WEBP. Máximo 10 MB
                  por archivo.
                </p>

                {archivos.length > 0 && (
                  <div className="mt-3 rounded-lg bg-slate-50 p-3">
                    <p className="mb-2 text-xs font-semibold text-slate-700">
                      Archivos seleccionados:
                    </p>

                    <ul className="space-y-1">
                      {archivos.map((archivo, indice) => (
                        <li
                          key={`${archivo.name}-${indice}`}
                          className="flex justify-between gap-3 text-xs text-slate-600"
                        >
                          <span className="break-all">
                            {archivo.name}
                          </span>
                          <span className="shrink-0">
                            {tamanoArchivo(archivo.size)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* ADJUNTOS EXISTENTES */}
            {inspeccionEditando && (
              <div className="rounded-lg border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-[#1b3445]">
                  Documentos anteriormente registrados
                </h3>

                {inspecciones.find(
                  (i) => i.id === inspeccionEditando
                )?.adjuntos.length ? (
                  <ul className="mt-3 space-y-2">
                    {inspecciones
                      .find((i) => i.id === inspeccionEditando)!
                      .adjuntos.map((adjunto) => (
                        <li
                          key={adjunto.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50 px-3 py-2 text-sm"
                        >
                          <span className="break-all text-slate-700">
                            {adjunto.nombreOriginal}
                          </span>

                          <span className="text-xs text-slate-500">
                            {tamanoArchivo(adjunto.tamanoBytes)}
                          </span>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">
                    Esta inspección no tiene documentos adjuntos.
                  </p>
                )}

                <p className="mt-3 text-xs text-slate-500">
                  Los archivos nuevos se agregarán a los existentes.
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
              <button
                type="submit"
                disabled={guardando}
                className="rounded-lg bg-[#1b3445] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#294b61] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {guardando
                  ? "Guardando..."
                  : inspeccionEditando
                    ? "Guardar cambios"
                    : "Registrar inspección"}
              </button>

              <button
                type="button"
                onClick={limpiarFormulario}
                className="rounded-lg border border-slate-300 px-6 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Limpiar
              </button>
            </div>
          </form>
        </section>

        {/* TABLA DE INSPECCIONES */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5">
            <h2 className="text-lg font-bold text-[#1b3445]">
              Inspecciones registradas
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Consulta, busca y administra las inspecciones de la empresa.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por número, tipo, inspector..."
                className="rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
              />

              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
              >
                <option value="">Todos los estados</option>

                {ESTADOS.map((estado) => (
                  <option key={estado} value={estado}>
                    {estado}
                  </option>
                ))}
              </select>

              <select
                value={filtroResultado}
                onChange={(e) => setFiltroResultado(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
              >
                <option value="">Todos los resultados</option>

                {RESULTADOS.map((resultado) => (
                  <option key={resultado} value={resultado}>
                    {resultado}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Número</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Inspector</th>
                  <th className="px-4 py-3">Activo relacionado</th>
                  <th className="px-4 py-3">Resultado</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-center">Adjuntos</th>
                  <th className="px-4 py-3 text-center">Acciones</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {cargando ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      Cargando inspecciones...
                    </td>
                  </tr>
                ) : inspecciones.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      No se encontraron inspecciones registradas.
                    </td>
                  </tr>
                ) : (
                  inspecciones.map((inspeccion) => (
                    <tr
                      key={inspeccion.id}
                      className="hover:bg-slate-50"
                    >
                      <td className="px-4 py-4 font-semibold text-[#1b3445]">
                        {inspeccion.numero}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {inspeccion.tipo}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {fechaLegible(inspeccion.fecha)}
                      </td>

                      <td className="px-4 py-4 text-slate-700">
                        {inspeccion.inspector}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {inspeccion.activo
                          ? `${inspeccion.activo.codigo} - ${inspeccion.activo.nombre}`
                          : "Sin activo"}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${colorResultado(inspeccion.resultado)}`}
                        >
                          {inspeccion.resultado}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${colorEstado(inspeccion.estado)}`}
                        >
                          {inspeccion.estado}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-center text-slate-600">
                        {inspeccion.adjuntos.length}
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              prepararEdicion(inspeccion)
                            }
                            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#1b3445] hover:bg-slate-100"
                          >
                            Editar
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              eliminarInspeccion(inspeccion)
                            }
                            className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            Registros encontrados: {inspecciones.length}
          </div>
        </section>
      </div>
    </div>
  );
}
