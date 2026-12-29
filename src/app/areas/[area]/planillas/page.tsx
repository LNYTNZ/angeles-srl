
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
  salarioBasico: number | string | null;
  estado: string;
};

type Planilla = {
  id: string;
  empleadoId: string;
  mes: number;
  anio: number;
  salarioBasico: number | string;
  bonos: number | string;
  descuentos: number | string;
  liquidoPagable: number | string;
  estado: string;
  fechaPago: string | null;
  observaciones: string | null;
  empleado: Empleado;
};

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const moneda = (valor: number | string) =>
  Number(valor || 0).toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const dinero = (valor: number | string) => Number(valor || 0);

export default function PlanillasPage() {
  const fechaActual = new Date();

  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [planillas, setPlanillas] = useState<Planilla[]>([]);
  const [mes, setMes] = useState(fechaActual.getMonth() + 1);
  const [anio, setAnio] = useState(fechaActual.getFullYear());

  const [empleadoId, setEmpleadoId] = useState("");
  const [bonos, setBonos] = useState("0");
  const [descuentos, setDescuentos] = useState("0");
  const [observaciones, setObservaciones] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("Todos");

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const empleadoSeleccionado = empleados.find(
    (empleado) => empleado.id === empleadoId
  );

  const salarioBasico = dinero(
    empleadoSeleccionado?.salarioBasico ?? 0
  );

  const liquidoPagable =
    salarioBasico + dinero(bonos) - dinero(descuentos);

  const cargarEmpleados = useCallback(async () => {
    try {
      const respuesta = await fetch(
        "/api/recursos-humanos/empleados?estado=Activo"
      );

      if (!respuesta.ok) {
        throw new Error("No se pudieron cargar los empleados.");
      }

      const datos = await respuesta.json();
      setEmpleados(Array.isArray(datos) ? datos : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al cargar empleados."
      );
    }
  }, []);

  const cargarPlanillas = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const parametros = new URLSearchParams({
        mes: String(mes),
        anio: String(anio),
      });

      const respuesta = await fetch(
        `/api/recursos-humanos/planillas?${parametros.toString()}`
      );

      if (!respuesta.ok) {
        throw new Error("No se pudieron cargar las planillas.");
      }

      const datos = await respuesta.json();
      setPlanillas(Array.isArray(datos) ? datos : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al cargar planillas."
      );
    } finally {
      setCargando(false);
    }
  }, [mes, anio]);

  useEffect(() => {
    cargarEmpleados();
  }, [cargarEmpleados]);

  useEffect(() => {
    cargarPlanillas();
  }, [cargarPlanillas]);

  const limpiarFormulario = () => {
    setEmpleadoId("");
    setBonos("0");
    setDescuentos("0");
    setObservaciones("");
    setEditandoId(null);
  };

  const guardarPlanilla = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setMensaje("");
    setError("");

    if (!empleadoId) {
      setError("Selecciona un empleado.");
      return;
    }

    if (dinero(bonos) < 0 || dinero(descuentos) < 0) {
      setError("Los bonos y descuentos no pueden ser negativos.");
      return;
    }

    if (liquidoPagable < 0) {
      setError("El líquido pagable no puede ser negativo.");
      return;
    }

    setGuardando(true);

    try {
      const respuesta = await fetch(
        "/api/recursos-humanos/planillas",
        {
          method: editandoId ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            editandoId
              ? {
                  id: editandoId,
                  bonos,
                  descuentos,
                  observaciones,
                }
              : {
                  empleadoId,
                  mes,
                  anio,
                  bonos,
                  descuentos,
                  observaciones,
                }
          ),
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudo guardar la planilla."
        );
      }

      setMensaje(
        editandoId
          ? "Planilla actualizada correctamente."
          : "Planilla registrada correctamente."
      );

      limpiarFormulario();
      await cargarPlanillas();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al guardar."
      );
    } finally {
      setGuardando(false);
    }
  };

  const editarPlanilla = (planilla: Planilla) => {
    if (planilla.estado === "Pagada" || planilla.fechaPago !== null) {
      setError("No se puede editar una planilla que ya fue pagada.");
      return;
    }

    setEmpleadoId(planilla.empleadoId);
    setBonos(String(planilla.bonos));
    setDescuentos(String(planilla.descuentos));
    setObservaciones(planilla.observaciones || "");
    setEditandoId(planilla.id);
    setMensaje("");
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // ELIMINAR PLANILLA
  const eliminarPlanilla = async (planilla: Planilla) => {
    const nombre = `${planilla.empleado.nombres} ${planilla.empleado.apellidos}`;
    const periodo = `${MESES[planilla.mes - 1]} ${planilla.anio}`;

    if (planilla.estado === "Pagada" || planilla.fechaPago !== null) {
      setError("No se puede eliminar una planilla pagada.");
      return;
    }

    const confirmar = window.confirm(
      `¿Estás seguro de eliminar la planilla de ${nombre} correspondiente a ${periodo}? Esta acción no se puede deshacer.`
    );

    if (!confirmar) return;

    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch(
        `/api/recursos-humanos/planillas?id=${encodeURIComponent(planilla.id)}`,
        { method: "DELETE" }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudo eliminar la planilla."
        );
      }

      if (editandoId === planilla.id) {
        limpiarFormulario();
      }

      setMensaje(
        datos.mensaje || "Planilla eliminada correctamente."
      );

      await cargarPlanillas();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al eliminar la planilla."
      );
    }
  };

  const marcarComoPagada = async (planilla: Planilla) => {
    const nombre = `${planilla.empleado.nombres} ${planilla.empleado.apellidos}`;

    if (
      !window.confirm(
        `¿Confirmas el pago de la planilla de ${nombre}?`
      )
    ) {
      return;
    }

    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch(
        "/api/recursos-humanos/planillas",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: planilla.id,
            estado: "Pagada",
          }),
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo registrar el pago.");
      }

      setMensaje("Pago registrado correctamente.");
      await cargarPlanillas();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al registrar el pago."
      );
    }
  };

  const planillasFiltradas = useMemo(() => {
    return planillas.filter((planilla) => {
      const nombre =
        `${planilla.empleado.nombres} ${planilla.empleado.apellidos}`.toLowerCase();

      const coincideBusqueda =
        nombre.includes(busqueda.toLowerCase()) ||
        (planilla.empleado.ci || "").includes(busqueda);

      const coincideEstado =
        filtroEstado === "Todos" || planilla.estado === filtroEstado;

      return coincideBusqueda && coincideEstado;
    });
  }, [planillas, busqueda, filtroEstado]);

  const totalPlanillas = planillas.length;

  const pendientes = planillas.filter(
    (p) => p.estado !== "Pagada"
  );

  const pagadas = planillas.filter(
    (p) => p.estado === "Pagada"
  );

  const totalPendiente = pendientes.reduce(
    (total, p) => total + dinero(p.liquidoPagable),
    0
  );

  const totalPagado = pagadas.reduce(
    (total, p) => total + dinero(p.liquidoPagable),
    0
  );

  return (
    <main className="min-h-screen bg-[#f5f6f8] p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/areas/recursos-humanos"
              className="text-sm font-medium text-[#9b8350] hover:underline"
            >
              ← Recursos Humanos
            </Link>

            <h1 className="mt-2 text-3xl font-bold text-[#1b3445]">
              Planillas de sueldos
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Registro, control y seguimiento del pago de salarios.
            </p>
          </div>

          <div className="rounded-lg bg-white px-4 py-3 shadow-sm">
            <p className="text-xs text-gray-500">Periodo seleccionado</p>
            <p className="font-semibold text-[#1b3445]">
              {MESES[mes - 1]} {anio}
            </p>
          </div>
        </div>

        {mensaje && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            {mensaje}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total planillas</p>
            <p className="mt-2 text-2xl font-bold text-[#1b3445]">
              {totalPlanillas}
            </p>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Pendientes</p>
            <p className="mt-2 text-2xl font-bold text-orange-600">
              {pendientes.length}
            </p>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Pagadas</p>
            <p className="mt-2 text-2xl font-bold text-green-600">
              {pagadas.length}
            </p>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total pendiente</p>
            <p className="mt-2 text-xl font-bold text-orange-600">
              Bs {moneda(totalPendiente)}
            </p>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total pagado</p>
            <p className="mt-2 text-xl font-bold text-green-600">
              Bs {moneda(totalPagado)}
            </p>
          </div>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-sm md:p-6">
          <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-[#1b3445]">
                {editandoId ? "Editar planilla" : "Registrar nueva planilla"}
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Completa los datos para calcular el líquido pagable.
              </p>
            </div>

            {editandoId && (
              <button
                type="button"
                onClick={limpiarFormulario}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
              >
                Cancelar edición
              </button>
            )}
          </div>

          <form onSubmit={guardarPlanilla} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Empleado
                </label>

                <select
                  value={empleadoId}
                  onChange={(e) => setEmpleadoId(e.target.value)}
                  disabled={!!editandoId}
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350] disabled:bg-gray-100"
                >
                  <option value="">Seleccionar empleado</option>

                  {empleados.map((empleado) => (
                    <option key={empleado.id} value={empleado.id}>
                      {empleado.nombres} {empleado.apellidos}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Mes
                </label>

                <select
                  value={mes}
                  onChange={(e) => setMes(Number(e.target.value))}
                  disabled={!!editandoId}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350] disabled:bg-gray-100"
                >
                  {MESES.map((nombre, indice) => (
                    <option key={indice + 1} value={indice + 1}>
                      {nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Año
                </label>

                <input
                  type="number"
                  value={anio}
                  onChange={(e) => setAnio(Number(e.target.value))}
                  disabled={!!editandoId}
                  min="2020"
                  max="2100"
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350] disabled:bg-gray-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Salario básico (Bs)
                </label>

                <input
                  type="number"
                  value={salarioBasico}
                  readOnly
                  className="w-full rounded-lg border border-gray-200 bg-gray-100 px-3 py-2.5 text-sm text-gray-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Bonos adicionales (Bs)
                </label>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={bonos}
                  onChange={(e) => setBonos(e.target.value)}
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Descuentos (Bs)
                </label>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={descuentos}
                  onChange={(e) => setDescuentos(e.target.value)}
                  required
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Observaciones
              </label>

              <textarea
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                rows={2}
                placeholder="Observaciones adicionales de la planilla..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-[#9b8350]"
              />
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-lg border border-[#e5dfd2] bg-[#faf9f6] p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm text-gray-500">
                  Líquido pagable calculado
                </p>
                <p className="text-2xl font-bold text-[#1b3445]">
                  Bs {moneda(liquidoPagable)}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Salario básico + bonos - descuentos
                </p>
              </div>

              <button
                type="submit"
                disabled={guardando || (!editandoId && !empleadoId)}
                className="rounded-lg bg-[#1b3445] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#294b62] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {guardando
                  ? "Guardando..."
                  : editandoId
                    ? "Actualizar planilla"
                    : "Registrar planilla"}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-sm md:p-6">
          <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#1b3445]">
                Historial de planillas
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Consulta y administra las planillas del periodo.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar empleado o CI..."
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
              />

              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
              >
                <option value="Todos">Todos los estados</option>
                <option value="Pendiente">Pendientes</option>
                <option value="Pagada">Pagadas</option>
              </select>
            </div>
          </div>

          {cargando ? (
            <p className="py-10 text-center text-sm text-gray-500">
              Cargando planillas...
            </p>
          ) : planillasFiltradas.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center">
              <p className="font-medium text-gray-600">
                No hay planillas registradas.
              </p>
              <p className="mt-1 text-sm text-gray-400">
                Registra una planilla para visualizarla en este historial.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                    <th className="px-4 py-3">Empleado</th>
                    <th className="px-4 py-3">CI</th>
                    <th className="px-4 py-3">Salario básico</th>
                    <th className="px-4 py-3">Bonos</th>
                    <th className="px-4 py-3">Descuentos</th>
                    <th className="px-4 py-3">Líquido pagable</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3 text-center">Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {planillasFiltradas.map((planilla) => (
                    <tr
                      key={planilla.id}
                      className="border-b border-gray-100 hover:bg-gray-50"
                    >
                      <td className="px-4 py-4">
                        <p className="font-semibold text-[#1b3445]">
                          {planilla.empleado.nombres}{" "}
                          {planilla.empleado.apellidos}
                        </p>
                        <p className="mt-1 text-xs text-gray-400">
                          {planilla.empleado.cargo}
                        </p>
                      </td>

                      <td className="px-4 py-4 text-gray-600">
                        {planilla.empleado.ci || "—"}
                      </td>

                      <td className="px-4 py-4">
                        Bs {moneda(planilla.salarioBasico)}
                      </td>

                      <td className="px-4 py-4 text-green-700">
                        Bs {moneda(planilla.bonos)}
                      </td>

                      <td className="px-4 py-4 text-red-600">
                        Bs {moneda(planilla.descuentos)}
                      </td>

                      <td className="px-4 py-4 font-bold text-[#1b3445]">
                        Bs {moneda(planilla.liquidoPagable)}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                            planilla.estado === "Pagada"
                              ? "bg-green-100 text-green-700"
                              : "bg-orange-100 text-orange-700"
                          }`}
                        >
                          {planilla.estado}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center justify-center gap-2">
                          {planilla.estado !== "Pagada" &&
                            planilla.fechaPago === null && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => editarPlanilla(planilla)}
                                  className="rounded-md border border-[#9b8350] px-3 py-1.5 text-xs font-medium text-[#806a3e] hover:bg-[#f8f5ed]"
                                >
                                  Editar
                                </button>

                                <button
                                  type="button"
                                  onClick={() => marcarComoPagada(planilla)}
                                  className="rounded-md bg-green-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-800"
                                >
                                  Pagar
                                </button>

                                <button
                                  type="button"
                                  onClick={() => eliminarPlanilla(planilla)}
                                  className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                                >
                                  Eliminar
                                </button>
                              </>
                            )}

                          {(planilla.estado === "Pagada" ||
                            planilla.fechaPago !== null) && (
                            <span className="text-xs text-gray-400">
                              Sin acciones
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="text-center text-xs text-gray-400">
          ÁNGELES S.R.L. · Administración de Recursos Humanos
        </p>
      </div>
    </main>
  );
}
