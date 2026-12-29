
"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type EstadoGarrafas = "Llenas" | "Vacias" | "Observadas";

type Inventario = {
  id: string;
  llenas: number;
  vacias: number;
  observadas: number;
  updatedAt: string;
};

type Movimiento = {
  id: string;
  tipoMovimiento: string;
  estadoOrigen: string | null;
  estadoDestino: string | null;
  cantidad: number;
  fecha: string;
  responsable: string;
  referencia: string | null;
  observaciones: string | null;
  activo?: {
    nombre: string;
    placa: string | null;
  } | null;
};

type RespuestaInventario = {
  inventario: Inventario;
  movimientos: Movimiento[];
};

const TIPOS_MOVIMIENTO = [
  "Abastecimiento",
  "Intercambio",
  "Venta",
  "Devolucion",
  "Ajuste",
  "Ingreso",
  "Salida",
];

function fechaLocal() {
  const fecha = new Date();
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");

  return `${anio}-${mes}-${dia}`;
}

function formatoFecha(fecha: string) {
  return new Date(fecha).toLocaleDateString("es-BO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default function InventariosPage() {
  const [inventario, setInventario] = useState<Inventario | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const [tipoMovimiento, setTipoMovimiento] = useState("Abastecimiento");
  const [cantidad, setCantidad] = useState("");
  const [fecha, setFecha] = useState(fechaLocal());
  const [responsable, setResponsable] = useState("");
  const [referencia, setReferencia] = useState("");
  const [observaciones, setObservaciones] = useState("");

  const [estadoManual, setEstadoManual] =
    useState<EstadoGarrafas>("Llenas");

  const [modoAjuste, setModoAjuste] = useState<"Ingreso" | "Salida">(
    "Ingreso"
  );

  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const parametros = new URLSearchParams();

      if (busqueda.trim()) {
        parametros.set("busqueda", busqueda.trim());
      }

      if (filtroTipo) {
        parametros.set("tipoMovimiento", filtroTipo);
      }

      const respuesta = await fetch(
        `/api/operaciones-logistica/inventarios?${parametros.toString()}`,
        { cache: "no-store" }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo cargar el inventario.");
      }

      const resultado = datos as RespuestaInventario;

      setInventario(resultado.inventario);
      setMovimientos(resultado.movimientos || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al consultar el inventario."
      );
    } finally {
      setCargando(false);
    }
  }, [busqueda, filtroTipo]);

  useEffect(() => {
    void cargarDatos();
  }, [cargarDatos]);

  function obtenerEstados() {
    switch (tipoMovimiento) {
      case "Abastecimiento":
        return {
          origen: "Vacias",
          destino: "Llenas",
        };

      case "Intercambio":
        return {
          origen: "Llenas",
          destino: "Vacias",
        };

      case "Venta":
        return {
          origen: "Llenas",
          destino: null,
        };

      case "Devolucion":
        return {
          origen: null,
          destino: "Vacias",
        };

      case "Ingreso":
        return {
          origen: null,
          destino: estadoManual,
        };

      case "Salida":
        return {
          origen: estadoManual,
          destino: null,
        };

      case "Ajuste":
        return modoAjuste === "Ingreso"
          ? {
              origen: null,
              destino: estadoManual,
            }
          : {
              origen: estadoManual,
              destino: null,
            };

      default:
        return {
          origen: null,
          destino: null,
        };
    }
  }

  async function registrarMovimiento(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    setError("");
    setMensaje("");

    const cantidadNumero = Number(cantidad);

    if (!Number.isInteger(cantidadNumero) || cantidadNumero <= 0) {
      setError("La cantidad debe ser un número entero mayor que cero.");
      return;
    }

    if (!responsable.trim()) {
      setError("Debe indicar al responsable del movimiento.");
      return;
    }

    const estados = obtenerEstados();

    const datos = {
      tipoMovimiento,
      estadoOrigen: estados.origen,
      estadoDestino: estados.destino,
      cantidad: cantidadNumero,
      fecha: new Date(`${fecha}T12:00:00`).toISOString(),
      responsable: responsable.trim(),
      referencia: referencia.trim() || null,
      observaciones: observaciones.trim() || null,
    };

    setGuardando(true);

    try {
      const respuesta = await fetch(
        "/api/operaciones-logistica/inventarios",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(datos),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo registrar el movimiento."
        );
      }

      setMensaje("Movimiento registrado correctamente.");
      setCantidad("");
      setResponsable("");
      setReferencia("");
      setObservaciones("");
      setFecha(fechaLocal());

      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al registrar el movimiento."
      );
    } finally {
      setGuardando(false);
    }
  }

  const total =
    (inventario?.llenas || 0) +
    (inventario?.vacias || 0) +
    (inventario?.observadas || 0);

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* ENCABEZADO */}

        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-amber-700">
              Operaciones y Logística
            </p>

            <h1 className="mt-1 text-3xl font-bold text-slate-900">
              Inventario de garrafas
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Control centralizado de garrafas de GLP de 10 kg.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void cargarDatos()}
            disabled={cargando}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
          >
            {cargando ? "Actualizando..." : "Actualizar inventario"}
          </button>
        </div>

        {/* MENSAJES */}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {mensaje && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            {mensaje}
          </div>
        )}

        {/* EXISTENCIAS */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Total de garrafas
            </p>

            <p className="mt-3 text-3xl font-bold text-slate-900">
              {cargando ? "..." : total.toLocaleString("es-BO")}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Existencias centrales
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-emerald-700">
              Garrafas llenas
            </p>

            <p className="mt-3 text-3xl font-bold text-emerald-700">
              {cargando ? "..." : inventario?.llenas ?? 0}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Disponibles para distribución
            </p>
          </div>

          <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-sky-700">
              Garrafas vacías
            </p>

            <p className="mt-3 text-3xl font-bold text-sky-700">
              {cargando ? "..." : inventario?.vacias ?? 0}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Pendientes de abastecimiento
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-amber-700">
              Dañadas u observadas
            </p>

            <p className="mt-3 text-3xl font-bold text-amber-700">
              {cargando ? "..." : inventario?.observadas ?? 0}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Fuera de disponibilidad comercial
            </p>
          </div>

        </div>

        {/* REGISTRO DE MOVIMIENTOS */}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-900">
              Registrar movimiento
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Registra las operaciones físicas de las garrafas.
            </p>
          </div>

          <form onSubmit={registrarMovimiento} className="space-y-5">

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Tipo de movimiento *
                </label>

                <select
                  value={tipoMovimiento}
                  onChange={(e) => setTipoMovimiento(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                >
                  <option value="Abastecimiento">
                    Abastecimiento YPFB
                  </option>
                  <option value="Intercambio">
                    Intercambio con cliente
                  </option>
                  <option value="Venta">
                    Venta sin intercambio
                  </option>
                  <option value="Devolucion">
                    Devolución de garrafas
                  </option>
                  <option value="Ingreso">
                    Ingreso de garrafas
                  </option>
                  <option value="Salida">
                    Salida de garrafas
                  </option>
                  <option value="Ajuste">
                    Ajuste de inventario
                  </option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Cantidad de garrafas *
                </label>

                <input
                  type="number"
                  min="1"
                  max="100000"
                  step="1"
                  required
                  value={cantidad}
                  onChange={(e) => setCantidad(e.target.value)}
                  placeholder="Ej. 50"
                  className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Fecha del movimiento *
                </label>

                <input
                  type="date"
                  required
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                />
              </div>

            </div>

            {/* DETALLE DE ESTADOS */}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="mb-3 text-sm font-semibold text-slate-700">
                Efecto sobre las existencias
              </p>

              {tipoMovimiento === "Abastecimiento" && (
                <p className="text-sm text-slate-700">
                  <span className="font-semibold text-sky-700">
                    Vacías (-)
                  </span>
                  {" → "}
                  <span className="font-semibold text-emerald-700">
                    Llenas (+)
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    Recepción de GLP desde YPFB.
                  </span>
                </p>
              )}

              {tipoMovimiento === "Intercambio" && (
                <p className="text-sm text-slate-700">
                  <span className="font-semibold text-emerald-700">
                    Llenas (-)
                  </span>
                  {" → "}
                  <span className="font-semibold text-sky-700">
                    Vacías (+)
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    Entrega de llena y recepción de vacía.
                  </span>
                </p>
              )}

              {tipoMovimiento === "Venta" && (
                <p className="text-sm text-slate-700">
                  <span className="font-semibold text-emerald-700">
                    Llenas (-)
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    Venta sin recibir garrafa vacía.
                  </span>
                </p>
              )}

              {tipoMovimiento === "Devolucion" && (
                <p className="text-sm text-slate-700">
                  <span className="font-semibold text-sky-700">
                    Vacías (+)
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    Registro de devolución al inventario.
                  </span>
                </p>
              )}

              {(tipoMovimiento === "Ingreso" ||
                tipoMovimiento === "Salida" ||
                tipoMovimiento === "Ajuste") && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                  {tipoMovimiento === "Ajuste" && (
                    <div>
                      <label className="mb-2 block text-xs font-semibold text-slate-600">
                        Tipo de ajuste
                      </label>

                      <select
                        value={modoAjuste}
                        onChange={(e) =>
                          setModoAjuste(
                            e.target.value as "Ingreso" | "Salida"
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
                      >
                        <option value="Ingreso">
                          Aumentar existencias
                        </option>
                        <option value="Salida">
                          Disminuir existencias
                        </option>
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-600">
                      Estado de las garrafas
                    </label>

                    <select
                      value={estadoManual}
                      onChange={(e) =>
                        setEstadoManual(e.target.value as EstadoGarrafas)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="Llenas">Llenas</option>
                      <option value="Vacias">Vacías</option>
                      <option value="Observadas">Dañadas u observadas</option>
                    </select>
                  </div>

                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Responsable *
                </label>

                <input
                  type="text"
                  required
                  maxLength={150}
                  value={responsable}
                  onChange={(e) => setResponsable(e.target.value)}
                  placeholder="Nombre del responsable"
                  className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Documento o referencia
                </label>

                <input
                  type="text"
                  maxLength={150}
                  value={referencia}
                  onChange={(e) => setReferencia(e.target.value)}
                  placeholder="Ej. Comprobante YPFB, nota de entrega..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-amber-500"
                />
              </div>

            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Observaciones
              </label>

              <textarea
                rows={3}
                maxLength={2000}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Detalles adicionales del movimiento..."
                className="w-full resize-y rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={guardando}
                className="rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {guardando
                  ? "Registrando..."
                  : "Registrar movimiento"}
              </button>
            </div>

          </form>
        </div>

        {/* HISTORIAL */}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">

          <div className="mb-5">
            <h2 className="text-xl font-bold text-slate-900">
              Historial de movimientos
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Registro cronológico de las operaciones del inventario.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void cargarDatos();
            }}
            className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-3"
          >

            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar responsable o referencia..."
              className="rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-amber-500"
            />

            <select
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-amber-500"
            >
              <option value="">Todos los movimientos</option>

              {TIPOS_MOVIMIENTO.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-200"
            >
              Buscar movimientos
            </button>

          </form>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">

              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Movimiento</th>
                  <th className="px-4 py-3">Origen</th>
                  <th className="px-4 py-3">Destino</th>
                  <th className="px-4 py-3">Cantidad</th>
                  <th className="px-4 py-3">Responsable</th>
                  <th className="px-4 py-3">Referencia</th>
                </tr>
              </thead>

              <tbody>
                {cargando ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      Cargando movimientos...
                    </td>
                  </tr>
                ) : movimientos.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      No existen movimientos registrados.
                    </td>
                  </tr>
                ) : (
                  movimientos.map((movimiento) => (
                    <tr
                      key={movimiento.id}
                      className="border-b border-slate-100 transition hover:bg-slate-50"
                    >
                      <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                        {formatoFecha(movimiento.fecha)}
                      </td>

                      <td className="px-4 py-4 font-semibold text-slate-800">
                        {movimiento.tipoMovimiento}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {movimiento.estadoOrigen || "—"}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {movimiento.estadoDestino || "—"}
                      </td>

                      <td className="px-4 py-4 font-bold text-slate-900">
                        {movimiento.cantidad}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {movimiento.responsable}
                      </td>

                      <td className="px-4 py-4 text-slate-500">
                        {movimiento.referencia || "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>

            </table>
          </div>

          <div className="mt-4 text-xs text-slate-400">
            Los movimientos registrados se conservan como historial de auditoría.
          </div>

        </div>

      </div>
    </div>
  );
}
