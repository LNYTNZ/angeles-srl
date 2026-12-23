
"use client";

import { useEffect, useMemo, useState } from "react";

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
  debe: number | string;
  haber: number | string;
  cuenta?: {
    id: string;
    codigo: string;
    nombre: string;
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

type FilaBalance = {
  cuenta: Cuenta;
  debe: number;
  haber: number;
  saldoDeudor: number;
  saldoAcreedor: number;
};

const dinero = (valor: number) =>
  valor.toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const fechaLocal = (fecha: Date) => {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
};

const inicioMes = () => {
  const fecha = new Date();
  return fechaLocal(new Date(fecha.getFullYear(), fecha.getMonth(), 1));
};

const finMes = () => fechaLocal(new Date());

export default function BalanceComprobacionPage() {
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [comprobantes, setComprobantes] = useState<Comprobante[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [desde, setDesde] = useState(inicioMes);
  const [hasta, setHasta] = useState(finMes);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    const cargarDatos = async () => {
      try {
        setCargando(true);
        setError("");

        const [respuestaCuentas, respuestaComprobantes] = await Promise.all([
          fetch("/api/contabilidad/plan-cuentas"),
          fetch("/api/contabilidad/comprobantes"),
        ]);

        if (!respuestaCuentas.ok || !respuestaComprobantes.ok) {
          throw new Error("No se pudieron obtener los datos contables.");
        }

        const datosCuentas = await respuestaCuentas.json();
        const datosComprobantes = await respuestaComprobantes.json();

        setCuentas(Array.isArray(datosCuentas) ? datosCuentas : []);
        setComprobantes(
          Array.isArray(datosComprobantes) ? datosComprobantes : []
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error al cargar el balance."
        );
      } finally {
        setCargando(false);
      }
    };

    cargarDatos();
  }, []);

  const cuentasMovimiento = useMemo(
    () =>
      cuentas.filter(
        (cuenta) => cuenta.activa && cuenta.aceptaMovimientos
      ),
    [cuentas]
  );

  const comprobantesPeriodo = useMemo(() => {
    return comprobantes.filter((comprobante) => {
      if (comprobante.estado !== "Contabilizado") return false;

      const fecha = comprobante.fecha.slice(0, 10);

      return fecha >= desde && fecha <= hasta;
    });
  }, [comprobantes, desde, hasta]);

  const filas = useMemo<FilaBalance[]>(() => {
    const acumulados = new Map<
      string,
      { debe: number; haber: number }
    >();

    for (const comprobante of comprobantesPeriodo) {
      for (const detalle of comprobante.detalles ?? []) {
        const actual = acumulados.get(detalle.cuentaId) ?? {
          debe: 0,
          haber: 0,
        };

        actual.debe += Number(detalle.debe || 0);
        actual.haber += Number(detalle.haber || 0);

        acumulados.set(detalle.cuentaId, actual);
      }
    }

    return cuentasMovimiento
      .map((cuenta) => {
        const acumulado = acumulados.get(cuenta.id) ?? {
          debe: 0,
          haber: 0,
        };

        const diferencia = Number(
          (acumulado.debe - acumulado.haber).toFixed(2)
        );

        return {
          cuenta,
          debe: Number(acumulado.debe.toFixed(2)),
          haber: Number(acumulado.haber.toFixed(2)),
          saldoDeudor: Math.max(diferencia, 0),
          saldoAcreedor: Math.max(-diferencia, 0),
        };
      })
      .sort((a, b) =>
        a.cuenta.codigo.localeCompare(b.cuenta.codigo, "es", {
          numeric: true,
        })
      );
  }, [cuentasMovimiento, comprobantesPeriodo]);

  const filasFiltradas = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    if (!termino) return filas;

    return filas.filter(
      (fila) =>
        fila.cuenta.codigo.toLowerCase().includes(termino) ||
        fila.cuenta.nombre.toLowerCase().includes(termino)
    );
  }, [filas, busqueda]);

  const totales = useMemo(
    () =>
      filas.reduce(
        (total, fila) => ({
          debe: total.debe + fila.debe,
          haber: total.haber + fila.haber,
          saldoDeudor: total.saldoDeudor + fila.saldoDeudor,
          saldoAcreedor: total.saldoAcreedor + fila.saldoAcreedor,
        }),
        {
          debe: 0,
          haber: 0,
          saldoDeudor: 0,
          saldoAcreedor: 0,
        }
      ),
    [filas]
  );

  const diferenciaSumas = Number(
    (totales.debe - totales.haber).toFixed(2)
  );

  const diferenciaSaldos = Number(
    (totales.saldoDeudor - totales.saldoAcreedor).toFixed(2)
  );

  const exportarCSV = () => {
    const encabezado = [
      "Código",
      "Cuenta",
      "Sumas Debe",
      "Sumas Haber",
      "Saldo Deudor",
      "Saldo Acreedor",
    ];

    const registros = filasFiltradas.map((fila) => [
      fila.cuenta.codigo,
      fila.cuenta.nombre,
      fila.debe.toFixed(2),
      fila.haber.toFixed(2),
      fila.saldoDeudor.toFixed(2),
      fila.saldoAcreedor.toFixed(2),
    ]);

    const contenido = [encabezado, ...registros]
      .map((fila) =>
        fila
          .map((valor) => `"${String(valor).replace(/"/g, '""')}"`)
          .join(";")
      )
      .join("\n");

    const archivo = new Blob(["\uFEFF" + contenido], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement("a");

    enlace.href = url;
    enlace.download = `balance-comprobacion-${desde}-${hasta}.csv`;
    enlace.click();

    URL.revokeObjectURL(url);
  };

  const botonEstilo =
    "rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100";

  const campoEstilo =
    "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#9b8350] focus:ring-1 focus:ring-[#9b8350]";

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#9b8350]">
              Administración y Finanzas / Contabilidad
            </p>
            <h1 className="mt-2 text-3xl font-bold text-[#1b3445]">
              Balance de comprobación
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Resumen de sumas y saldos de las cuentas contables.
            </p>
          </div>

          <button
            type="button"
            onClick={exportarCSV}
            disabled={filasFiltradas.length === 0}
            className="rounded-lg bg-[#1b3445] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#294b60] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Exportar a CSV
          </button>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-[#1b3445]">
            Parámetros del balance
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <label className="text-sm font-medium text-slate-700">
              Fecha desde
              <input
                type="date"
                value={desde}
                onChange={(e) => setDesde(e.target.value)}
                className={campoEstilo}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Fecha hasta
              <input
                type="date"
                value={hasta}
                onChange={(e) => setHasta(e.target.value)}
                min={desde}
                className={campoEstilo}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Buscar cuenta
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Código o nombre de cuenta"
                className={campoEstilo}
              />
            </label>
          </div>
        </section>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {cargando ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-500">
            Cargando información contable...
          </div>
        ) : (
          <>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  titulo: "Total sumas Debe",
                  valor: totales.debe,
                },
                {
                  titulo: "Total sumas Haber",
                  valor: totales.haber,
                },
                {
                  titulo: "Total saldo deudor",
                  valor: totales.saldoDeudor,
                },
                {
                  titulo: "Total saldo acreedor",
                  valor: totales.saldoAcreedor,
                },
              ].map((item) => (
                <div
                  key={item.titulo}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <p className="text-sm text-slate-500">{item.titulo}</p>
                  <p className="mt-2 text-2xl font-bold text-[#1b3445]">
                    Bs {dinero(item.valor)}
                  </p>
                </div>
              ))}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 p-5">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-lg font-semibold text-[#1b3445]">
                      Detalle del balance
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Período: {desde} al {hasta}
                    </p>
                  </div>

                  <span className="text-sm text-slate-500">
                    {filasFiltradas.length} cuentas
                  </span>
                </div>
              </div>

              {cuentasMovimiento.length === 0 ? (
                <div className="p-10 text-center">
                  <h3 className="font-semibold text-slate-800">
                    No hay cuentas habilitadas para movimientos.
                  </h3>
                  <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-500">
                    El balance de comprobación necesita cuentas activas que
                    acepten movimientos. Las cuentas agrupadoras no se
                    incluyen como cuentas de registro. Primero deberás
                    completar el plan de cuentas.
                  </p>
                </div>
              ) : filasFiltradas.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No se encontraron cuentas con ese criterio de búsqueda.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[950px] text-left text-sm">
                    <thead className="bg-[#1b3445] text-white">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Código</th>
                        <th className="px-4 py-3 font-semibold">Cuenta</th>
                        <th className="px-4 py-3 text-right font-semibold">
                          Sumas Debe
                        </th>
                        <th className="px-4 py-3 text-right font-semibold">
                          Sumas Haber
                        </th>
                        <th className="px-4 py-3 text-right font-semibold">
                          Saldo Deudor
                        </th>
                        <th className="px-4 py-3 text-right font-semibold">
                          Saldo Acreedor
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {filasFiltradas.map((fila) => (
                        <tr
                          key={fila.cuenta.id}
                          className="hover:bg-slate-50"
                        >
                          <td className="whitespace-nowrap px-4 py-3 font-medium text-[#1b3445]">
                            {fila.cuenta.codigo}
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {fila.cuenta.nombre}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {dinero(fila.debe)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {dinero(fila.haber)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {dinero(fila.saldoDeudor)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {dinero(fila.saldoAcreedor)}
                          </td>
                        </tr>
                      ))}
                    </tbody>

                    <tfoot className="border-t-2 border-[#9b8350] bg-slate-100 font-bold text-[#1b3445]">
                      <tr>
                        <td colSpan={2} className="px-4 py-4">
                          TOTALES
                        </td>
                        <td className="px-4 py-4 text-right tabular-nums">
                          {dinero(totales.debe)}
                        </td>
                        <td className="px-4 py-4 text-right tabular-nums">
                          {dinero(totales.haber)}
                        </td>
                        <td className="px-4 py-4 text-right tabular-nums">
                          {dinero(totales.saldoDeudor)}
                        </td>
                        <td className="px-4 py-4 text-right tabular-nums">
                          {dinero(totales.saldoAcreedor)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </section>

            {cuentasMovimiento.length > 0 && (
              <section
                className={`rounded-xl border p-5 ${
                  Math.abs(diferenciaSumas) < 0.01 &&
                  Math.abs(diferenciaSaldos) < 0.01
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-amber-200 bg-amber-50"
                }`}
              >
                <h2 className="font-semibold text-[#1b3445]">
                  Verificación de partida doble
                </h2>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-sm text-slate-600">
                      Diferencia entre sumas Debe y Haber
                    </p>
                    <p className="mt-1 font-bold text-slate-800">
                      Bs {dinero(Math.abs(diferenciaSumas))}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-slate-600">
                      Diferencia entre saldos deudores y acreedores
                    </p>
                    <p className="mt-1 font-bold text-slate-800">
                      Bs {dinero(Math.abs(diferenciaSaldos))}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-sm font-medium text-slate-700">
                  {Math.abs(diferenciaSumas) < 0.01 &&
                  Math.abs(diferenciaSaldos) < 0.01
                    ? "Las sumas y los saldos se encuentran equilibrados."
                    : "Existen diferencias en el balance. Revisa los comprobantes contabilizados y el período seleccionado."}
                </p>
              </section>
            )}

            <p className="text-xs leading-relaxed text-slate-500">
              Nota: este reporte presenta sumas y saldos de comprobantes
              contabilizados dentro del período seleccionado. Es una
              herramienta de control contable y no reemplaza los estados
              financieros oficiales ni el balance general.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
