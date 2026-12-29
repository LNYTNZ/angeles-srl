
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Activo = {
  id: string;
  codigo: string;
  tipo: string;
  nombre: string;
  placa: string | null;
  marca: string | null;
  modelo: string | null;
  ubicacion: string | null;
  descripcion: string | null;
  estado: string;
  observaciones: string | null;
  createdAt: string;
};

const TIPOS = [
  "Camión",
  "Instalación",
  "Equipo",
  "Vehículo",
  "Otro",
];

const ESTADOS = [
  "Activo",
  "En mantenimiento",
  "Inactivo",
];

const FORMULARIO_VACIO = {
  codigo: "",
  tipo: "Camión",
  nombre: "",
  placa: "",
  marca: "",
  modelo: "",
  ubicacion: "",
  descripcion: "",
  estado: "Activo",
  observaciones: "",
};

export default function SeguridadOperativaPage() {
  const [activos, setActivos] = useState<Activo[]>([]);
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO);
  const [activoEditando, setActivoEditando] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const cargarActivos = useCallback(async () => {
    try {
      setCargando(true);
      setError("");

      const parametros = new URLSearchParams();

      if (busqueda.trim()) {
        parametros.set("buscar", busqueda.trim());
      }

      if (filtroTipo) {
        parametros.set("tipo", filtroTipo);
      }

      if (filtroEstado) {
        parametros.set("estado", filtroEstado);
      }

      const respuesta = await fetch(
        `/api/seguridad-legal/activos?${parametros.toString()}`
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudieron cargar los activos.");
      }

      setActivos(datos);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar los activos."
      );
    } finally {
      setCargando(false);
    }
  }, [busqueda, filtroTipo, filtroEstado]);

  useEffect(() => {
    const temporizador = setTimeout(() => {
      void cargarActivos();
    }, 250);

    return () => clearTimeout(temporizador);
  }, [cargarActivos]);

  const estadisticas = useMemo(() => {
    return {
      total: activos.length,
      activos: activos.filter((a) => a.estado === "Activo").length,
      mantenimiento: activos.filter(
        (a) => a.estado === "En mantenimiento"
      ).length,
      inactivos: activos.filter((a) => a.estado === "Inactivo").length,
    };
  }, [activos]);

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
    setFormulario(FORMULARIO_VACIO);
    setActivoEditando(null);
    setMensaje("");
    setError("");
  }

  function prepararEdicion(activo: Activo) {
    setActivoEditando(activo.id);

    setFormulario({
      codigo: activo.codigo,
      tipo: activo.tipo,
      nombre: activo.nombre,
      placa: activo.placa || "",
      marca: activo.marca || "",
      modelo: activo.modelo || "",
      ubicacion: activo.ubicacion || "",
      descripcion: activo.descripcion || "",
      estado: activo.estado,
      observaciones: activo.observaciones || "",
    });

    setMensaje("");
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function guardarActivo(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    try {
      setGuardando(true);
      setMensaje("");
      setError("");

      const respuesta = await fetch("/api/seguridad-legal/activos", {
        method: activoEditando ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formulario,
          id: activoEditando,
        }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo guardar el activo.");
      }

      setMensaje(
        activoEditando
          ? "Activo actualizado correctamente."
          : "Activo registrado correctamente."
      );

      limpiarFormulario();
      await cargarActivos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar."
      );
    } finally {
      setGuardando(false);
    }
  }

  async function eliminarActivo(activo: Activo) {
    const confirmar = window.confirm(
      `¿Estás seguro de eliminar el activo "${activo.nombre}" (${activo.codigo})?`
    );

    if (!confirmar) return;

    try {
      setError("");
      setMensaje("");

      const respuesta = await fetch(
        `/api/seguridad-legal/activos?id=${encodeURIComponent(activo.id)}`,
        {
          method: "DELETE",
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo eliminar el activo.");
      }

      setMensaje(datos.mensaje || "Activo eliminado correctamente.");
      await cargarActivos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al eliminar."
      );
    }
  }

  function colorEstado(estado: string) {
    if (estado === "Activo") {
      return "bg-emerald-100 text-emerald-800";
    }

    if (estado === "En mantenimiento") {
      return "bg-amber-100 text-amber-800";
    }

    return "bg-slate-200 text-slate-700";
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#9b8350]">
              ÁNGELES S.R.L. / Seguridad Operativa y Legal
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#1b3445] md:text-3xl">
              Activos operativos
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Registro y administración de camiones, instalaciones y equipos.
            </p>
          </div>

          <button
            type="button"
            onClick={limpiarFormulario}
            className="rounded-lg bg-[#1b3445] px-5 py-3 text-sm font-semibold text-white hover:bg-[#294b61]"
          >
            + Nuevo activo
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            {
              titulo: "Total registrados",
              valor: estadisticas.total,
            },
            {
              titulo: "Activos",
              valor: estadisticas.activos,
            },
            {
              titulo: "En mantenimiento",
              valor: estadisticas.mantenimiento,
            },
            {
              titulo: "Inactivos",
              valor: estadisticas.inactivos,
            },
          ].map((item) => (
            <div
              key={item.titulo}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-sm text-slate-500">{item.titulo}</p>
              <p className="mt-2 text-2xl font-bold text-[#1b3445]">
                {item.valor}
              </p>
            </div>
          ))}
        </div>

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

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-[#1b3445]">
              {activoEditando ? "Editar activo operativo" : "Registrar activo operativo"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Completa los datos del vehículo, instalación o equipo.
            </p>
          </div>

          <form onSubmit={guardarActivo} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Código *
                </label>
                <input
                  required
                  maxLength={30}
                  value={formulario.codigo}
                  onChange={(e) => actualizarCampo("codigo", e.target.value)}
                  placeholder="Ej. CAM-001"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445] focus:ring-2 focus:ring-slate-200"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Tipo de activo *
                </label>
                <select
                  required
                  value={formulario.tipo}
                  onChange={(e) => actualizarCampo("tipo", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                >
                  {TIPOS.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {tipo}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Nombre *
                </label>
                <input
                  required
                  maxLength={120}
                  value={formulario.nombre}
                  onChange={(e) => actualizarCampo("nombre", e.target.value)}
                  placeholder="Ej. Camión distribuidor 01"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Placa
                </label>
                <input
                  maxLength={30}
                  value={formulario.placa}
                  onChange={(e) => actualizarCampo("placa", e.target.value)}
                  placeholder="Ej. 1234 ABC"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Marca
                </label>
                <input
                  maxLength={80}
                  value={formulario.marca}
                  onChange={(e) => actualizarCampo("marca", e.target.value)}
                  placeholder="Marca del activo"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Modelo
                </label>
                <input
                  maxLength={80}
                  value={formulario.modelo}
                  onChange={(e) => actualizarCampo("modelo", e.target.value)}
                  placeholder="Modelo o año"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Ubicación
                </label>
                <input
                  maxLength={150}
                  value={formulario.ubicacion}
                  onChange={(e) => actualizarCampo("ubicacion", e.target.value)}
                  placeholder="Ubicación del activo"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Estado *
                </label>
                <select
                  required
                  value={formulario.estado}
                  onChange={(e) => actualizarCampo("estado", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                >
                  {ESTADOS.map((estado) => (
                    <option key={estado} value={estado}>
                      {estado}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Descripción
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={formulario.descripcion}
                  onChange={(e) => actualizarCampo("descripcion", e.target.value)}
                  placeholder="Características y detalles del activo..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>

              <div className="md:col-span-3">
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Observaciones
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={formulario.observaciones}
                  onChange={(e) => actualizarCampo("observaciones", e.target.value)}
                  placeholder="Observaciones adicionales..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
              <button
                type="submit"
                disabled={guardando}
                className="rounded-lg bg-[#1b3445] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#294b61] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {guardando
                  ? "Guardando..."
                  : activoEditando
                    ? "Guardar cambios"
                    : "Registrar activo"}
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

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5">
            <h2 className="text-lg font-bold text-[#1b3445]">
              Activos registrados
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Consulta y administra los activos de la empresa.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por código, nombre, placa..."
                className="rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
              />

              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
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
                className="rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#1b3445]"
              >
                <option value="">Todos los estados</option>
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
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Activo</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Placa</th>
                  <th className="px-4 py-3">Ubicación</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-center">Acciones</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {cargando ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Cargando activos...
                    </td>
                  </tr>
                ) : activos.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      No se encontraron activos registrados.
                    </td>
                  </tr>
                ) : (
                  activos.map((activo) => (
                    <tr key={activo.id} className="hover:bg-slate-50">
                      <td className="px-4 py-4 font-semibold text-[#1b3445]">
                        {activo.codigo}
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-medium text-slate-800">
                          {activo.nombre}
                        </p>
                        <p className="text-xs text-slate-500">
                          {[activo.marca, activo.modelo].filter(Boolean).join(" ")}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {activo.tipo}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {activo.placa || "—"}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {activo.ubicacion || "—"}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${colorEstado(activo.estado)}`}>
                          {activo.estado}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => prepararEdicion(activo)}
                            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#1b3445] hover:bg-slate-100"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => eliminarActivo(activo)}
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
            Registros encontrados: {activos.length}
          </div>
        </section>
      </div>
    </div>
  );
}
