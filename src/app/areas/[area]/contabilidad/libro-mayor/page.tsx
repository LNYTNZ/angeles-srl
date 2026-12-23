
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Cuenta = {
  id: string;
  codigo: string;
  nombre: string;
  tipo: string;
  activa: boolean;
  aceptaMovimientos: boolean;
};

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
  detalles: Detalle[];
};

type Movimiento = {
  id: string;
  fecha: string;
  numero: string;
  tipo: string;
  concepto: string;
  descripcion: string;
  debe: number;
  haber: number;
};

function fechaLocal() {
  const fecha = new Date();
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function formatoMonto(valor: number) {
  return valor.toLocaleString("es-BO", {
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

export default function LibroMayorPage() {
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [comprobantes, setComprobantes] = useState<Comprobante[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const [cuentaSeleccionada, setCuentaSeleccionada] = useState("");
  const [fechaInicio, setFechaInicio] = useState(
    `${new Date().getFullYear()}-01-01`,
  );
  const [fechaFin, setFechaFin] = useState(fechaLocal());
  const [busqueda, setBusqueda] = useState("");

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const [respuestaCuentas, respuestaComprobantes] = await Promise.all([
        fetch("/api/contabilidad/plan-cuentas"),
        fetch("/api/contabilidad/comprobantes"),
      ]);

      if (!respuestaCuentas.ok || !respuestaComprobantes.ok) {
        throw new Error("No se pudieron cargar los datos del Libro mayor.");
      }

      const datosCuentas = await respuestaCuentas.json();
      const datosComprobantes = await respuestaComprobantes.json();

      setCuentas(Array.isArray(datosCuentas) ? datosCuentas : []);
      setComprobantes(
        Array.isArray(datosComprobantes) ? datosComprobantes : [],
      );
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

  const cuentasDisponibles = useMemo(
    () =>
      cuentas
        .filter((cuenta) => cuenta.activa && cuenta.aceptaMovimientos)
        .sort((a, b) => a.codigo.localeCompare(b.codigo)),
    [cuentas],
  );

  const cuentaActual = cuentas.find(
    (cuenta) => cuenta.id === cuentaSeleccionada,
  );

  const movimientosCuenta = useMemo(() => {
    if (!cuentaSeleccionada) return [];

    return comprobantes
      .filter((comprobante) => comprobante.estado === "Contabilizado")
      .flatMap((comprobante) =>
        comprobante.detalles
          .filter((detalle) => detalle.cuentaId === cuentaSeleccionada)
          .map((detalle) => ({
            id: detalle.id,
            fecha: comprobante.fecha,
            numero: comprobante.numero,
            tipo: comprobante.tipo,
            concepto: comprobante.concepto,
            descripcion: detalle.descripcion || "",
            debe: Number(detalle.debe || 0),
            haber: Number(detalle.haber || 0),
          })),
      )
      .sort((a, b) => {
        const comparacionFecha = a.fecha.localeCompare(b.fecha);

        return comparacionFecha !== 0
          ? comparacionFecha
          : a.numero.localeCompare(b.numero);
      });
  }, [comprobantes, cuentaSeleccionada]);

  const saldoInicial = useMemo(() => {
    if (!fechaInicio) return 0;

    return movimientosCuenta
      .filter((movimiento) => movimiento.fecha.slice(0, 10) < fechaInicio)
      .reduce(
        (saldo, movimiento) =>
          saldo + movimiento.debe - movimiento.haber,
        0,
      );
  }, [movimientosCuenta, fechaInicio]);

  const movimientosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return movimientosCuenta.filter((movimiento) => {
      const fecha = movimiento.fecha.slice(0, 10);

      if (fechaInicio && fecha < fechaInicio) return false;
      if (fechaFin && fecha > fechaFin) return false;

      if (
        termino &&
        !movimiento.numero.toLowerCase().includes(termino) &&
        !movimiento.concepto.toLowerCase().includes(termino) &&
        !movimiento.descripcion.toLowerCase().includes(termino)
      ) {
        return false;
      }

      return true;
    });
  }, [movimientosCuenta, fechaInicio, fechaFin, busqueda]);

  const totalDebe = movimientosFiltrados.reduce(
    (total, movimiento) => total + movimiento.debe,
    0,
  );

  const totalHaber = movimientosFiltrados.reduce(
    (total, movimiento) => total + movimiento.haber,
    0,
  );

  const saldoFinal = movimientosFiltrados.reduce(
    (saldo, movimiento) =>
      saldo + movimiento.debe - movimiento.haber,
    saldoInicial,
  );

  const saldoDeudor = Math.max(saldoFinal, 0);
  const saldoAcreedor = Math.max(-saldoFinal, 0);

  const movimientosConSaldo = useMemo(() => {
    let saldo = saldoInicial;

    return movimientosFiltrados.map((movimiento) => {
      saldo += movimiento.debe - movimiento.haber;

      return {
        ...movimiento,
        saldo,
      };
    });
  }, [movimientosFiltrados, saldoInicial]);

  function limpiarFiltros() {
    setFechaInicio("");
    setFechaFin("");
    setBusqueda("");
  }

  function exportarCSV() {
    if (!cuentaActual) return;

    const filas = [
      [
        "Fecha",
        "Comprobante",
        "Tipo",
        "Concepto",
        "Descripción",
        "Debe",
        "Haber",
        "Saldo",
      ],
      [
        "",
        "",
        "",
        "SALDO INICIAL",
        "",
        "",
        "",
        saldoInicial.toFixed(2),
      ],
      ...movimientosConSaldo.map((movimiento) => [
        formatoFecha(movimiento.fecha),
        movimiento.numero,
        movimiento.tipo,
        movimiento.concepto,
        movimiento.descripcion,
        movimiento.debe.toFixed(2),
        movimiento.haber.toFixed(2),
        movimiento.saldo.toFixed(2),
      ]),
      [
        "",
        "",
        "",
        "TOTALES DEL PERÍODO",
        "",
        totalDebe.toFixed(2),
        totalHaber.toFixed(2),
        saldoFinal.toFixed(2),
      ],
    ];

    const contenido = filas
      .map((fila) =>
        fila
          .map((valor) => `"${String(valor).replace(/"/g, '""')}"`)
          .join(";"),
      )
      .join("\r\n");

    const archivo = new Blob(["\uFEFF" + contenido], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement("a");

    enlace.href = url;
    enlace.download = `libro-mayor-${cuentaActual.codigo}.csv`;
    enlace.click();

    URL.revokeObjectURL(url);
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
              Libro mayor
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              Consulta individual de movimientos y saldos por cuenta contable.
            </p>
          </div>

          <button
            type="button"
            onClick={cargarDatos}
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

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-[#1b3445]">
            Selección de cuenta
          </h2>

          {cuentasDisponibles.length === 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <strong>No hay cuentas habilitadas para movimientos.</strong>
              <p className="mt-1">
                Para consultar el Libro mayor se necesitan cuentas activas que
                acepten movimientos. Las cuentas agrupadoras no se muestran
                como cuentas de registro.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Cuenta contable
                </label>

                <select
                  value={cuentaSeleccionada}
                  onChange={(e) => setCuentaSeleccionada(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Seleccionar cuenta</option>

                  {cuentasDisponibles.map((cuenta) => (
                    <option key={cuenta.id} value={cuenta.id}>
                      {cuenta.codigo} - {cuenta.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Clasificación
                </label>

                <input
                  readOnly
                  value={cuentaActual?.tipo || "Sin cuenta seleccionada"}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
                />
              </div>
            </div>
          )}
        </section>

        {cuentaActual && (
          <>
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-[#1b3445]">
                Filtros de consulta
              </h2>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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
                    Buscar movimiento
                  </label>

                  <input
                    type="search"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Comprobante o concepto..."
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

            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Saldo inicial
                </p>
                <p className="mt-2 text-xl font-bold text-[#1b3445]">
                  Bs {formatoMonto(saldoInicial)}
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

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Saldo final
                </p>
                <p className="mt-2 text-xl font-bold text-[#1b3445]">
                  Bs {formatoMonto(Math.abs(saldoFinal))}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {saldoFinal > 0
                    ? "Saldo deudor"
                    : saldoFinal < 0
                      ? "Saldo acreedor"
                      : "Saldo cero"}
                </p>
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-xl font-bold text-[#1b3445]">
                    Mayor de cuenta
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {cuentaActual.codigo} - {cuentaActual.nombre}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={exportarCSV}
                  className="rounded-lg bg-[#1b3445] px-4 py-2 text-sm font-semibold text-white hover:bg-[#294b62]"
                >
                  Exportar a CSV
                </button>
              </div>

              {cargando ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  Cargando movimientos...
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Fecha</th>
                        <th className="px-4 py-3">Comprobante</th>
                        <th className="px-4 py-3">Concepto</th>
                        <th className="px-4 py-3 text-right">Debe</th>
                        <th className="px-4 py-3 text-right">Haber</th>
                        <th className="px-4 py-3 text-right">Saldo</th>
                      </tr>
                    </thead>

                    <tbody>
                      <tr className="border-b border-slate-200 bg-amber-50">
                        <td
                          colSpan={5}
                          className="px-4 py-3 font-semibold text-[#806a3d]"
                        >
                          SALDO INICIAL DEL PERÍODO
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-[#806a3d]">
                          {formatoMonto(saldoInicial)}
                        </td>
                      </tr>

                      {movimientosConSaldo.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-4 py-12 text-center text-slate-500"
                          >
                            No existen movimientos para esta cuenta y período.
                          </td>
                        </tr>
                      ) : (
                        movimientosConSaldo.map((movimiento) => (
                          <tr
                            key={movimiento.id}
                            className="border-b border-slate-100 hover:bg-slate-50"
                          >
                            <td className="whitespace-nowrap px-4 py-3">
                              {formatoFecha(movimiento.fecha)}
                            </td>

                            <td className="px-4 py-3 font-semibold text-[#1b3445]">
                              {movimiento.numero}
                            </td>

                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-700">
                                {movimiento.concepto}
                              </p>
                              {movimiento.descripcion && (
                                <p className="mt-1 text-xs text-slate-400">
                                  {movimiento.descripcion}
                                </p>
                              )}
                            </td>

                            <td className="px-4 py-3 text-right tabular-nums">
                              {movimiento.debe > 0
                                ? formatoMonto(movimiento.debe)
                                : "—"}
                            </td>

                            <td className="px-4 py-3 text-right tabular-nums">
                              {movimiento.haber > 0
                                ? formatoMonto(movimiento.haber)
                                : "—"}
                            </td>

                            <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#1b3445]">
                              {formatoMonto(movimiento.saldo)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>

                    <tfoot className="bg-slate-50 font-bold text-[#1b3445]">
                      <tr>
                        <td colSpan={3} className="px-4 py-3">
                          TOTALES DEL PERÍODO
                        </td>
                        <td className="px-4 py-3 text-right">
                          {formatoMonto(totalDebe)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {formatoMonto(totalHaber)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {formatoMonto(saldoFinal)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-[#1b3445]">
                Resumen del saldo
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Saldo deudor
                  </p>
                  <p className="mt-2 text-xl font-bold text-[#1b3445]">
                    Bs {formatoMonto(saldoDeudor)}
                  </p>
                </div>

                <div className="rounded-lg bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Saldo acreedor
                  </p>
                  <p className="mt-2 text-xl font-bold text-[#1b3445]">
                    Bs {formatoMonto(saldoAcreedor)}
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        <p className="text-xs text-slate-400">
          El Libro mayor se alimenta exclusivamente de comprobantes
          contabilizados. El saldo se calcula como Debe menos Haber; la
          naturaleza contable de cada cuenta deberá considerarse al interpretar
          sus saldos.
        </p>
      </div>
    </main>
  );
}
