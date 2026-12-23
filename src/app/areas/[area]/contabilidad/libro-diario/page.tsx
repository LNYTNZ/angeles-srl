
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Detalle = {
  id: string;
  cuentaId: string;
  descripcion: string | null;
  debe: number | string;
  haber: number | string;
  cuenta: {
    id: string;
    codigo: string;
    nombre: string;
    tipo: string;
  };
};

type Comprobante = {
  id: string;
  numero: string;
  fecha: string;
  tipo: string;
  concepto: string;
  estado: string;
  totalDebe: number | string;
  totalHaber: number | string;
  observaciones?: string | null;
  detalles: Detalle[];
};

function fechaLocal() {
  const fecha = new Date();
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function formatoMonto(valor: number | string) {
  return Number(valor || 0).toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatoFecha(valor: string) {
  return new Date(valor).toLocaleDateString("es-BO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default function LibroDiarioPage() {
  const [comprobantes, setComprobantes] = useState<Comprobante[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const [fechaInicio, setFechaInicio] = useState(
    `${new Date().getFullYear()}-01-01`,
  );
  const [fechaFin, setFechaFin] = useState(fechaLocal());
  const [tipo, setTipo] = useState("Todos");
  const [busqueda, setBusqueda] = useState("");

  const cargarComprobantes = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const respuesta = await fetch("/api/contabilidad/comprobantes");

      if (!respuesta.ok) {
        throw new Error("No se pudo consultar el Libro diario.");
      }

      const datos = await respuesta.json();

      setComprobantes(Array.isArray(datos) ? datos : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar el Libro diario.",
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarComprobantes();
  }, [cargarComprobantes]);

  const comprobantesContabilizados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return comprobantes
      .filter((comprobante) => {
        if (comprobante.estado !== "Contabilizado") return false;

        const fecha = comprobante.fecha.slice(0, 10);

        if (fechaInicio && fecha < fechaInicio) return false;
        if (fechaFin && fecha > fechaFin) return false;

        if (tipo !== "Todos" && comprobante.tipo !== tipo) {
          return false;
        }

        if (
          termino &&
          !comprobante.numero.toLowerCase().includes(termino) &&
          !comprobante.concepto.toLowerCase().includes(termino) &&
          !comprobante.detalles.some(
            (detalle) =>
              detalle.cuenta.codigo.toLowerCase().includes(termino) ||
              detalle.cuenta.nombre.toLowerCase().includes(termino),
          )
        ) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        const comparacionFecha = a.fecha.localeCompare(b.fecha);

        return comparacionFecha !== 0
          ? comparacionFecha
          : a.numero.localeCompare(b.numero);
      });
  }, [comprobantes, fechaInicio, fechaFin, tipo, busqueda]);

  const movimientos = useMemo(
    () =>
      comprobantesContabilizados.flatMap((comprobante) =>
        comprobante.detalles.map((detalle) => ({
          ...detalle,
          fecha: comprobante.fecha,
          numero: comprobante.numero,
          concepto: comprobante.concepto,
          tipo: comprobante.tipo,
          comprobanteId: comprobante.id,
        })),
      ),
    [comprobantesContabilizados],
  );

  const totalDebe = movimientos.reduce(
    (total, movimiento) => total + Number(movimiento.debe || 0),
    0,
  );

  const totalHaber = movimientos.reduce(
    (total, movimiento) => total + Number(movimiento.haber || 0),
    0,
  );

  const diferencia = Number((totalDebe - totalHaber).toFixed(2));

  const cantidadComprobantes = comprobantesContabilizados.length;
  const cantidadMovimientos = movimientos.length;

  function limpiarFiltros() {
    setFechaInicio("");
    setFechaFin("");
    setTipo("Todos");
    setBusqueda("");
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#9b8350]">
              ÁNGELES S.R.L. / Administración y Finanzas
            </p>

            <h1 className="mt-1 text-3xl font-bold text-[#1b3445]">
              Libro diario
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              Registro cronológico de los movimientos contables contabilizados.
            </p>
          </div>

          <button
            type="button"
            onClick={cargarComprobantes}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#1b3445] hover:bg-slate-50"
          >
            Actualizar información
          </button>
        </header>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Comprobantes
            </p>
            <p className="mt-2 text-2xl font-bold text-[#1b3445]">
              {cantidadComprobantes}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Movimientos
            </p>
            <p className="mt-2 text-2xl font-bold text-[#1b3445]">
              {cantidadMovimientos}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Total Debe
            </p>
            <p className="mt-2 text-xl font-bold text-[#1b3445]">
              Bs {formatoMonto(totalDebe)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Total Haber
            </p>
            <p className="mt-2 text-xl font-bold text-[#1b3445]">
              Bs {formatoMonto(totalHaber)}
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-[#1b3445]">
            Filtros de consulta
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">
                Desde
              </label>
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">
                Hasta
              </label>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">
                Tipo de comprobante
              </label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Todos">Todos los tipos</option>
                <option value="Ingreso">Ingreso</option>
                <option value="Egreso">Egreso</option>
                <option value="Traspaso">Traspaso</option>
                <option value="Ajuste">Ajuste</option>
                <option value="Apertura">Apertura</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">
                Buscar
              </label>
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="N.º, concepto o cuenta..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={limpiarFiltros}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Limpiar filtros
            </button>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-2 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-[#1b3445]">
                Registro cronológico
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Solo se muestran comprobantes contabilizados.
              </p>
            </div>

            <span className="text-sm text-slate-500">
              {cantidadComprobantes} comprobantes
            </span>
          </div>

          {cargando ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Cargando Libro diario...
            </p>
          ) : comprobantesContabilizados.length === 0 ? (
            <div className="px-5 py-14 text-center">
              <p className="font-semibold text-slate-600">
                No existen movimientos contabilizados.
              </p>
              <p className="mt-2 text-sm text-slate-400">
                Los comprobantes aparecerán aquí una vez que sean contabilizados.
                Los borradores no forman parte del Libro diario.
              </p>
            </div>
          ) : (
            <div className="space-y-6 p-5">
              {comprobantesContabilizados.map((comprobante) => (
                <article
                  key={comprobante.id}
                  className="overflow-hidden rounded-lg border border-slate-200"
                >
                  <div className="flex flex-col justify-between gap-3 bg-slate-50 p-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="font-bold text-[#1b3445]">
                        {comprobante.numero}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {comprobante.concepto}
                      </p>
                    </div>

                    <div className="text-sm sm:text-right">
                      <p className="font-semibold text-slate-700">
                        {formatoFecha(comprobante.fecha)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {comprobante.tipo} · Contabilizado
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] text-left text-sm">
                      <thead className="bg-white text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Código</th>
                          <th className="px-4 py-3">Cuenta contable</th>
                          <th className="px-4 py-3">Descripción</th>
                          <th className="px-4 py-3 text-right">Debe (Bs)</th>
                          <th className="px-4 py-3 text-right">Haber (Bs)</th>
                        </tr>
                      </thead>

                      <tbody>
                        {comprobante.detalles.map((detalle) => (
                          <tr
                            key={detalle.id}
                            className="border-t border-slate-100"
                          >
                            <td className="px-4 py-3 font-semibold text-[#1b3445]">
                              {detalle.cuenta.codigo}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {detalle.cuenta.nombre}
                            </td>
                            <td className="px-4 py-3 text-slate-500">
                              {detalle.descripcion || "—"}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              {Number(detalle.debe) > 0
                                ? formatoMonto(detalle.debe)
                                : "—"}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              {Number(detalle.haber) > 0
                                ? formatoMonto(detalle.haber)
                                : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>

                      <tfoot className="border-t border-slate-200 bg-slate-50 font-bold text-[#1b3445]">
                        <tr>
                          <td colSpan={3} className="px-4 py-3">
                            TOTAL DEL COMPROBANTE
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatoMonto(comprobante.totalDebe)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatoMonto(comprobante.totalHaber)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="border-t border-slate-200 bg-slate-50 p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-bold text-[#1b3445]">
                  TOTALES DEL PERÍODO
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Suma de los movimientos mostrados según los filtros aplicados.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-6 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Debe</p>
                  <p className="font-bold text-[#1b3445]">
                    Bs {formatoMonto(totalDebe)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Haber</p>
                  <p className="font-bold text-[#1b3445]">
                    Bs {formatoMonto(totalHaber)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-slate-200 pt-3">
              <p
                className={`text-sm font-semibold ${
                  Math.abs(diferencia) < 0.001
                    ? "text-green-700"
                    : "text-red-600"
                }`}
              >
                Diferencia entre Debe y Haber: Bs{" "}
                {formatoMonto(Math.abs(diferencia))}
                {" · "}
                {Math.abs(diferencia) < 0.001
                  ? "Totales equilibrados"
                  : "Revisar los movimientos"}
              </p>
            </div>
          </div>
        </section>

        <p className="text-xs text-slate-400">
          El Libro diario es una consulta de los comprobantes contabilizados.
          Los cambios deben realizarse desde el módulo de Comprobantes contables,
          respetando el control de los asientos.
        </p>
      </div>
    </main>
  );
}
