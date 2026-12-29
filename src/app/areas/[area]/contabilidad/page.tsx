
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Cuenta = {
  id: string;
  codigo: string;
  nombre: string;
  tipo: string;
  nivel: number;
  descripcion: string | null;
  aceptaMovimientos: boolean;
  activa: boolean;
  cuentaPadreId: string | null;
  cuentaPadre?: { id: string; codigo: string; nombre: string } | null;
  subcuentas?: { id: string; codigo: string; nombre: string; activa: boolean }[];
};

const TIPOS = ["Activo", "Pasivo", "Patrimonio", "Ingreso", "Gasto"];

const inicial = {
  codigo: "",
  nombre: "",
  tipo: "Activo",
  descripcion: "",
  cuentaPadreId: "",
  aceptaMovimientos: true,
};

export default function PlanCuentasPage() {
  const params = useParams<{ area: string }>();
  const rutaBase = `/areas/${params.area}/contabilidad`;

  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("Todos");
  const [filtroEstado, setFiltroEstado] = useState("Activas");
  const [formulario, setFormulario] = useState(inicial);
  const [editando, setEditando] = useState<string | null>(null);

  const cargarCuentas = useCallback(async () => {
    try {
      setCargando(true);
      setError("");

      const respuesta = await fetch("/api/contabilidad/plan-cuentas");
      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudieron cargar las cuentas.");
      }

      setCuentas(Array.isArray(datos) ? datos : datos.cuentas || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al cargar las cuentas.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarCuentas();
  }, [cargarCuentas]);

  const cuentasPadreDisponibles = useMemo(
    () =>
      cuentas.filter(
        (cuenta) =>
          cuenta.activa &&
          !cuenta.aceptaMovimientos &&
          (!editando || cuenta.id !== editando),
      ),
    [cuentas, editando],
  );

  const cuentasFiltradas = useMemo(() => {
    return cuentas
      .filter((cuenta) => {
        const coincideBusqueda =
          cuenta.codigo.toLowerCase().includes(busqueda.toLowerCase()) ||
          cuenta.nombre.toLowerCase().includes(busqueda.toLowerCase());

        const coincideTipo =
          filtroTipo === "Todos" || cuenta.tipo === filtroTipo;

        const coincideEstado =
          filtroEstado === "Todos" ||
          (filtroEstado === "Activas" ? cuenta.activa : !cuenta.activa);

        return coincideBusqueda && coincideTipo && coincideEstado;
      })
      .sort((a, b) =>
        a.codigo.localeCompare(b.codigo, undefined, { numeric: true }),
      );
  }, [cuentas, busqueda, filtroTipo, filtroEstado]);

  function actualizarCampo(campo: string, valor: string | boolean) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
  }

  function limpiarFormulario() {
    setFormulario(inicial);
    setEditando(null);
    setError("");
  }

  async function guardarCuenta(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch("/api/contabilidad/plan-cuentas", {
        method: editando ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editando
            ? {
                id: editando,
                nombre: formulario.nombre,
                descripcion: formulario.descripcion,
                aceptaMovimientos: formulario.aceptaMovimientos,
              }
            : {
                ...formulario,
                cuentaPadreId: formulario.cuentaPadreId || null,
              },
        ),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo guardar la cuenta.");
      }

      setMensaje(
        editando
          ? "Cuenta actualizada correctamente."
          : "Cuenta registrada correctamente.",
      );
      limpiarFormulario();
      await cargarCuentas();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ocurrió un error.");
    } finally {
      setGuardando(false);
    }
  }

  function prepararEdicion(cuenta: Cuenta) {
    setEditando(cuenta.id);
    setFormulario({
      codigo: cuenta.codigo,
      nombre: cuenta.nombre,
      tipo: cuenta.tipo,
      descripcion: cuenta.descripcion || "",
      cuentaPadreId: cuenta.cuentaPadreId || "",
      aceptaMovimientos: cuenta.aceptaMovimientos,
    });
    setMensaje("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function cambiarEstado(cuenta: Cuenta) {
    const accion = cuenta.activa ? "desactivar" : "activar";

    if (
      !confirm(
        `¿Deseas ${accion} la cuenta ${cuenta.codigo} - ${cuenta.nombre}?`,
      )
    ) {
      return;
    }

    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch("/api/contabilidad/plan-cuentas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: cuenta.id, activa: !cuenta.activa }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo cambiar el estado.");
      }

      setMensaje(
        `Cuenta ${accion === "activar" ? "activada" : "desactivada"} correctamente.`,
      );
      await cargarCuentas();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ocurrió un error.");
    }
  }

  const totalActivas = cuentas.filter((c) => c.activa).length;
  const totalInactivas = cuentas.filter((c) => !c.activa).length;

  const modulos = [
    { nombre: "Plan de cuentas", ruta: "", actual: true },
    { nombre: "Comprobantes contables", ruta: "/comprobantes" },
    { nombre: "Libro diario", ruta: "/libro-diario" },
    { nombre: "Libro mayor", ruta: "/libro-mayor" },
    { nombre: "Balance de comprobación", ruta: "/balance-comprobacion" },
    { nombre: "Documentación contable", ruta: "/documentacion" },
    { nombre: "Configuración contable", ruta: "/configuracion" },
  ];

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#9b8350]">
              Administración y Finanzas
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[#1b3445]">
              Plan de cuentas
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Organización y administración de las cuentas contables de ÁNGELES S.R.L.
            </p>
          </div>

          <button
            onClick={limpiarFormulario}
            className="rounded-lg bg-[#1b3445] px-5 py-3 text-sm font-semibold text-white hover:bg-[#294b60]"
          >
            + Nueva cuenta
          </button>
        </div>

        <nav className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#9b8350]">
              Módulos de Contabilidad
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Selecciona el módulo que deseas consultar.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {modulos.map((modulo) => (
              <Link
                key={modulo.nombre}
                href={`${rutaBase}${modulo.ruta}`}
                className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                  modulo.actual
                    ? "bg-[#1b3445] text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:border-[#1b3445] hover:bg-slate-50"
                }`}
              >
                {modulo.nombre}
              </Link>
            ))}
          </div>
        </nav>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Total de cuentas</p>
            <p className="mt-2 text-3xl font-bold text-[#1b3445]">
              {cuentas.length}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Cuentas activas</p>
            <p className="mt-2 text-3xl font-bold text-emerald-700">
              {totalActivas}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Cuentas inactivas</p>
            <p className="mt-2 text-3xl font-bold text-slate-500">
              {totalInactivas}
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {mensaje && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            {mensaje}
          </div>
        )}

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#1b3445]">
                {editando ? "Editar cuenta contable" : "Registrar cuenta contable"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Los campos marcados son obligatorios.
              </p>
            </div>

            {editando && (
              <button
                onClick={limpiarFormulario}
                className="text-sm font-semibold text-red-600"
              >
                Cancelar edición
              </button>
            )}
          </div>

          <form
            onSubmit={guardarCuenta}
            className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
          >
            {!editando && (
              <>
                <label className="text-sm font-medium text-slate-700">
                  Código *
                  <input
                    required
                    value={formulario.codigo}
                    onChange={(e) => actualizarCampo("codigo", e.target.value)}
                    placeholder="Ej. 1.1.01"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#9b8350]"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Tipo de cuenta *
                  <select
                    value={formulario.tipo}
                    onChange={(e) => {
                      actualizarCampo("tipo", e.target.value);
                      actualizarCampo("cuentaPadreId", "");
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
                  >
                    {TIPOS.map((tipo) => (
                      <option key={tipo}>{tipo}</option>
                    ))}
                  </select>
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Cuenta principal
                  <select
                    value={formulario.cuentaPadreId}
                    onChange={(e) =>
                      actualizarCampo("cuentaPadreId", e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
                  >
                    <option value="">Sin cuenta principal</option>
                    {cuentasPadreDisponibles
                      .filter((c) => c.tipo === formulario.tipo)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.codigo} - {c.nombre}
                        </option>
                      ))}
                  </select>
                </label>
              </>
            )}

            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Nombre de la cuenta *
              <input
                required
                value={formulario.nombre}
                onChange={(e) => actualizarCampo("nombre", e.target.value)}
                placeholder="Nombre de la cuenta contable"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-[#9b8350]"
              />
            </label>

            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Descripción
              <input
                value={formulario.descripcion}
                onChange={(e) =>
                  actualizarCampo("descripcion", e.target.value)
                }
                placeholder="Descripción o finalidad de la cuenta"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              />
            </label>

            <label className="flex items-center gap-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={formulario.aceptaMovimientos}
                onChange={(e) =>
                  actualizarCampo("aceptaMovimientos", e.target.checked)
                }
                className="h-4 w-4 accent-[#1b3445]"
              />
              <span>
                <strong>Cuenta de movimiento</strong>
                <span className="block text-xs text-slate-500">
                  Puede recibir registros contables.
                </span>
              </span>
            </label>

            <div className="flex items-end gap-2 md:col-span-2 lg:col-span-3">
              <button
                type="submit"
                disabled={guardando}
                className="rounded-lg bg-[#1b3445] px-6 py-3 text-sm font-semibold text-white hover:bg-[#294b60] disabled:opacity-50"
              >
                {guardando
                  ? "Guardando..."
                  : editando
                    ? "Guardar cambios"
                    : "Registrar cuenta"}
              </button>

              <button
                type="button"
                onClick={limpiarFormulario}
                className="rounded-lg border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Limpiar
              </button>
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-lg font-bold text-[#1b3445]">
              Cuentas registradas
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Consulta, busca y administra las cuentas contables.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por código o nombre..."
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />

              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
              >
                <option>Todos</option>
                {TIPOS.map((tipo) => (
                  <option key={tipo}>{tipo}</option>
                ))}
              </select>

              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
              >
                <option>Activas</option>
                <option>Inactivas</option>
                <option>Todos</option>
              </select>
            </div>
          </div>

          {cargando ? (
            <p className="p-8 text-center text-sm text-slate-500">
              Cargando cuentas...
            </p>
          ) : cuentasFiltradas.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-semibold text-slate-600">
                No hay cuentas para mostrar.
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Registra una cuenta o modifica los filtros de búsqueda.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-[#1b3445] text-white">
                  <tr>
                    <th className="px-4 py-3">Código</th>
                    <th className="px-4 py-3">Nombre</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Nivel</th>
                    <th className="px-4 py-3">Movimiento</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {cuentasFiltradas.map((cuenta) => (
                    <tr
                      key={cuenta.id}
                      className="border-b border-slate-100 hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 font-semibold text-[#1b3445]">
                        {cuenta.codigo}
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">
                          {cuenta.nombre}
                        </div>
                        {cuenta.cuentaPadre && (
                          <div className="mt-1 text-xs text-slate-400">
                            Depende de: {cuenta.cuentaPadre.codigo} -{" "}
                            {cuenta.cuentaPadre.nombre}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3">{cuenta.tipo}</td>
                      <td className="px-4 py-3">{cuenta.nivel}</td>
                      <td className="px-4 py-3">
                        {cuenta.aceptaMovimientos ? "Sí" : "No"}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            cuenta.activa
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {cuenta.activa ? "Activa" : "Inactiva"}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex gap-3">
                          <button
                            onClick={() => prepararEdicion(cuenta)}
                            className="font-semibold text-blue-700 hover:underline"
                          >
                            Editar
                          </button>

                          <button
                            onClick={() => cambiarEstado(cuenta)}
                            className="font-semibold text-amber-700 hover:underline"
                          >
                            {cuenta.activa ? "Desactivar" : "Activar"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="text-xs text-slate-400">
          ÁNGELES S.R.L. · Módulo de Contabilidad · Plan de cuentas
        </p>
      </div>
    </main>
  );
}
