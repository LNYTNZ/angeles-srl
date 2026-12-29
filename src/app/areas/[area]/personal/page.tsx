"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Empleado = {
  id: string;
  ci: string | null;
  nombres: string;
  apellidos: string;
  telefono: string | null;
  correo: string | null;
  cargo: string;
  area: string;
  fechaIngreso: string;
  salarioBasico: number | null;
  estado: string;
  observaciones: string | null;
};

const AREAS = [
  "Administración y Finanzas",
  "Comercial y Atención al Cliente",
  "Operaciones y Logística",
  "Recursos Humanos",
  "Seguridad Operativa y Legal",
  "Gerencia General",
];

const FORMULARIO_VACIO = {
  ci: "",
  nombres: "",
  apellidos: "",
  telefono: "",
  correo: "",
  cargo: "",
  area: "",
  fechaIngreso: new Date().toISOString().slice(0, 10),
  salarioBasico: "",
  estado: "Activo",
  observaciones: "",
};

export default function PersonalPage() {
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("Todos");
  const [filtroArea, setFiltroArea] = useState("Todas");
  const [editando, setEditando] = useState<string | null>(null);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const cargarEmpleados = useCallback(async () => {
    try {
      setCargando(true);

      const parametros = new URLSearchParams();

      if (busqueda.trim()) parametros.set("busqueda", busqueda.trim());
      if (filtroEstado !== "Todos") parametros.set("estado", filtroEstado);
      if (filtroArea !== "Todas") parametros.set("area", filtroArea);

      const respuesta = await fetch(
        `/api/recursos-humanos/empleados?${parametros.toString()}`
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudieron cargar los empleados.");
      }

      setEmpleados(Array.isArray(datos) ? datos : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al cargar los empleados."
      );
    } finally {
      setCargando(false);
    }
  }, [busqueda, filtroEstado, filtroArea]);

  useEffect(() => {
    const temporizador = setTimeout(() => {
      cargarEmpleados();
    }, 250);

    return () => clearTimeout(temporizador);
  }, [cargarEmpleados]);

  const estadisticas = useMemo(() => {
    return {
      total: empleados.length,
      activos: empleados.filter((e) => e.estado === "Activo").length,
      inactivos: empleados.filter((e) => e.estado === "Inactivo").length,
    };
  }, [empleados]);

  function actualizarCampo(
    campo: keyof typeof FORMULARIO_VACIO,
    valor: string
  ) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
  }

  function nuevoEmpleado() {
    setFormulario({ ...FORMULARIO_VACIO });
    setEditando(null);
    setError("");
    setMensaje("");
    setMostrarFormulario(true);
  }

  function editarEmpleado(empleado: Empleado) {
    setFormulario({
      ci: empleado.ci || "",
      nombres: empleado.nombres,
      apellidos: empleado.apellidos,
      telefono: empleado.telefono || "",
      correo: empleado.correo || "",
      cargo: empleado.cargo,
      area: empleado.area,
      fechaIngreso: empleado.fechaIngreso,
      salarioBasico:
        empleado.salarioBasico === null
          ? ""
          : String(empleado.salarioBasico),
      estado: empleado.estado,
      observaciones: empleado.observaciones || "",
    });

    setEditando(empleado.id);
    setError("");
    setMensaje("");
    setMostrarFormulario(true);
  }

  async function guardarEmpleado(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError("");
    setMensaje("");

    try {
      setGuardando(true);

      const respuesta = await fetch("/api/recursos-humanos/empleados", {
        method: editando ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editando ? { id: editando } : {}),
          ...formulario,
          salarioBasico:
            formulario.salarioBasico.trim() === ""
              ? null
              : Number(formulario.salarioBasico),
        }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo guardar el empleado.");
      }

      setMostrarFormulario(false);
      setEditando(null);
      setFormulario({ ...FORMULARIO_VACIO });
      setMensaje(
        editando
          ? "Empleado actualizado correctamente."
          : "Empleado registrado correctamente."
      );

      await cargarEmpleados();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ocurrió un error al guardar."
      );
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarEstado(empleado: Empleado) {
    const nuevoEstado =
      empleado.estado === "Activo" ? "Inactivo" : "Activo";

    const confirmar = window.confirm(
      `¿Deseas cambiar el estado de ${empleado.nombres} ${empleado.apellidos} a ${nuevoEstado}?`
    );

    if (!confirmar) return;

    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch("/api/recursos-humanos/empleados", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: empleado.id,
          estado: nuevoEstado,
        }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo cambiar el estado.");
      }

      setMensaje(`Empleado marcado como ${nuevoEstado.toLowerCase()}.`);
      await cargarEmpleados();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al cambiar el estado."
      );
    }
  }

  async function eliminarEmpleado(empleado: Empleado) {
    const confirmar = window.confirm(
      `¿Estás seguro de eliminar a ${empleado.nombres} ${empleado.apellidos}?\n\nEsta acción no se puede deshacer. Si tiene asistencias, planillas o documentos relacionados, el sistema impedirá la eliminación.`
    );

    if (!confirmar) return;

    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch(
        `/api/recursos-humanos/empleados?id=${encodeURIComponent(empleado.id)}`,
        { method: "DELETE" }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        const relacionados = datos.relacionados;
        if (relacionados) {
          throw new Error(
            `${datos.error} Asistencias: ${relacionados.asistencias}; planillas: ${relacionados.planillas}; documentos: ${relacionados.documentos}.`
          );
        }
        throw new Error(datos.error || "No se pudo eliminar el empleado.");
      }

      setMensaje(datos.mensaje || "Empleado eliminado correctamente.");
      await cargarEmpleados();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ocurrió un error al eliminar el empleado."
      );
    }
  }

  const formatoMoneda = (valor: number | null) =>
    valor === null
      ? "No registrado"
      : `Bs ${valor.toLocaleString("es-BO", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;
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
        <span className="text-slate-600">Personal</span>
      </div>

      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#1b3445]">
            Gestión de personal
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Administración y control de los trabajadores de la empresa.
          </p>
        </div>

        <button
          onClick={nuevoEmpleado}
          className="rounded-md bg-[#1b3445] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#294b61]"
        >
          + Registrar trabajador
        </button>
      </div>

      {mensaje && (
        <div className="mb-5 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {mensaje}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Total de trabajadores</p>
          <p className="mt-2 text-3xl font-semibold text-[#1b3445]">
            {estadisticas.total}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Trabajadores activos</p>
          <p className="mt-2 text-3xl font-semibold text-emerald-700">
            {estadisticas.activos}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Trabajadores inactivos</p>
          <p className="mt-2 text-3xl font-semibold text-slate-500">
            {estadisticas.inactivos}
          </p>
        </div>
      </div>

      {mostrarFormulario && (
        <section className="mb-8 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-[#1b3445]">
                {editando ? "Editar trabajador" : "Registrar trabajador"}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Completa la información correspondiente.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMostrarFormulario(false)}
              className="text-sm text-slate-400 hover:text-red-600"
            >
              Cerrar
            </button>
          </div>

          <form onSubmit={guardarEmpleado}>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Carnet de identidad
                </label>
                <input
                  value={formulario.ci}
                  onChange={(e) => actualizarCampo("ci", e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                  placeholder="Número de CI"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Nombres *
                </label>
                <input
                  required
                  value={formulario.nombres}
                  onChange={(e) => actualizarCampo("nombres", e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                  placeholder="Nombres"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Apellidos *
                </label>
                <input
                  required
                  value={formulario.apellidos}
                  onChange={(e) => actualizarCampo("apellidos", e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                  placeholder="Apellidos"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Teléfono
                </label>
                <input
                  value={formulario.telefono}
                  onChange={(e) => actualizarCampo("telefono", e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                  placeholder="Número de teléfono"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  value={formulario.correo}
                  onChange={(e) => actualizarCampo("correo", e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                  placeholder="correo@ejemplo.com"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Cargo *
                </label>
                <input
                  required
                  value={formulario.cargo}
                  onChange={(e) => actualizarCampo("cargo", e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                  placeholder="Cargo del trabajador"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Área *
                </label>
                <select
                  required
                  value={formulario.area}
                  onChange={(e) => actualizarCampo("area", e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                >
                  <option value="">Seleccionar área</option>
                  {AREAS.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Fecha de ingreso *
                </label>
                <input
                  required
                  type="date"
                  value={formulario.fechaIngreso}
                  onChange={(e) =>
                    actualizarCampo("fechaIngreso", e.target.value)
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Salario básico (Bs)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formulario.salarioBasico}
                  onChange={(e) =>
                    actualizarCampo("salarioBasico", e.target.value)
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                  placeholder="0.00"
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
                  <option value="Activo">Activo</option>
                  <option value="Inactivo">Inactivo</option>
                </select>
              </div>

              <div className="md:col-span-2 xl:col-span-3">
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Observaciones
                </label>
                <textarea
                  rows={3}
                  value={formulario.observaciones}
                  onChange={(e) =>
                    actualizarCampo("observaciones", e.target.value)
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                  placeholder="Información adicional del trabajador..."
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
                disabled={guardando}
                className="rounded-md bg-[#1b3445] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#294b61] disabled:opacity-50"
              >
                {guardando ? "Guardando..." : "Guardar empleado"}
              </button>
            </div>
          </form>
        </section>
      )}
            <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-semibold text-[#1b3445]">
            Nómina de trabajadores
          </h2>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, apellido o CI..."
              className="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350] md:col-span-1"
            />

            <select
              value={filtroArea}
              onChange={(e) => setFiltroArea(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
            >
              <option value="Todas">Todas las áreas</option>
              {AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>

            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
            >
              <option value="Todos">Todos los estados</option>
              <option value="Activo">Activos</option>
              <option value="Inactivo">Inactivos</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-4">Trabajador</th>
                <th className="px-5 py-4">CI</th>
                <th className="px-5 py-4">Cargo</th>
                <th className="px-5 py-4">Área</th>
                <th className="px-5 py-4">Ingreso</th>
                <th className="px-5 py-4">Salario básico</th>
                <th className="px-5 py-4">Estado</th>
                <th className="px-5 py-4">Acciones</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {cargando ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                    Cargando trabajadores...
                  </td>
                </tr>
              ) : empleados.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                    No se encontraron trabajadores registrados.
                  </td>
                </tr>
              ) : (
                empleados.map((empleado) => (
                  <tr key={empleado.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-[#1b3445]">
                        {empleado.nombres} {empleado.apellidos}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {empleado.telefono || "Sin teléfono"}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {empleado.ci || "—"}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {empleado.cargo}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {empleado.area}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {empleado.fechaIngreso}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatoMoneda(empleado.salarioBasico)}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          empleado.estado === "Activo"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {empleado.estado}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => editarEmpleado(empleado)}
                          className="font-medium text-[#9b8350] hover:underline"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => cambiarEstado(empleado)}
                          className="text-xs text-slate-500 hover:text-red-600"
                        >
                          {empleado.estado === "Activo"
                            ? "Desactivar"
                            : "Activar"}
                        </button>
                        <button
                          onClick={() => eliminarEmpleado(empleado)}
                          className="text-xs font-medium text-red-600 hover:text-red-800"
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

        <div className="border-t border-slate-100 px-5 py-4 text-xs text-slate-400">
          {empleados.length} trabajador(es) encontrados.
        </div>
      </section>
    </main>
  );
}