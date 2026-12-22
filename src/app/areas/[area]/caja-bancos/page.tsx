
"use client";

import { useMemo, useState } from "react";

type Ingreso = {
  id: string;
  fecha: string;
  tipo: string;
  origen: string;
  destino: string;
  monto: number;
  referencia: string;
  observaciones: string;
  cuentaId?: string | null;
};

type Egreso = {
  id: string;
  fecha: string;
  tipo: string;
  concepto: string;
  responsable: string;
  destino: string;
  monto: number;
  autorizacion: string;
  estado: "Pendiente" | "Aprobado" | "Pagado" | "Rechazado";
  referencia: string;
  observaciones: string;
  cuentaId?: string | null;
};

type Arqueo = {
  id: string;
  caja: string;
  fechaApertura: string;
  responsableApertura: string;
  saldoInicial: number;
  fechaCierre?: string;
  responsableCierre?: string;
  saldoEsperado?: number;
  dineroContado?: number;
  diferencia?: number;
  estado: "Abierto" | "Cerrado";
};

type CuentaBancaria = {
  id: string;
  banco: string;
  nombre: string;
  tipo: string;
  titular: string;
  moneda: "BOB" | "USD";
  saldoInicial: number;
  estado: "Activa" | "Inactiva";
};

type MovimientoBancario = {
  id: string;
  cuentaId: string;
  fecha: string;
  tipo: "Depósito" | "Retiro";
  concepto: string;
  monto: number;
};

const secciones = [
  "Resumen",
  "Ingresos",
  "Egresos",
  "Movimientos",
  "Cierres y arqueos",
  "Cuentas bancarias",
];

const formatoMoneda = (monto: number) =>
  new Intl.NumberFormat("es-BO", {
    style: "currency",
    currency: "BOB",
    minimumFractionDigits: 2,
  }).format(monto);

const formatoMonedaCuenta = (monto: number, moneda: "BOB" | "USD") =>
  new Intl.NumberFormat("es-BO", {
    style: "currency",
    currency: moneda,
    minimumFractionDigits: 2,
  }).format(monto);

const fechaActual = () => {
  const fecha = new Date();
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
};

const campo =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-200";

const etiqueta = "mb-1.5 block text-sm font-medium text-slate-600";

const botonPrincipal =
  "rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50";

export default function CajaBancosPage() {
  const [seccion, setSeccion] = useState("Resumen");

  const [ingresos, setIngresos] = useState<Ingreso[]>([]);
  const [egresos, setEgresos] = useState<Egreso[]>([]);
  const [arqueos, setArqueos] = useState<Arqueo[]>([]);
  const [cuentas, setCuentas] = useState<CuentaBancaria[]>([]);
  const [movimientosBancarios, setMovimientosBancarios] = useState<
    MovimientoBancario[]
  >([]);

  const [formularioIngreso, setFormularioIngreso] = useState({
    fecha: fechaActual(),
    tipo: "Liquidación de conductor",
    origen: "",
    destino: "Caja general",
    monto: "",
    referencia: "",
    observaciones: "",
  });

  const [formularioEgreso, setFormularioEgreso] = useState({
    fecha: fechaActual(),
    tipo: "Gastos operativos",
    concepto: "",
    responsable: "",
    destino: "Caja general",
    monto: "",
    autorizacion: "Directo",
    referencia: "",
    observaciones: "",
  });

  const [formularioApertura, setFormularioApertura] = useState({
    caja: "Caja general",
    fecha: fechaActual(),
    responsable: "",
    saldoInicial: "",
  });

  const [conteos, setConteos] = useState<Record<string, string>>({
    "Caja general": "",
    "Caja chica": "",
  });

  const [formularioCuenta, setFormularioCuenta] = useState({
    banco: "",
    nombre: "",
    tipo: "Cuenta corriente",
    titular: "ÁNGELES S.R.L.",
    moneda: "BOB" as "BOB" | "USD",
    saldoInicial: "",
  });

  const [formularioMovimiento, setFormularioMovimiento] = useState({
    cuentaId: "",
    fecha: fechaActual(),
    tipo: "Depósito" as "Depósito" | "Retiro",
    concepto: "",
    monto: "",
  });

  const totalIngresos = useMemo(
    () => ingresos.reduce((total, ingreso) => total + ingreso.monto, 0),
    [ingresos]
  );

  const totalEgresosPagados = useMemo(
    () =>
      egresos
        .filter((egreso) => egreso.estado === "Pagado")
        .reduce((total, egreso) => total + egreso.monto, 0),
    [egresos]
  );

  const totalPendientes = egresos
    .filter((egreso) => egreso.estado === "Pendiente")
    .reduce((total, egreso) => total + egreso.monto, 0);

  const totalAprobados = egresos
    .filter((egreso) => egreso.estado === "Aprobado")
    .reduce((total, egreso) => total + egreso.monto, 0);

  function registrarIngreso(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (
      !formularioIngreso.origen.trim() ||
      !formularioIngreso.monto ||
      Number(formularioIngreso.monto) <= 0
    ) {
      alert("Completa el origen y registra un monto válido.");
      return;
    }

    const nuevoIngreso: Ingreso = {
      id: String(Date.now()),
      ...formularioIngreso,
      monto: Number(formularioIngreso.monto),
    };

    setIngresos((actuales) => [nuevoIngreso, ...actuales]);

    setFormularioIngreso({
      fecha: fechaActual(),
      tipo: "Liquidación de conductor",
      origen: "",
      destino: "Caja general",
      monto: "",
      referencia: "",
      observaciones: "",
    });

    alert("Ingreso registrado correctamente.");
  }

  function registrarEgreso(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (
      !formularioEgreso.concepto.trim() ||
      !formularioEgreso.responsable.trim() ||
      !formularioEgreso.monto ||
      Number(formularioEgreso.monto) <= 0
    ) {
      alert("Completa los datos del egreso y registra un monto válido.");
      return;
    }

    const nuevoEgreso: Egreso = {
      id: String(Date.now()),
      ...formularioEgreso,
      monto: Number(formularioEgreso.monto),
      estado:
        formularioEgreso.autorizacion === "Directo"
          ? "Pagado"
          : "Pendiente",
    };

    setEgresos((actuales) => [nuevoEgreso, ...actuales]);

    setFormularioEgreso({
      fecha: fechaActual(),
      tipo: "Gastos operativos",
      concepto: "",
      responsable: "",
      destino: "Caja general",
      monto: "",
      autorizacion: "Directo",
      referencia: "",
      observaciones: "",
    });

    alert("Egreso registrado correctamente.");
  }

  function cambiarEstadoEgreso(id: string, estado: Egreso["estado"]) {
    setEgresos((actuales) =>
      actuales.map((egreso) =>
        egreso.id === id ? { ...egreso, estado } : egreso
      )
    );
  }

  function abrirCaja(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (
      !formularioApertura.responsable.trim() ||
      formularioApertura.saldoInicial === "" ||
      Number(formularioApertura.saldoInicial) < 0
    ) {
      alert("Completa el responsable y registra un saldo inicial válido.");
      return;
    }

    const cajaAbierta = arqueos.some(
      (arqueo) =>
        arqueo.caja === formularioApertura.caja &&
        arqueo.estado === "Abierto"
    );

    if (cajaAbierta) {
      alert("Esta caja ya tiene una apertura activa.");
      return;
    }

    const nuevoArqueo: Arqueo = {
      id: String(Date.now()),
      caja: formularioApertura.caja,
      fechaApertura: formularioApertura.fecha,
      responsableApertura: formularioApertura.responsable,
      saldoInicial: Number(formularioApertura.saldoInicial),
      estado: "Abierto",
    };

    setArqueos((actuales) => [nuevoArqueo, ...actuales]);

    setFormularioApertura({
      caja: "Caja general",
      fecha: fechaActual(),
      responsable: "",
      saldoInicial: "",
    });

    alert("Apertura de caja registrada correctamente.");
  }

  function calcularSaldoEsperado(arqueo: Arqueo) {
    const ingresosCaja = ingresos
      .filter(
        (ingreso) =>
          ingreso.destino === arqueo.caja &&
          ingreso.fecha >= arqueo.fechaApertura
      )
      .reduce((total, ingreso) => total + ingreso.monto, 0);

    const egresosCaja = egresos
      .filter(
        (egreso) =>
          egreso.destino === arqueo.caja &&
          egreso.estado === "Pagado" &&
          egreso.fecha >= arqueo.fechaApertura
      )
      .reduce((total, egreso) => total + egreso.monto, 0);

    return arqueo.saldoInicial + ingresosCaja - egresosCaja;
  }

  function cerrarCaja(arqueo: Arqueo) {
    const valorContado = conteos[arqueo.caja];

    if (valorContado === "" || Number(valorContado) < 0) {
      alert("Introduce el dinero contado para realizar el cierre.");
      return;
    }

    const saldoEsperado = calcularSaldoEsperado(arqueo);
    const dineroContado = Number(valorContado);
    const diferencia = dineroContado - saldoEsperado;

    setArqueos((actuales) =>
      actuales.map((item) =>
        item.id === arqueo.id
          ? {
              ...item,
              estado: "Cerrado",
              fechaCierre: fechaActual(),
              responsableCierre: item.responsableApertura,
              saldoEsperado,
              dineroContado,
              diferencia,
            }
          : item
      )
    );

    setConteos((actuales) => ({
      ...actuales,
      [arqueo.caja]: "",
    }));

    alert("Cierre de caja registrado correctamente.");
  }

  // CUENTAS BANCARIAS

  function registrarCuenta(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (
      !formularioCuenta.banco.trim() ||
      !formularioCuenta.nombre.trim() ||
      !formularioCuenta.titular.trim() ||
      formularioCuenta.saldoInicial === "" ||
      Number(formularioCuenta.saldoInicial) < 0
    ) {
      alert("Completa los datos de la cuenta y registra un saldo inicial válido.");
      return;
    }

    const nuevaCuenta: CuentaBancaria = {
      id: String(Date.now()),
      ...formularioCuenta,
      saldoInicial: Number(formularioCuenta.saldoInicial),
      estado: "Activa",
    };

    setCuentas((actuales) => [...actuales, nuevaCuenta]);

    setFormularioCuenta({
      banco: "",
      nombre: "",
      tipo: "Cuenta corriente",
      titular: "ÁNGELES S.R.L.",
      moneda: "BOB",
      saldoInicial: "",
    });

    alert("Cuenta bancaria registrada correctamente.");
  }

  function obtenerSaldoCuenta(cuentaId: string) {
    const cuenta = cuentas.find((item) => item.id === cuentaId);

    if (!cuenta) return 0;

    const movimientos = movimientosBancarios.filter(
      (movimiento) => movimiento.cuentaId === cuentaId
    );

    const depositos = movimientos
      .filter((movimiento) => movimiento.tipo === "Depósito")
      .reduce((total, movimiento) => total + movimiento.monto, 0);

    const retiros = movimientos
      .filter((movimiento) => movimiento.tipo === "Retiro")
      .reduce((total, movimiento) => total + movimiento.monto, 0);

    return cuenta.saldoInicial + depositos - retiros;
  }

  function registrarMovimientoBancario(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    const cuenta = cuentas.find(
      (item) => item.id === formularioMovimiento.cuentaId
    );

    if (!cuenta || cuenta.estado !== "Activa") {
      alert("Selecciona una cuenta bancaria activa.");
      return;
    }

    if (
      !formularioMovimiento.concepto.trim() ||
      formularioMovimiento.monto === "" ||
      Number(formularioMovimiento.monto) <= 0
    ) {
      alert("Completa el concepto y registra un monto válido.");
      return;
    }

    const monto = Number(formularioMovimiento.monto);
    const saldoActual = obtenerSaldoCuenta(cuenta.id);

    if (formularioMovimiento.tipo === "Retiro" && monto > saldoActual) {
      alert("El retiro no puede superar el saldo disponible.");
      return;
    }

    const nuevoMovimiento: MovimientoBancario = {
      id: String(Date.now()),
      cuentaId: cuenta.id,
      fecha: formularioMovimiento.fecha,
      tipo: formularioMovimiento.tipo,
      concepto: formularioMovimiento.concepto,
      monto,
    };

    setMovimientosBancarios((actuales) => [
      nuevoMovimiento,
      ...actuales,
    ]);

    setFormularioMovimiento({
      cuentaId: "",
      fecha: fechaActual(),
      tipo: "Depósito",
      concepto: "",
      monto: "",
    });

    alert("Movimiento bancario registrado correctamente.");
  }

  function cambiarEstadoCuenta(id: string) {
    setCuentas((actuales) =>
      actuales.map((cuenta) =>
        cuenta.id === id
          ? {
              ...cuenta,
              estado: cuenta.estado === "Activa" ? "Inactiva" : "Activa",
            }
          : cuenta
      )
    );
  }

  const movimientos = [
    ...ingresos.map((ingreso) => ({
      id: `ingreso-${ingreso.id}`,
      fecha: ingreso.fecha,
      tipo: "Ingreso",
      concepto: ingreso.tipo,
      responsable: ingreso.origen,
      destino: ingreso.destino,
      monto: ingreso.monto,
      estado: "Registrado",
    })),
    ...egresos.map((egreso) => ({
      id: `egreso-${egreso.id}`,
      fecha: egreso.fecha,
      tipo: "Egreso",
      concepto: egreso.concepto,
      responsable: egreso.responsable,
      destino: egreso.destino,
      monto: egreso.monto,
      estado: egreso.estado,
    })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7">
          <div className="mb-2 text-sm text-slate-500">
            Administración y Finanzas / Caja y bancos
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-800">
                Caja y bancos
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Control de ingresos, egresos, movimientos y cierres de caja.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600">
              ÁNGELES S.R.L.
            </div>
          </div>
        </div>

        <div className="mb-6 flex gap-2 overflow-x-auto border-b border-slate-200">
          {secciones.map((item) => (
            <button
              key={item}
              onClick={() => setSeccion(item)}
              className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition ${
                seccion === item
                  ? "border-slate-800 text-slate-800"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {seccion === "Resumen" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Tarjeta
                titulo="Ingresos registrados"
                valor={formatoMoneda(totalIngresos)}
                descripcion="Total de ingresos registrados"
              />
              <Tarjeta
                titulo="Egresos pagados"
                valor={formatoMoneda(totalEgresosPagados)}
                descripcion="Total de egresos pagados"
              />
              <Tarjeta
                titulo="Pendientes de autorización"
                valor={formatoMoneda(totalPendientes)}
                descripcion="Egresos pendientes"
              />
              <Tarjeta
                titulo="Aprobados sin pagar"
                valor={formatoMoneda(totalAprobados)}
                descripcion="Egresos autorizados"
              />
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <Panel titulo="Operaciones de caja">
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    ["Registrar ingreso", "Ingresos"],
                    ["Registrar egreso", "Egresos"],
                    ["Ver movimientos", "Movimientos"],
                    ["Cierres y arqueos", "Cierres y arqueos"],
                    ["Cuentas bancarias", "Cuentas bancarias"],
                  ].map(([titulo, destino]) => (
                    <button
                      key={destino}
                      onClick={() => setSeccion(destino)}
                      className="rounded-lg border border-slate-200 p-4 text-left transition hover:border-slate-400 hover:bg-slate-50"
                    >
                      <p className="font-medium text-slate-800">{titulo}</p>
                      <p className="mt-1 text-sm text-slate-500">
                        Acceder a esta sección.
                      </p>
                    </button>
                  ))}
                </div>
              </Panel>

              <Panel titulo="Control financiero">
                <div className="space-y-4">
                  <FilaResumen
                    titulo="Total de ingresos"
                    valor={formatoMoneda(totalIngresos)}
                  />
                  <FilaResumen
                    titulo="Egresos pagados"
                    valor={formatoMoneda(totalEgresosPagados)}
                  />
                  <FilaResumen
                    titulo="Egresos pendientes"
                    valor={formatoMoneda(totalPendientes)}
                  />
                  <p className="text-xs leading-5 text-slate-400">
                    Estos importes corresponden a los registros realizados
                    durante esta sesión.
                  </p>
                </div>
              </Panel>
            </div>

            <Panel titulo="Actividad reciente">
              {movimientos.length === 0 ? (
                <Vacio mensaje="Todavía no existen movimientos registrados." />
              ) : (
                <TablaMovimientos movimientos={movimientos.slice(0, 5)} />
              )}
            </Panel>
          </div>
        )}

        {seccion === "Ingresos" && (
          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <Panel titulo="Registrar ingreso">
                <form onSubmit={registrarIngreso} className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <Campo label="Fecha">
                      <input
                        type="date"
                        className={campo}
                        value={formularioIngreso.fecha}
                        onChange={(e) =>
                          setFormularioIngreso({
                            ...formularioIngreso,
                            fecha: e.target.value,
                          })
                        }
                        required
                      />
                    </Campo>

                    <Campo label="Tipo de ingreso">
                      <select
                        className={campo}
                        value={formularioIngreso.tipo}
                        onChange={(e) =>
                          setFormularioIngreso({
                            ...formularioIngreso,
                            tipo: e.target.value,
                          })
                        }
                      >
                        <option>Liquidación de conductor</option>
                        <option>Depósito</option>
                        <option>Transferencia recibida</option>
                        <option>Reposición de caja</option>
                        <option>Otros ingresos</option>
                      </select>
                    </Campo>

                    <Campo label="Origen del dinero">
                      <input
                        className={campo}
                        placeholder="Ej. Conductor, cliente..."
                        value={formularioIngreso.origen}
                        onChange={(e) =>
                          setFormularioIngreso({
                            ...formularioIngreso,
                            origen: e.target.value,
                          })
                        }
                        required
                      />
                    </Campo>

                    <Campo label="Destino del dinero">
                      <select
                        className={campo}
                        value={formularioIngreso.destino}
                        onChange={(e) =>
                          setFormularioIngreso({
                            ...formularioIngreso,
                            destino: e.target.value,
                          })
                        }
                      >
                        <option>Caja general</option>
                        <option>Caja chica</option>
                        <option>Cuenta bancaria</option>
                      </select>
                    </Campo>

                    <Campo label="Monto (Bs)">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        className={campo}
                        placeholder="0.00"
                        value={formularioIngreso.monto}
                        onChange={(e) =>
                          setFormularioIngreso({
                            ...formularioIngreso,
                            monto: e.target.value,
                          })
                        }
                        required
                      />
                    </Campo>

                    <Campo label="N.º de referencia">
                      <input
                        className={campo}
                        placeholder="Opcional"
                        value={formularioIngreso.referencia}
                        onChange={(e) =>
                          setFormularioIngreso({
                            ...formularioIngreso,
                            referencia: e.target.value,
                          })
                        }
                      />
                    </Campo>
                  </div>

                  <Campo label="Observaciones">
                    <textarea
                      className={campo}
                      rows={3}
                      value={formularioIngreso.observaciones}
                      onChange={(e) =>
                        setFormularioIngreso({
                          ...formularioIngreso,
                          observaciones: e.target.value,
                        })
                      }
                    />
                  </Campo>

                  <div className="flex justify-end">
                    <button type="submit" className={botonPrincipal}>
                      Registrar ingreso
                    </button>
                  </div>
                </form>
              </Panel>
            </div>

            <Panel titulo="Ingresos registrados">
              <p className="text-3xl font-semibold text-slate-800">
                {ingresos.length}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Operaciones registradas
              </p>
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-sm text-slate-500">Monto acumulado</p>
                <p className="mt-1 text-xl font-semibold text-slate-800">
                  {formatoMoneda(totalIngresos)}
                </p>
              </div>
            </Panel>

            <div className="xl:col-span-3">
              <Panel titulo="Historial de ingresos">
                {ingresos.length === 0 ? (
                  <Vacio mensaje="No hay ingresos registrados." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="px-3 py-3 font-medium">Fecha</th>
                          <th className="px-3 py-3 font-medium">Tipo</th>
                          <th className="px-3 py-3 font-medium">Origen</th>
                          <th className="px-3 py-3 font-medium">Destino</th>
                          <th className="px-3 py-3 text-right font-medium">
                            Monto
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {ingresos.map((ingreso) => (
                          <tr
                            key={ingreso.id}
                            className="border-b border-slate-100"
                          >
                            <td className="px-3 py-3">{ingreso.fecha}</td>
                            <td className="px-3 py-3">{ingreso.tipo}</td>
                            <td className="px-3 py-3">{ingreso.origen}</td>
                            <td className="px-3 py-3">{ingreso.destino}</td>
                            <td className="px-3 py-3 text-right font-medium">
                              {formatoMoneda(ingreso.monto)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>
          </div>
        )}

        {seccion === "Egresos" && (
          <div className="space-y-6">
            <Panel titulo="Registrar egreso">
              <form onSubmit={registrarEgreso} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  <Campo label="Fecha">
                    <input
                      type="date"
                      className={campo}
                      value={formularioEgreso.fecha}
                      onChange={(e) =>
                        setFormularioEgreso({
                          ...formularioEgreso,
                          fecha: e.target.value,
                        })
                      }
                      required
                    />
                  </Campo>

                  <Campo label="Tipo de egreso">
                    <select
                      className={campo}
                      value={formularioEgreso.tipo}
                      onChange={(e) =>
                        setFormularioEgreso({
                          ...formularioEgreso,
                          tipo: e.target.value,
                        })
                      }
                    >
                      <option>Gastos operativos</option>
                      <option>Combustible</option>
                      <option>Mantenimiento de vehículos</option>
                      <option>Repuestos</option>
                      <option>Sueldos y salarios</option>
                      <option>Servicios básicos</option>
                      <option>Compras y suministros</option>
                      <option>Otros gastos</option>
                    </select>
                  </Campo>

                  <Campo label="Concepto">
                    <input
                      className={campo}
                      placeholder="Descripción del gasto"
                      value={formularioEgreso.concepto}
                      onChange={(e) =>
                        setFormularioEgreso({
                          ...formularioEgreso,
                          concepto: e.target.value,
                        })
                      }
                      required
                    />
                  </Campo>

                  <Campo label="Responsable">
                    <input
                      className={campo}
                      placeholder="Nombre del responsable"
                      value={formularioEgreso.responsable}
                      onChange={(e) =>
                        setFormularioEgreso({
                          ...formularioEgreso,
                          responsable: e.target.value,
                        })
                      }
                      required
                    />
                  </Campo>

                  <Campo label="Origen del dinero">
                    <select
                      className={campo}
                      value={formularioEgreso.destino}
                      onChange={(e) =>
                        setFormularioEgreso({
                          ...formularioEgreso,
                          destino: e.target.value,
                        })
                      }
                    >
                      <option>Caja general</option>
                      <option>Caja chica</option>
                      <option>Cuenta bancaria</option>
                      <option>Dinero propio del responsable</option>
                    </select>
                  </Campo>

                  <Campo label="Monto (Bs)">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      className={campo}
                      placeholder="0.00"
                      value={formularioEgreso.monto}
                      onChange={(e) =>
                        setFormularioEgreso({
                          ...formularioEgreso,
                          monto: e.target.value,
                        })
                      }
                      required
                    />
                  </Campo>

                  <Campo label="Autorización">
                    <select
                      className={campo}
                      value={formularioEgreso.autorizacion}
                      onChange={(e) =>
                        setFormularioEgreso({
                          ...formularioEgreso,
                          autorizacion: e.target.value,
                        })
                      }
                    >
                      <option value="Directo">Egreso directo</option>
                      <option value="Requiere autorización">
                        Requiere autorización
                      </option>
                    </select>
                  </Campo>

                  <Campo label="N.º de referencia">
                    <input
                      className={campo}
                      placeholder="Opcional"
                      value={formularioEgreso.referencia}
                      onChange={(e) =>
                        setFormularioEgreso({
                          ...formularioEgreso,
                          referencia: e.target.value,
                        })
                      }
                    />
                  </Campo>
                </div>

                <Campo label="Observaciones">
                  <textarea
                    className={campo}
                    rows={3}
                    value={formularioEgreso.observaciones}
                    onChange={(e) =>
                      setFormularioEgreso({
                        ...formularioEgreso,
                        observaciones: e.target.value,
                      })
                    }
                  />
                </Campo>

                <div className="flex justify-end">
                  <button type="submit" className={botonPrincipal}>
                    Registrar egreso
                  </button>
                </div>
              </form>
            </Panel>

            <Panel titulo="Egresos registrados">
              {egresos.length === 0 ? (
                <Vacio mensaje="No hay egresos registrados." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="px-3 py-3 font-medium">Fecha</th>
                        <th className="px-3 py-3 font-medium">Concepto</th>
                        <th className="px-3 py-3 font-medium">Responsable</th>
                        <th className="px-3 py-3 font-medium">Origen</th>
                        <th className="px-3 py-3 text-right font-medium">
                          Monto
                        </th>
                        <th className="px-3 py-3 font-medium">Estado</th>
                        <th className="px-3 py-3 font-medium">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {egresos.map((egreso) => (
                        <tr
                          key={egreso.id}
                          className="border-b border-slate-100"
                        >
                          <td className="px-3 py-3">{egreso.fecha}</td>
                          <td className="px-3 py-3">{egreso.concepto}</td>
                          <td className="px-3 py-3">{egreso.responsable}</td>
                          <td className="px-3 py-3">{egreso.destino}</td>
                          <td className="px-3 py-3 text-right font-medium">
                            {formatoMoneda(egreso.monto)}
                          </td>
                          <td className="px-3 py-3">
                            <Estado estado={egreso.estado} />
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap gap-2">
                              {egreso.estado === "Pendiente" && (
                                <>
                                  <button
                                    onClick={() =>
                                      cambiarEstadoEgreso(
                                        egreso.id,
                                        "Aprobado"
                                      )
                                    }
                                    className="text-xs font-medium text-blue-700 hover:underline"
                                  >
                                    Aprobar
                                  </button>
                                  <button
                                    onClick={() =>
                                      cambiarEstadoEgreso(
                                        egreso.id,
                                        "Rechazado"
                                      )
                                    }
                                    className="text-xs font-medium text-red-700 hover:underline"
                                  >
                                    Rechazar
                                  </button>
                                </>
                              )}

                              {egreso.estado === "Aprobado" && (
                                <button
                                  onClick={() =>
                                    cambiarEstadoEgreso(egreso.id, "Pagado")
                                  }
                                  className="text-xs font-medium text-emerald-700 hover:underline"
                                >
                                  Registrar pago
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        )}

        {seccion === "Movimientos" && (
          <Panel titulo="Historial de movimientos">
            {movimientos.length === 0 ? (
              <Vacio mensaje="Todavía no existen movimientos registrados." />
            ) : (
              <TablaMovimientos movimientos={movimientos} />
            )}
          </Panel>
        )}

        {seccion === "Cierres y arqueos" && (
          <div className="space-y-6">
            <Panel titulo="Apertura de caja">
              <form onSubmit={abrirCaja} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <Campo label="Caja">
                    <select
                      className={campo}
                      value={formularioApertura.caja}
                      onChange={(e) =>
                        setFormularioApertura({
                          ...formularioApertura,
                          caja: e.target.value,
                        })
                      }
                    >
                      <option>Caja general</option>
                      <option>Caja chica</option>
                    </select>
                  </Campo>

                  <Campo label="Fecha de apertura">
                    <input
                      type="date"
                      className={campo}
                      value={formularioApertura.fecha}
                      onChange={(e) =>
                        setFormularioApertura({
                          ...formularioApertura,
                          fecha: e.target.value,
                        })
                      }
                      required
                    />
                  </Campo>

                  <Campo label="Responsable">
                    <input
                      className={campo}
                      placeholder="Nombre del responsable"
                      value={formularioApertura.responsable}
                      onChange={(e) =>
                        setFormularioApertura({
                          ...formularioApertura,
                          responsable: e.target.value,
                        })
                      }
                      required
                    />
                  </Campo>

                  <Campo label="Saldo inicial (Bs)">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className={campo}
                      placeholder="0.00"
                      value={formularioApertura.saldoInicial}
                      onChange={(e) =>
                        setFormularioApertura({
                          ...formularioApertura,
                          saldoInicial: e.target.value,
                        })
                      }
                      required
                    />
                  </Campo>
                </div>

                <div className="flex justify-end">
                  <button type="submit" className={botonPrincipal}>
                    Registrar apertura
                  </button>
                </div>
              </form>
            </Panel>

            <Panel titulo="Cajas abiertas">
              {arqueos.filter((arqueo) => arqueo.estado === "Abierto")
                .length === 0 ? (
                <Vacio mensaje="No hay cajas abiertas actualmente." />
              ) : (
                <div className="space-y-4">
                  {arqueos
                    .filter((arqueo) => arqueo.estado === "Abierto")
                    .map((arqueo) => (
                      <div
                        key={arqueo.id}
                        className="rounded-lg border border-slate-200 p-4"
                      >
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="font-semibold text-slate-800">
                              {arqueo.caja}
                            </h3>
                            <p className="mt-1 text-sm text-slate-500">
                              Apertura: {arqueo.fechaApertura} · Responsable:{" "}
                              {arqueo.responsableApertura}
                            </p>
                          </div>
                          <Estado estado="Abierto" />
                        </div>

                        <div className="mb-4 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-lg bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">
                              Saldo inicial
                            </p>
                            <p className="mt-1 font-semibold text-slate-800">
                              {formatoMoneda(arqueo.saldoInicial)}
                            </p>
                          </div>

                          <div className="rounded-lg bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">
                              Saldo esperado actual
                            </p>
                            <p className="mt-1 font-semibold text-slate-800">
                              {formatoMoneda(calcularSaldoEsperado(arqueo))}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-end gap-3">
                          <div className="min-w-[200px] flex-1">
                            <label className={etiqueta}>
                              Dinero contado (Bs)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              className={campo}
                              placeholder="Introduce el efectivo contado"
                              value={conteos[arqueo.caja]}
                              onChange={(e) =>
                                setConteos((actuales) => ({
                                  ...actuales,
                                  [arqueo.caja]: e.target.value,
                                }))
                              }
                            />
                          </div>

                          <button
                            type="button"
                            className={botonPrincipal}
                            onClick={() => cerrarCaja(arqueo)}
                          >
                            Realizar cierre
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </Panel>

            <Panel titulo="Historial de arqueos">
              {arqueos.filter((arqueo) => arqueo.estado === "Cerrado")
                .length === 0 ? (
                <Vacio mensaje="Todavía no hay cierres registrados." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[800px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="px-3 py-3 font-medium">Caja</th>
                        <th className="px-3 py-3 font-medium">Apertura</th>
                        <th className="px-3 py-3 font-medium">Cierre</th>
                        <th className="px-3 py-3 text-right font-medium">
                          Saldo esperado
                        </th>
                        <th className="px-3 py-3 text-right font-medium">
                          Dinero contado
                        </th>
                        <th className="px-3 py-3 text-right font-medium">
                          Diferencia
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {arqueos
                        .filter((arqueo) => arqueo.estado === "Cerrado")
                        .map((arqueo) => (
                          <tr
                            key={arqueo.id}
                            className="border-b border-slate-100"
                          >
                            <td className="px-3 py-3">{arqueo.caja}</td>
                            <td className="px-3 py-3">
                              {arqueo.fechaApertura}
                            </td>
                            <td className="px-3 py-3">
                              {arqueo.fechaCierre}
                            </td>
                            <td className="px-3 py-3 text-right">
                              {formatoMoneda(arqueo.saldoEsperado ?? 0)}
                            </td>
                            <td className="px-3 py-3 text-right">
                              {formatoMoneda(arqueo.dineroContado ?? 0)}
                            </td>
                            <td className="px-3 py-3 text-right font-semibold">
                              {formatoMoneda(arqueo.diferencia ?? 0)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        )}

        {seccion === "Cuentas bancarias" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Tarjeta
                titulo="Cuentas registradas"
                valor={String(cuentas.length)}
                descripcion="Total de cuentas bancarias"
              />
              <Tarjeta
                titulo="Cuentas activas"
                valor={String(
                  cuentas.filter((cuenta) => cuenta.estado === "Activa").length
                )}
                descripcion="Cuentas habilitadas"
              />
              <Tarjeta
                titulo="Movimientos bancarios"
                valor={String(movimientosBancarios.length)}
                descripcion="Depósitos y retiros registrados"
              />
            </div>

            <Panel titulo="Registrar cuenta bancaria">
              <form onSubmit={registrarCuenta} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  <Campo label="Banco">
                    <input
                      className={campo}
                      placeholder="Ej. Banco Unión"
                      value={formularioCuenta.banco}
                      onChange={(e) =>
                        setFormularioCuenta({
                          ...formularioCuenta,
                          banco: e.target.value,
                        })
                      }
                      required
                    />
                  </Campo>

                  <Campo label="Nombre de la cuenta">
                    <input
                      className={campo}
                      placeholder="Ej. Cuenta principal"
                      value={formularioCuenta.nombre}
                      onChange={(e) =>
                        setFormularioCuenta({
                          ...formularioCuenta,
                          nombre: e.target.value,
                        })
                      }
                      required
                    />
                  </Campo>

                  <Campo label="Tipo de cuenta">
                    <select
                      className={campo}
                      value={formularioCuenta.tipo}
                      onChange={(e) =>
                        setFormularioCuenta({
                          ...formularioCuenta,
                          tipo: e.target.value,
                        })
                      }
                    >
                      <option>Cuenta corriente</option>
                      <option>Caja de ahorro</option>
                      <option>Cuenta empresarial</option>
                      <option>Otro</option>
                    </select>
                  </Campo>

                  <Campo label="Titular">
                    <input
                      className={campo}
                      value={formularioCuenta.titular}
                      onChange={(e) =>
                        setFormularioCuenta({
                          ...formularioCuenta,
                          titular: e.target.value,
                        })
                      }
                      required
                    />
                  </Campo>

                  <Campo label="Moneda">
                    <select
                      className={campo}
                      value={formularioCuenta.moneda}
                      onChange={(e) =>
                        setFormularioCuenta({
                          ...formularioCuenta,
                          moneda: e.target.value as "BOB" | "USD",
                        })
                      }
                    >
                      <option value="BOB">Bolivianos (Bs)</option>
                      <option value="USD">Dólares (USD)</option>
                    </select>
                  </Campo>

                  <Campo label="Saldo inicial">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className={campo}
                      placeholder="0.00"
                      value={formularioCuenta.saldoInicial}
                      onChange={(e) =>
                        setFormularioCuenta({
                          ...formularioCuenta,
                          saldoInicial: e.target.value,
                        })
                      }
                      required
                    />
                  </Campo>
                </div>

                <div className="flex justify-end">
                  <button type="submit" className={botonPrincipal}>
                    Registrar cuenta
                  </button>
                </div>
              </form>
            </Panel>

            <Panel titulo="Cuentas bancarias registradas">
              {cuentas.length === 0 ? (
                <Vacio mensaje="Todavía no hay cuentas bancarias registradas." />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {cuentas.map((cuenta) => (
                    <div
                      key={cuenta.id}
                      className="rounded-xl border border-slate-200 p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                            {cuenta.banco}
                          </p>
                          <h3 className="mt-1 font-semibold text-slate-800">
                            {cuenta.nombre}
                          </h3>
                          <p className="mt-1 text-sm text-slate-500">
                            {cuenta.tipo} · {cuenta.titular}
                          </p>
                        </div>
                        <Estado estado={cuenta.estado} />
                      </div>

                      <div className="mt-5 border-t border-slate-100 pt-4">
                        <p className="text-sm text-slate-500">Saldo actual</p>
                        <p className="mt-1 text-2xl font-semibold text-slate-800">
                          {formatoMonedaCuenta(
                            obtenerSaldoCuenta(cuenta.id),
                            cuenta.moneda
                          )}
                        </p>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-3">
                        <button
                          type="button"
                          className="text-sm font-medium text-blue-700 hover:underline"
                          disabled={cuenta.estado !== "Activa"}
                          onClick={() => {
                            setFormularioMovimiento({
                              ...formularioMovimiento,
                              cuentaId: cuenta.id,
                              tipo: "Depósito",
                            });
                            document
                              .getElementById("formulario-movimiento-bancario")
                              ?.scrollIntoView({ behavior: "smooth" });
                          }}
                        >
                          Registrar depósito
                        </button>

                        <button
                          type="button"
                          className="text-sm font-medium text-blue-700 hover:underline"
                          disabled={cuenta.estado !== "Activa"}
                          onClick={() => {
                            setFormularioMovimiento({
                              ...formularioMovimiento,
                              cuentaId: cuenta.id,
                              tipo: "Retiro",
                            });
                            document
                              .getElementById("formulario-movimiento-bancario")
                              ?.scrollIntoView({ behavior: "smooth" });
                          }}
                        >
                          Registrar retiro
                        </button>

                        <button
                          type="button"
                          className="text-sm font-medium text-slate-500 hover:underline"
                          onClick={() => cambiarEstadoCuenta(cuenta.id)}
                        >
                          {cuenta.estado === "Activa"
                            ? "Desactivar cuenta"
                            : "Activar cuenta"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel titulo="Registrar movimiento bancario">
              <div id="formulario-movimiento-bancario">
                {cuentas.filter((cuenta) => cuenta.estado === "Activa")
                  .length === 0 ? (
                  <Vacio mensaje="Primero debes registrar una cuenta bancaria activa." />
                ) : (
                  <form
                    onSubmit={registrarMovimientoBancario}
                    className="space-y-4"
                  >
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      <Campo label="Cuenta bancaria">
                        <select
                          className={campo}
                          value={formularioMovimiento.cuentaId}
                          onChange={(e) =>
                            setFormularioMovimiento({
                              ...formularioMovimiento,
                              cuentaId: e.target.value,
                            })
                          }
                          required
                        >
                          <option value="">Seleccionar cuenta</option>
                          {cuentas
                            .filter((cuenta) => cuenta.estado === "Activa")
                            .map((cuenta) => (
                              <option
                                key={cuenta.id}
                                value={cuenta.id}
                              >
                                {cuenta.banco} - {cuenta.nombre} (
                                {cuenta.moneda})
                              </option>
                            ))}
                        </select>
                      </Campo>

                      <Campo label="Tipo de movimiento">
                        <select
                          className={campo}
                          value={formularioMovimiento.tipo}
                          onChange={(e) =>
                            setFormularioMovimiento({
                              ...formularioMovimiento,
                              tipo: e.target.value as
                                | "Depósito"
                                | "Retiro",
                            })
                          }
                        >
                          <option value="Depósito">Depósito</option>
                          <option value="Retiro">Retiro</option>
                        </select>
                      </Campo>

                      <Campo label="Fecha">
                        <input
                          type="date"
                          className={campo}
                          value={formularioMovimiento.fecha}
                          onChange={(e) =>
                            setFormularioMovimiento({
                              ...formularioMovimiento,
                              fecha: e.target.value,
                            })
                          }
                          required
                        />
                      </Campo>

                      <Campo label="Concepto">
                        <input
                          className={campo}
                          placeholder="Descripción del movimiento"
                          value={formularioMovimiento.concepto}
                          onChange={(e) =>
                            setFormularioMovimiento({
                              ...formularioMovimiento,
                              concepto: e.target.value,
                            })
                          }
                          required
                        />
                      </Campo>

                      <Campo label="Monto">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          className={campo}
                          placeholder="0.00"
                          value={formularioMovimiento.monto}
                          onChange={(e) =>
                            setFormularioMovimiento({
                              ...formularioMovimiento,
                              monto: e.target.value,
                            })
                          }
                          required
                        />
                      </Campo>
                    </div>

                    <div className="flex justify-end">
                      <button type="submit" className={botonPrincipal}>
                        Registrar movimiento
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </Panel>

            <Panel titulo="Historial de movimientos bancarios">
              {movimientosBancarios.length === 0 ? (
                <Vacio mensaje="Todavía no hay depósitos ni retiros registrados." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[750px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="px-3 py-3 font-medium">Fecha</th>
                        <th className="px-3 py-3 font-medium">Banco</th>
                        <th className="px-3 py-3 font-medium">Cuenta</th>
                        <th className="px-3 py-3 font-medium">Tipo</th>
                        <th className="px-3 py-3 font-medium">Concepto</th>
                        <th className="px-3 py-3 text-right font-medium">
                          Monto
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {movimientosBancarios.map((movimiento) => {
                        const cuenta = cuentas.find(
                          (item) => item.id === movimiento.cuentaId
                        );

                        return (
                          <tr
                            key={movimiento.id}
                            className="border-b border-slate-100"
                          >
                            <td className="px-3 py-3">{movimiento.fecha}</td>
                            <td className="px-3 py-3">
                              {cuenta?.banco ?? "Cuenta no disponible"}
                            </td>
                            <td className="px-3 py-3">
                              {cuenta?.nombre ?? "—"}
                            </td>
                            <td className="px-3 py-3">
                              <Estado estado={movimiento.tipo} />
                            </td>
                            <td className="px-3 py-3">
                              {movimiento.concepto}
                            </td>
                            <td className="px-3 py-3 text-right font-medium">
                              {cuenta
                                ? formatoMonedaCuenta(
                                    movimiento.monto,
                                    cuenta.moneda
                                  )
                                : movimiento.monto.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
}

function Campo({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className={etiqueta}>{label}</label>
      {children}
    </div>
  );
}

function Tarjeta({
  titulo,
  valor,
  descripcion,
}: {
  titulo: string;
  valor: string;
  descripcion: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-500">{titulo}</p>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-800">
        {valor}
      </p>
      <p className="mt-2 text-xs text-slate-400">{descripcion}</p>
    </div>
  );
}

function Panel({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-5 text-base font-semibold text-slate-800">{titulo}</h2>
      {children}
    </section>
  );
}

function FilaResumen({
  titulo,
  valor,
}: {
  titulo: string;
  valor: string;
}) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
      <span className="text-sm text-slate-600">{titulo}</span>
      <strong className="text-slate-800">{valor}</strong>
    </div>
  );
}

function Vacio({ mensaje }: { mensaje: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-200 px-4 py-10 text-center">
      <p className="text-sm text-slate-500">{mensaje}</p>
    </div>
  );
}

function Estado({ estado }: { estado: string }) {
  const estilos: Record<string, string> = {
    Pendiente: "bg-amber-50 text-amber-700",
    Aprobado: "bg-blue-50 text-blue-700",
    Pagado: "bg-emerald-50 text-emerald-700",
    Rechazado: "bg-red-50 text-red-700",
    Abierto: "bg-blue-50 text-blue-700",
    Cerrado: "bg-slate-100 text-slate-700",
    Registrado: "bg-emerald-50 text-emerald-700",
    Activa: "bg-emerald-50 text-emerald-700",
    Inactiva: "bg-slate-100 text-slate-600",
    Depósito: "bg-emerald-50 text-emerald-700",
    Retiro: "bg-amber-50 text-amber-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
        estilos[estado] ?? "bg-slate-100 text-slate-600"
      }`}
    >
      {estado}
    </span>
  );
}

function TablaMovimientos({
  movimientos,
}: {
  movimientos: {
    id: string;
    fecha: string;
    tipo: string;
    concepto: string;
    responsable: string;
    destino: string;
    monto: number;
    estado: string;
  }[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[850px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-slate-500">
            <th className="px-3 py-3 font-medium">Fecha</th>
            <th className="px-3 py-3 font-medium">Tipo</th>
            <th className="px-3 py-3 font-medium">Concepto</th>
            <th className="px-3 py-3 font-medium">Responsable / origen</th>
            <th className="px-3 py-3 font-medium">Destino</th>
            <th className="px-3 py-3 text-right font-medium">Monto</th>
            <th className="px-3 py-3 font-medium">Estado</th>
          </tr>
        </thead>
        <tbody>
          {movimientos.map((movimiento) => (
            <tr key={movimiento.id} className="border-b border-slate-100">
              <td className="px-3 py-3">{movimiento.fecha}</td>
              <td className="px-3 py-3">{movimiento.tipo}</td>
              <td className="px-3 py-3">{movimiento.concepto}</td>
              <td className="px-3 py-3">{movimiento.responsable}</td>
              <td className="px-3 py-3">{movimiento.destino}</td>
              <td className="px-3 py-3 text-right font-medium">
                {formatoMoneda(movimiento.monto)}
              </td>
              <td className="px-3 py-3">
                <Estado estado={movimiento.estado} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
