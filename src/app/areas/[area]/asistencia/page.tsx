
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

type Asistencia = {
  id: string;
  empleadoId: string;
  fecha: string;
  horaEntrada: string | null;
  horaSalida: string | null;
  estado: string;
  observaciones: string | null;
  empleado: {
    id: string;
    nombres: string;
    apellidos: string;
    ci: string | null;
    cargo: string;
    area: string;
  };
};

const ESTADOS = ["Presente", "Atraso", "Ausente", "Permiso"];

function obtenerFechaLocal() {
  const fecha = new Date();
  fecha.setMinutes(fecha.getMinutes() - fecha.getTimezoneOffset());
  return fecha.toISOString().slice(0, 10);
}

const FORMULARIO_VACIO = {
  empleadoId: "",
  fecha: obtenerFechaLocal(),
  horaEntrada: "",
  horaSalida: "",
  estado: "Presente",
  observaciones: "",
};

export default function AsistenciaPage() {
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [asistencias, setAsistencias] = useState<Asistencia[]>([]);
  const [formulario, setFormulario] = useState({ ...FORMULARIO_VACIO });
  const [fecha, setFecha] = useState(obtenerFechaLocal());
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("Todos");
  const [editando, setEditando] = useState<string | null>(null);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const cargarEmpleados = useCallback(async () => {
    try {
      const respuesta = await fetch(
        "/api/recursos-humanos/empleados?estado=Activo"
      );
      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudieron cargar los empleados.");
      }

      setEmpleados(Array.isArray(datos) ? datos : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al cargar empleados."
      );
    }
  }, []);

  const cargarAsistencias = useCallback(async () => {
    try {
      setCargando(true);

      const parametros = new URLSearchParams({ fecha });

      const respuesta = await fetch(
        `/api/recursos-humanos/asistencias?${parametros.toString()}`
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudieron cargar las asistencias.");
      }

      setAsistencias(Array.isArray(datos) ? datos : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al cargar asistencias."
      );
    } finally {
      setCargando(false);
    }
  }, [fecha]);

  useEffect(() => {
    cargarEmpleados();
  }, [cargarEmpleados]);

  useEffect(() => {
    cargarAsistencias();
  }, [cargarAsistencias]);

  const estadisticas = useMemo(() => {
    return {
      total: asistencias.length,
      presentes: asistencias.filter((a) => a.estado === "Presente").length,
      atrasos: asistencias.filter((a) => a.estado === "Atraso").length,
      ausentes: asistencias.filter((a) => a.estado === "Ausente").length,
      permisos: asistencias.filter((a) => a.estado === "Permiso").length,
    };
  }, [asistencias]);

  const asistenciasFiltradas = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return asistencias.filter((asistencia) => {
      const nombre =
        `${asistencia.empleado.nombres} ${asistencia.empleado.apellidos}`.toLowerCase();

      const coincideBusqueda =
        !termino ||
        nombre.includes(termino) ||
        (asistencia.empleado.ci || "").toLowerCase().includes(termino);

      const coincideEstado =
        filtroEstado === "Todos" || asistencia.estado === filtroEstado;

      return coincideBusqueda && coincideEstado;
    });
  }, [asistencias, busqueda, filtroEstado]);

  function actualizarCampo(
    campo: keyof typeof FORMULARIO_VACIO,
    valor: string
  ) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
  }

  function nuevoRegistro() {
    setFormulario({
      ...FORMULARIO_VACIO,
      fecha,
    });
    setEditando(null);
    setError("");
    setMensaje("");
    setMostrarFormulario(true);
  }

  function editarRegistro(asistencia: Asistencia) {
    setFormulario({
      empleadoId: asistencia.empleadoId,
      fecha: asistencia.fecha,
      horaEntrada: asistencia.horaEntrada || "",
      horaSalida: asistencia.horaSalida || "",
      estado: asistencia.estado,
      observaciones: asistencia.observaciones || "",
    });

    setEditando(asistencia.id);
    setError("");
    setMensaje("");
    setMostrarFormulario(true);
  }

  async function eliminarAsistencia(asistencia: Asistencia) {
    const nombre = `${asistencia.empleado.nombres} ${asistencia.empleado.apellidos}`;

    const confirmar = window.confirm(
      `¿Estás seguro de eliminar la asistencia de ${nombre}? Esta acción no se puede deshacer.`
    );

    if (!confirmar) return;

    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch(
        `/api/recursos-humanos/asistencias?id=${encodeURIComponent(asistencia.id)}`,
        { method: "DELETE" }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudo eliminar la asistencia."
        );
      }

      setMensaje(
        datos.mensaje || "Asistencia eliminada correctamente."
      );

      await cargarAsistencias();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al eliminar la asistencia."
      );
    }
  }

  async function guardarAsistencia(
    evento: React.FormEvent<HTMLFormElement>
  ) {
    evento.preventDefault();
    setError("");
    setMensaje("");

    try {
      setGuardando(true);

      const respuesta = await fetch(
        "/api/recursos-humanos/asistencias",
        {
          method: editando ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(editando ? { id: editando } : {}),
            ...formulario,
            horaEntrada: formulario.horaEntrada || null,
            horaSalida: formulario.horaSalida || null,
            observaciones: formulario.observaciones.trim() || null,
          }),
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo guardar la asistencia.");
      }

      const estabaEditando = Boolean(editando);

      setMostrarFormulario(false);
      setEditando(null);
      setFormulario({ ...FORMULARIO_VACIO, fecha });
      setMensaje(
        estabaEditando
          ? "Asistencia actualizada correctamente."
          : "Asistencia registrada correctamente."
      );

      await cargarAsistencias();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al guardar asistencia."
      );
    } finally {
      setGuardando(false);
    }
  }

  function colorEstado(estado: string) {
    switch (estado) {
      case "Presente":
        return "bg-emerald-50 text-emerald-700";
      case "Atraso":
        return "bg-amber-50 text-amber-700";
      case "Ausente":
        return "bg-red-50 text-red-700";
      case "Permiso":
        return "bg-blue-50 text-blue-700";
      default:
        return "bg-slate-100 text-slate-600";
    }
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
        <span className="text-slate-600">Asistencia</span>
      </div>

      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.16em] text-[#9b8350]">
            Recursos Humanos
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-[#1b3445] md:text-3xl">
            Control de asistencia
          </h1>
          <p className="mt-3 text-sm text-slate-500">
            Registro diario de entradas, salidas, atrasos, ausencias y permisos.
          </p>
        </div>

        <button
          onClick={nuevoRegistro}
          className="rounded-md bg-[#1b3445] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#294b61]"
        >
          + Registrar asistencia
        </button>
      </div>

      <div className="mb-6 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <label className="mb-2 block text-sm font-medium text-slate-600">
          Fecha de asistencia
        </label>
        <input
          type="date"
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          className="w-full max-w-xs rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
        />
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { titulo: "Registros", valor: estadisticas.total, color: "text-[#1b3445]" },
          { titulo: "Presentes", valor: estadisticas.presentes, color: "text-emerald-700" },
          { titulo: "Atrasos", valor: estadisticas.atrasos, color: "text-amber-700" },
          { titulo: "Ausentes", valor: estadisticas.ausentes, color: "text-red-700" },
          { titulo: "Permisos", valor: estadisticas.permisos, color: "text-blue-700" },
        ].map((dato) => (
          <div
            key={dato.titulo}
            className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">{dato.titulo}</p>
            <p className={`mt-2 text-2xl font-semibold ${dato.color}`}>
              {dato.valor}
            </p>
          </div>
        ))}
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
                {editando ? "Editar asistencia" : "Registrar asistencia"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Completa los datos del registro diario.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setMostrarFormulario(false)}
              className="text-sm text-slate-500 hover:text-red-600"
            >
              Cerrar
            </button>
          </div>

          <form onSubmit={guardarAsistencia}>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Empleado *
                </label>
                <select
                  required
                  value={formulario.empleadoId}
                  onChange={(e) => actualizarCampo("empleadoId", e.target.value)}
                  disabled={Boolean(editando)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#9b8350] disabled:bg-slate-100"
                >
                  <option value="">Seleccionar empleado</option>
                  {empleados.map((empleado) => (
                    <option key={empleado.id} value={empleado.id}>
                      {empleado.nombres} {empleado.apellidos}
                    </option>
                  ))}
                </select>
                {empleados.length === 0 && (
                  <p className="mt-1 text-xs text-amber-700">
                    No hay empleados activos registrados.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Fecha *
                </label>
                <input
                  required
                  type="date"
                  value={formulario.fecha}
                  onChange={(e) => actualizarCampo("fecha", e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Estado *
                </label>
                <select
                  required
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

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Hora de entrada
                </label>
                <input
                  type="time"
                  value={formulario.horaEntrada}
                  onChange={(e) => actualizarCampo("horaEntrada", e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Hora de salida
                </label>
                <input
                  type="time"
                  value={formulario.horaSalida}
                  onChange={(e) => actualizarCampo("horaSalida", e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                />
              </div>

              <div className="md:col-span-2 xl:col-span-3">
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Observaciones
                </label>
                <textarea
                  rows={3}
                  value={formulario.observaciones}
                  onChange={(e) => actualizarCampo("observaciones", e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                  placeholder="Ej. Justificación de atraso, permiso autorizado..."
                />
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
                {guardando ? "Guardando..." : "Guardar asistencia"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-semibold text-[#1b3445]">
            Registro diario de asistencia
          </h2>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, apellido o CI..."
              className="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
            />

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
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-4">Trabajador</th>
                <th className="px-5 py-4">Cargo</th>
                <th className="px-5 py-4">Entrada</th>
                <th className="px-5 py-4">Salida</th>
                <th className="px-5 py-4">Estado</th>
                <th className="px-5 py-4">Observaciones</th>
                <th className="px-5 py-4">Acciones</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {cargando ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    Cargando asistencias...
                  </td>
                </tr>
              ) : asistenciasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    No se encontraron registros para esta fecha.
                  </td>
                </tr>
              ) : (
                asistenciasFiltradas.map((asistencia) => (
                  <tr key={asistencia.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-[#1b3445]">
                        {asistencia.empleado.nombres} {asistencia.empleado.apellidos}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        CI: {asistencia.empleado.ci || "No registrado"}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {asistencia.empleado.cargo}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {asistencia.horaEntrada || "—"}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {asistencia.horaSalida || "—"}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${colorEstado(asistencia.estado)}`}>
                        {asistencia.estado}
                      </span>
                    </td>
                    <td className="max-w-[220px] px-5 py-4 text-slate-500">
                      {asistencia.observaciones || "—"}
                    </td>
                    <td className="px-5 py-4">
                      <button
                        onClick={() => editarRegistro(asistencia)}
                        className="font-medium text-[#9b8350] hover:underline"
                      >
                        Editar
                      </button>

                      <button
                        onClick={() => eliminarAsistencia(asistencia)}
                        className="ml-3 font-medium text-red-600 hover:underline"
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-100 px-5 py-4 text-xs text-slate-400">
          {asistenciasFiltradas.length} registro(s) encontrados.
        </div>
      </section>
    </main>
  );
}
