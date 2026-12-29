
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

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
  estado: string;
  referencia: string;
  observaciones: string;
  cuentaId?: string | null;
};

type Arqueo = {
  id: string;
  caja: string;
  fechaApertura: string;
  responsableApertura: string;
  fechaCierre?: string | null;
  responsableCierre?: string | null;
  saldoInicial: number;
  saldoEsperado?: number | null;
  dineroContado?: number | null;
  diferencia?: number | null;
  estado: string;
};

type CuentaContable = {
  id: string;
  codigo: string;
  nombre: string;
  tipo: string;
  activa: boolean;
  aceptaMovimientos: boolean;
};

type CuentaBancaria = {
  id: string;
  banco: string;
  nombre: string;
  tipo: string;
  titular: string;
  moneda: string;
  saldoInicial: number;
  activa: boolean;
  estado: string;
  cuentaContableId: string | null;
};

type MovimientoBancario = {
  id: string;
  cuentaId: string;
  cuenta: string;
  banco: string;
  fecha: string;
  tipo: string;
  concepto: string;
  monto: number;
  saldoActual?: number;
};

type Pestaña =
  | "Resumen"
  | "Ingresos"
  | "Egresos"
  | "Movimientos"
  | "Arqueos"
  | "Cuentas";

const HOY = new Date().toISOString().slice(0, 10);

const dinero = (monto: number, moneda = "BOB") =>
  new Intl.NumberFormat("es-BO", {
    style: "currency",
    currency: moneda,
    minimumFractionDigits: 2,
  }).format(Number(monto || 0));

const campo =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const boton =
  "rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50";

const botonSecundario =
  "rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50";

const tarjeta = "rounded-xl border border-gray-200 bg-white p-5 shadow-sm";

async function leerRespuesta<T>(respuesta: Response): Promise<T> {
  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    throw new Error(
      datos?.error || datos?.mensaje || "No se pudo completar la operación."
    );
  }

  return datos as T;
}

export default function CajaBancosPage() {
  const [pestaña, setPestaña] = useState<Pestaña>("Resumen");

  const [ingresos, setIngresos] = useState<Ingreso[]>([]);
  const [egresos, setEgresos] = useState<Egreso[]>([]);
  const [arqueos, setArqueos] = useState<Arqueo[]>([]);
  const [cuentas, setCuentas] = useState<CuentaBancaria[]>([]);
  const [cuentasContables, setCuentasContables] = useState<CuentaContable[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoBancario[]>([]);

  const [asociaciones, setAsociaciones] = useState<Record<string, string>>({});

  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const [ingreso, setIngreso] = useState({
    fecha: HOY,
    tipo: "Venta",
    origen: "",
    destino: "Caja principal",
    monto: "",
    referencia: "",
    observaciones: "",
    cuentaId: "",
  });

  const [egreso, setEgreso] = useState({
    fecha: HOY,
    tipo: "Operativo",
    concepto: "",
    responsable: "",
    destino: "Caja principal",
    monto: "",
    autorizacion: "Directo",
    referencia: "",
    observaciones: "",
    cuentaId: "",
  });

  const [apertura, setApertura] = useState({
    caja: "Caja principal",
    responsableApertura: "",
    saldoInicial: "",
  });

  const [cierre, setCierre] = useState<Record<string, string>>({});

  const [nuevaCuenta, setNuevaCuenta] = useState({
    banco: "",
    nombre: "",
    tipo: "Caja de ahorro",
    titular: "ÁNGELES S.R.L.",
    moneda: "BOB",
    saldoInicial: "",
    cuentaContableId: "",
  });

  const [nuevoMovimiento, setNuevoMovimiento] = useState({
    cuentaId: "",
    fecha: HOY,
    tipo: "Depósito",
    concepto: "",
    monto: "",
  });

  const cargarDatos = useCallback(async () => {
    const rutas = [
      "/api/caja-bancos/ingresos",
      "/api/caja-bancos/egresos",
      "/api/caja-bancos/arqueos",
      "/api/caja-bancos/cuentas",
      "/api/caja-bancos/movimientos-bancarios",
      "/api/contabilidad/plan-cuentas",
    ];

    const respuestas = await Promise.all(
      rutas.map((ruta) => fetch(ruta, { cache: "no-store" }))
    );

    const [
      datosIngresos,
      datosEgresos,
      datosArqueos,
      datosCuentas,
      datosMovimientos,
      datosCuentasContables,
    ] = await Promise.all(
      respuestas.map((respuesta) => leerRespuesta<unknown>(respuesta))
    );

    const cuentasBancarias = datosCuentas as CuentaBancaria[];

    setIngresos(datosIngresos as Ingreso[]);
    setEgresos(datosEgresos as Egreso[]);
    setArqueos(datosArqueos as Arqueo[]);
    setCuentas(cuentasBancarias);
    setMovimientos(datosMovimientos as MovimientoBancario[]);
    setCuentasContables(datosCuentasContables as CuentaContable[]);

    setAsociaciones((anteriores) => {
      const nuevas = { ...anteriores };

      for (const cuenta of cuentasBancarias) {
        if (!(cuenta.id in nuevas)) {
          nuevas[cuenta.id] = cuenta.cuentaContableId ?? "";
        }
      }

      return nuevas;
    });
  }, []);

  useEffect(() => {
    cargarDatos()
      .catch((e: Error) => setError(e.message))
      .finally(() => setCargando(false));
  }, [cargarDatos]);

  async function ejecutar(
    ruta: string,
    metodo: "POST" | "PATCH",
    datos: Record<string, unknown>,
    mensajeExito: string
  ) {
    setError("");
    setMensaje("");
    setProcesando(true);

    try {
      const respuesta = await fetch(ruta, {
        method: metodo,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos),
      });

      await leerRespuesta<unknown>(respuesta);
      await cargarDatos();
      setMensaje(mensajeExito);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ocurrió un error.");
      return false;
    } finally {
      setProcesando(false);
    }
  }

  const ingresosTotales = useMemo(
    () => ingresos.reduce((total, item) => total + Number(item.monto), 0),
    [ingresos]
  );

  const egresosPagados = useMemo(
    () =>
      egresos
        .filter((item) => item.estado === "Pagado")
        .reduce((total, item) => total + Number(item.monto), 0),
    [egresos]
  );

  const egresosPendientes = useMemo(
    () =>
      egresos
        .filter((item) => item.estado === "Pendiente")
        .reduce((total, item) => total + Number(item.monto), 0),
    [egresos]
  );

  const saldoOperativo = ingresosTotales - egresosPagados;

  const cuentasContablesDisponibles = cuentasContables.filter(
    (cuenta) =>
      cuenta.activa &&
      cuenta.aceptaMovimientos &&
      cuenta.tipo === "Activo"
  );

  function opcionesContables(cuentaBancariaId?: string) {
    return cuentasContablesDisponibles.filter((cuenta) => {
      const vinculadaAotraCuenta = cuentas.some(
        (bancaria) =>
          bancaria.id !== cuentaBancariaId &&
          bancaria.cuentaContableId === cuenta.id
      );

      return !vinculadaAotraCuenta;
    });
  }

  function nombreCuentaContable(cuentaContableId: string | null) {
    if (!cuentaContableId) return "Sin asociación contable";

    const cuenta = cuentasContables.find(
      (item) => item.id === cuentaContableId
    );

    return cuenta
      ? `${cuenta.codigo} - ${cuenta.nombre}`
      : "Cuenta contable no disponible";
  }

  function saldoCaja(caja: string, fechaDesde?: string) {
    const entradas = ingresos
      .filter(
        (item) =>
          item.destino === caja &&
          (!fechaDesde || item.fecha >= fechaDesde)
      )
      .reduce((total, item) => total + Number(item.monto), 0);

    const salidas = egresos
      .filter(
        (item) =>
          item.destino === caja &&
          item.estado === "Pagado" &&
          (!fechaDesde || item.fecha >= fechaDesde)
      )
      .reduce((total, item) => total + Number(item.monto), 0);

    return entradas - salidas;
  }

  function saldoCuenta(cuenta: CuentaBancaria) {
    const saldoMovimientos = movimientos
      .filter((item) => item.cuentaId === cuenta.id)
      .reduce(
        (total, item) =>
          total +
          (item.tipo === "Depósito"
            ? Number(item.monto)
            : -Number(item.monto)),
        0
      );

    const entradas = ingresos
      .filter((item) => item.cuentaId === cuenta.id)
      .reduce((total, item) => total + Number(item.monto), 0);

    const salidas = egresos
      .filter(
        (item) =>
          item.cuentaId === cuenta.id && item.estado === "Pagado"
      )
      .reduce((total, item) => total + Number(item.monto), 0);

    return Number(cuenta.saldoInicial) + saldoMovimientos + entradas - salidas;
  }

  async function registrarIngreso(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (ingreso.destino === "Cuenta bancaria" && !ingreso.cuentaId) {
      setError("Selecciona la cuenta bancaria de destino.");
      return;
    }

    const ok = await ejecutar(
      "/api/caja-bancos/ingresos",
      "POST",
      {
        ...ingreso,
        monto: Number(ingreso.monto),
        cuentaId: ingreso.destino === "Cuenta bancaria" ? ingreso.cuentaId : null,
      },
      "Ingreso registrado correctamente."
    );

    if (ok) {
      setIngreso({
        fecha: HOY,
        tipo: "Venta",
        origen: "",
        destino: "Caja principal",
        monto: "",
        referencia: "",
        observaciones: "",
        cuentaId: "",
      });
    }
  }

  async function registrarEgreso(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (egreso.destino === "Cuenta bancaria" && !egreso.cuentaId) {
      setError("Selecciona la cuenta bancaria de origen.");
      return;
    }

    const ok = await ejecutar(
      "/api/caja-bancos/egresos",
      "POST",
      {
        ...egreso,
        monto: Number(egreso.monto),
        cuentaId: egreso.destino === "Cuenta bancaria" ? egreso.cuentaId : null,
      },
      "Egreso registrado correctamente."
    );

    if (ok) {
      setEgreso({
        fecha: HOY,
        tipo: "Operativo",
        concepto: "",
        responsable: "",
        destino: "Caja principal",
        monto: "",
        autorizacion: "Directo",
        referencia: "",
        observaciones: "",
        cuentaId: "",
      });
    }
  }

  async function cambiarEstadoEgreso(item: Egreso, accion: string) {
    return ejecutar(
      "/api/caja-bancos/egresos",
      "PATCH",
      { id: item.id, accion },
      "Estado del egreso actualizado."
    );
  }

  async function abrirCaja(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const ok = await ejecutar(
      "/api/caja-bancos/arqueos",
      "POST",
      {
        caja: apertura.caja,
        responsableApertura: apertura.responsableApertura,
        saldoInicial: Number(apertura.saldoInicial),
      },
      "Caja abierta correctamente."
    );

    if (ok) {
      setApertura({
        caja: "Caja principal",
        responsableApertura: "",
        saldoInicial: "",
      });
    }
  }

  async function cerrarCaja(e: React.FormEvent<HTMLFormElement>, item: Arqueo) {
    e.preventDefault();

    const valor = cierre[item.id];

    if (valor === undefined || valor === "") {
      setError("Introduce el dinero contado para cerrar la caja.");
      return;
    }

    const ok = await ejecutar(
      "/api/caja-bancos/arqueos",
      "PATCH",
      {
        id: item.id,
        responsableCierre: "Administrador General",
        dineroContado: Number(valor),
      },
      "Arqueo cerrado correctamente."
    );

    if (ok) {
      setCierre((anterior) => {
        const copia = { ...anterior };
        delete copia[item.id];
        return copia;
      });
    }
  }

  async function registrarCuenta(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const ok = await ejecutar(
      "/api/caja-bancos/cuentas",
      "POST",
      {
        ...nuevaCuenta,
        saldoInicial: Number(nuevaCuenta.saldoInicial),
        cuentaContableId: nuevaCuenta.cuentaContableId || null,
      },
      "Cuenta bancaria registrada."
    );

    if (ok) {
      setNuevaCuenta({
        banco: "",
        nombre: "",
        tipo: "Caja de ahorro",
        titular: "ÁNGELES S.R.L.",
        moneda: "BOB",
        saldoInicial: "",
        cuentaContableId: "",
      });
    }
  }

  async function guardarAsociacionContable(cuenta: CuentaBancaria) {
    const cuentaContableId = asociaciones[cuenta.id] || null;

    if (cuentaContableId === cuenta.cuentaContableId) {
      setMensaje("La asociación contable no tiene cambios.");
      setError("");
      return;
    }

    await ejecutar(
      "/api/caja-bancos/cuentas",
      "PATCH",
      {
        id: cuenta.id,
        cuentaContableId,
      },
      "Asociación contable actualizada correctamente."
    );
  }

  async function cambiarEstadoCuenta(cuenta: CuentaBancaria) {
    await ejecutar(
      "/api/caja-bancos/cuentas",
      "PATCH",
      { id: cuenta.id, activa: !cuenta.activa },
      cuenta.activa ? "Cuenta desactivada." : "Cuenta activada."
    );
  }

  async function registrarMovimiento(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const cuenta = cuentas.find((item) => item.id === nuevoMovimiento.cuentaId);

    if (!cuenta) {
      setError("Selecciona una cuenta bancaria válida.");
      return;
    }

    const monto = Number(nuevoMovimiento.monto);

    if (
      nuevoMovimiento.tipo === "Retiro" &&
      monto > saldoCuenta(cuenta)
    ) {
      setError("El retiro supera el saldo disponible calculado.");
      return;
    }

    const ok = await ejecutar(
      "/api/caja-bancos/movimientos-bancarios",
      "POST",
      { ...nuevoMovimiento, monto },
      "Movimiento bancario registrado."
    );

    if (ok) {
      setNuevoMovimiento({
        cuentaId: "",
        fecha: HOY,
        tipo: "Depósito",
        concepto: "",
        monto: "",
      });
    }
  }

  const pestañas: Pestaña[] = [
    "Resumen",
    "Ingresos",
    "Egresos",
    "Movimientos",
    "Arqueos",
    "Cuentas",
  ];

  const abiertas = arqueos.filter((item) => item.estado === "Abierto");
  const cuentasActivas = cuentas.filter((item) => item.activa);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Caja y bancos</h1>
          <p className="mt-1 text-sm text-gray-500">
            Administración y control de ingresos, egresos y cuentas bancarias.
          </p>
        </div>

        <button
          type="button"
          className={botonSecundario}
          onClick={() => {
            setCargando(true);
            cargarDatos()
              .catch((e: Error) => setError(e.message))
              .finally(() => setCargando(false));
          }}
          disabled={cargando}
        >
          {cargando ? "Actualizando..." : "Actualizar datos"}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
          <button
            type="button"
            className="ml-3 font-bold"
            onClick={() => setError("")}
          >
            Cerrar
          </button>
        </div>
      )}

      {mensaje && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {mensaje}
          <button
            type="button"
            className="ml-3 font-bold"
            onClick={() => setMensaje("")}
          >
            Cerrar
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        {pestañas.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setPestaña(item)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              pestaña === item
                ? "bg-blue-700 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {cargando ? (
        <div className="py-16 text-center text-gray-500">
          Cargando información desde la base de datos...
        </div>
      ) : (
        <>
          {pestaña === "Resumen" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className={tarjeta}>
                  <p className="text-sm text-gray-500">Ingresos registrados</p>
                  <p className="mt-2 text-2xl font-bold text-green-700">
                    {dinero(ingresosTotales)}
                  </p>
                </div>
                <div className={tarjeta}>
                  <p className="text-sm text-gray-500">Egresos pagados</p>
                  <p className="mt-2 text-2xl font-bold text-red-700">
                    {dinero(egresosPagados)}
                  </p>
                </div>
                <div className={tarjeta}>
                  <p className="text-sm text-gray-500">Saldo operativo</p>
                  <p className="mt-2 text-2xl font-bold text-blue-700">
                    {dinero(saldoOperativo)}
                  </p>
                </div>
                <div className={tarjeta}>
                  <p className="text-sm text-gray-500">Egresos pendientes</p>
                  <p className="mt-2 text-2xl font-bold text-orange-600">
                    {dinero(egresosPendientes)}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className={tarjeta}>
                  <p className="text-sm text-gray-500">Ingresos registrados</p>
                  <p className="mt-1 text-2xl font-semibold">{ingresos.length}</p>
                </div>
                <div className={tarjeta}>
                  <p className="text-sm text-gray-500">Egresos registrados</p>
                  <p className="mt-1 text-2xl font-semibold">{egresos.length}</p>
                </div>
                <div className={tarjeta}>
                  <p className="text-sm text-gray-500">Cajas abiertas</p>
                  <p className="mt-1 text-2xl font-semibold">{abiertas.length}</p>
                </div>
              </div>

              <div className={tarjeta}>
                <h2 className="mb-4 text-lg font-semibold text-gray-800">
                  Cuentas bancarias
                </h2>
                {cuentasActivas.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    No existen cuentas bancarias activas.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b bg-gray-50 text-gray-600">
                        <tr>
                          <th className="p-3">Banco</th>
                          <th className="p-3">Cuenta</th>
                          <th className="p-3">Moneda</th>
                          <th className="p-3 text-right">Saldo calculado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cuentasActivas.map((cuenta) => (
                          <tr key={cuenta.id} className="border-b last:border-0">
                            <td className="p-3">{cuenta.banco}</td>
                            <td className="p-3">{cuenta.nombre || cuenta.tipo}</td>
                            <td className="p-3">{cuenta.moneda}</td>
                            <td className="p-3 text-right font-semibold">
                              {dinero(saldoCuenta(cuenta), cuenta.moneda)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className={tarjeta}>
                <h2 className="mb-4 text-lg font-semibold text-gray-800">
                  Últimos ingresos
                </h2>
                {ingresos.length === 0 ? (
                  <p className="text-sm text-gray-500">No hay ingresos registrados.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b bg-gray-50">
                        <tr>
                          <th className="p-3">Fecha</th>
                          <th className="p-3">Origen</th>
                          <th className="p-3">Destino</th>
                          <th className="p-3 text-right">Monto</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...ingresos].slice(-5).reverse().map((item) => (
                          <tr key={item.id} className="border-b last:border-0">
                            <td className="p-3">{item.fecha}</td>
                            <td className="p-3">{item.origen}</td>
                            <td className="p-3">{item.destino}</td>
                            <td className="p-3 text-right font-medium text-green-700">
                              {dinero(item.monto)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {pestaña === "Ingresos" && (
            <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
              <form onSubmit={registrarIngreso} className={`${tarjeta} space-y-4`}>
                <h2 className="text-lg font-semibold">Registrar ingreso</h2>

                <label className="block text-sm">
                  Fecha
                  <input
                    type="date"
                    className={campo}
                    value={ingreso.fecha}
                    onChange={(e) => setIngreso({ ...ingreso, fecha: e.target.value })}
                    required
                  />
                </label>

                <label className="block text-sm">
                  Tipo de ingreso
                  <select
                    className={campo}
                    value={ingreso.tipo}
                    onChange={(e) => setIngreso({ ...ingreso, tipo: e.target.value })}
                  >
                    <option>Venta</option>
                    <option>Servicio</option>
                    <option>Préstamo</option>
                    <option>Recuperación</option>
                    <option>Otro</option>
                  </select>
                </label>

                <label className="block text-sm">
                  Origen
                  <input
                    className={campo}
                    value={ingreso.origen}
                    onChange={(e) => setIngreso({ ...ingreso, origen: e.target.value })}
                    placeholder="Cliente, concepto u origen"
                    required
                  />
                </label>

                <label className="block text-sm">
                  Destino
                  <select
                    className={campo}
                    value={ingreso.destino}
                    onChange={(e) =>
                      setIngreso({ ...ingreso, destino: e.target.value, cuentaId: "" })
                    }
                  >
                    <option>Caja principal</option>
                    <option>Caja secundaria</option>
                    <option>Cuenta bancaria</option>
                  </select>
                </label>

                {ingreso.destino === "Cuenta bancaria" && (
                  <label className="block text-sm">
                    Cuenta bancaria
                    <select
                      className={campo}
                      value={ingreso.cuentaId}
                      onChange={(e) => setIngreso({ ...ingreso, cuentaId: e.target.value })}
                      required
                    >
                      <option value="">Seleccionar cuenta</option>
                      {cuentasActivas.map((cuenta) => (
                        <option key={cuenta.id} value={cuenta.id}>
                          {cuenta.banco} - {cuenta.nombre || cuenta.tipo}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="block text-sm">
                  Monto (Bs)
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className={campo}
                    value={ingreso.monto}
                    onChange={(e) => setIngreso({ ...ingreso, monto: e.target.value })}
                    required
                  />
                </label>

                <label className="block text-sm">
                  Referencia
                  <input
                    className={campo}
                    value={ingreso.referencia}
                    onChange={(e) => setIngreso({ ...ingreso, referencia: e.target.value })}
                  />
                </label>

                <label className="block text-sm">
                  Observaciones
                  <textarea
                    className={campo}
                    rows={2}
                    value={ingreso.observaciones}
                    onChange={(e) => setIngreso({ ...ingreso, observaciones: e.target.value })}
                  />
                </label>

                <button className={boton} disabled={procesando}>
                  {procesando ? "Guardando..." : "Registrar ingreso"}
                </button>
              </form>

              <div className={tarjeta}>
                <h2 className="mb-4 text-lg font-semibold">Historial de ingresos</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-gray-50">
                      <tr>
                        <th className="p-3">Fecha</th>
                        <th className="p-3">Tipo</th>
                        <th className="p-3">Origen</th>
                        <th className="p-3">Destino</th>
                        <th className="p-3 text-right">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ingresos.map((item) => (
                        <tr key={item.id} className="border-b last:border-0">
                          <td className="p-3">{item.fecha}</td>
                          <td className="p-3">{item.tipo}</td>
                          <td className="p-3">{item.origen}</td>
                          <td className="p-3">{item.destino}</td>
                          <td className="p-3 text-right font-medium">{dinero(item.monto)}</td>
                        </tr>
                      ))}
                      {ingresos.length === 0 && (
                        <tr>
                          <td colSpan={5} className="p-6 text-center text-gray-500">
                            No hay ingresos registrados.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {pestaña === "Egresos" && (
            <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
              <form onSubmit={registrarEgreso} className={`${tarjeta} space-y-4`}>
                <h2 className="text-lg font-semibold">Registrar egreso</h2>

                <label className="block text-sm">
                  Fecha
                  <input
                    type="date"
                    className={campo}
                    value={egreso.fecha}
                    onChange={(e) => setEgreso({ ...egreso, fecha: e.target.value })}
                    required
                  />
                </label>

                <label className="block text-sm">
                  Tipo
                  <select
                    className={campo}
                    value={egreso.tipo}
                    onChange={(e) => setEgreso({ ...egreso, tipo: e.target.value })}
                  >
                    <option>Operativo</option>
                    <option>Administrativo</option>
                    <option>Logístico</option>
                    <option>Personal</option>
                    <option>Servicios básicos</option>
                    <option>Otro</option>
                  </select>
                </label>

                <label className="block text-sm">
                  Concepto
                  <input
                    className={campo}
                    value={egreso.concepto}
                    onChange={(e) => setEgreso({ ...egreso, concepto: e.target.value })}
                    required
                  />
                </label>

                <label className="block text-sm">
                  Responsable
                  <input
                    className={campo}
                    value={egreso.responsable}
                    onChange={(e) => setEgreso({ ...egreso, responsable: e.target.value })}
                    required
                  />
                </label>

                <label className="block text-sm">
                  Origen de fondos
                  <select
                    className={campo}
                    value={egreso.destino}
                    onChange={(e) =>
                      setEgreso({ ...egreso, destino: e.target.value, cuentaId: "" })
                    }
                  >
                    <option>Caja principal</option>
                    <option>Caja secundaria</option>
                    <option>Cuenta bancaria</option>
                  </select>
                </label>

                {egreso.destino === "Cuenta bancaria" && (
                  <label className="block text-sm">
                    Cuenta bancaria
                    <select
                      className={campo}
                      value={egreso.cuentaId}
                      onChange={(e) => setEgreso({ ...egreso, cuentaId: e.target.value })}
                      required
                    >
                      <option value="">Seleccionar cuenta</option>
                      {cuentasActivas.map((cuenta) => (
                        <option key={cuenta.id} value={cuenta.id}>
                          {cuenta.banco} - {cuenta.nombre || cuenta.tipo}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="block text-sm">
                  Monto (Bs)
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className={campo}
                    value={egreso.monto}
                    onChange={(e) => setEgreso({ ...egreso, monto: e.target.value })}
                    required
                  />
                </label>

                <label className="block text-sm">
                  Autorización
                  <select
                    className={campo}
                    value={egreso.autorizacion}
                    onChange={(e) => setEgreso({ ...egreso, autorizacion: e.target.value })}
                  >
                    <option>Directo</option>
                    <option>Requiere autorización</option>
                  </select>
                </label>

                <label className="block text-sm">
                  Referencia
                  <input
                    className={campo}
                    value={egreso.referencia}
                    onChange={(e) => setEgreso({ ...egreso, referencia: e.target.value })}
                  />
                </label>

                <label className="block text-sm">
                  Observaciones
                  <textarea
                    className={campo}
                    rows={2}
                    value={egreso.observaciones}
                    onChange={(e) => setEgreso({ ...egreso, observaciones: e.target.value })}
                  />
                </label>

                <button className={boton} disabled={procesando}>
                  {procesando ? "Guardando..." : "Registrar egreso"}
                </button>
              </form>

              <div className={tarjeta}>
                <h2 className="mb-4 text-lg font-semibold">Historial de egresos</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-gray-50">
                      <tr>
                        <th className="p-3">Fecha</th>
                        <th className="p-3">Concepto</th>
                        <th className="p-3">Responsable</th>
                        <th className="p-3 text-right">Monto</th>
                        <th className="p-3">Estado</th>
                        <th className="p-3">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {egresos.map((item) => (
                        <tr key={item.id} className="border-b last:border-0">
                          <td className="p-3">{item.fecha}</td>
                          <td className="p-3">{item.concepto}</td>
                          <td className="p-3">{item.responsable}</td>
                          <td className="p-3 text-right">{dinero(item.monto)}</td>
                          <td className="p-3">
                            <span
                              className={`rounded-full px-2 py-1 text-xs font-medium ${
                                item.estado === "Pagado"
                                  ? "bg-green-100 text-green-700"
                                  : item.estado === "Pendiente"
                                    ? "bg-orange-100 text-orange-700"
                                    : item.estado === "Aprobado"
                                      ? "bg-blue-100 text-blue-700"
                                      : "bg-red-100 text-red-700"
                              }`}
                            >
                              {item.estado}
                            </span>
                          </td>
                          <td className="p-3">
                            <div className="flex flex-wrap gap-2">
                              {item.estado === "Pendiente" && (
                                <>
                                  <button
                                    type="button"
                                    className="text-xs font-medium text-blue-700 hover:underline"
                                    disabled={procesando}
                                    onClick={() => cambiarEstadoEgreso(item, "aprobar")}
                                  >
                                    Aprobar
                                  </button>
                                  <button
                                    type="button"
                                    className="text-xs font-medium text-red-700 hover:underline"
                                    disabled={procesando}
                                    onClick={() => cambiarEstadoEgreso(item, "rechazar")}
                                  >
                                    Rechazar
                                  </button>
                                </>
                              )}
                              {item.estado === "Aprobado" && (
                                <button
                                  type="button"
                                  className="text-xs font-medium text-green-700 hover:underline"
                                  disabled={procesando}
                                  onClick={() => cambiarEstadoEgreso(item, "pagar")}
                                >
                                  Registrar pago
                                </button>
                              )}
                              {item.estado === "Rechazado" && (
                                <span className="text-xs text-gray-400">Sin acciones</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {egresos.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-gray-500">
                            No hay egresos registrados.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {pestaña === "Movimientos" && (
            <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
              <form onSubmit={registrarMovimiento} className={`${tarjeta} space-y-4`}>
                <h2 className="text-lg font-semibold">Registrar movimiento bancario</h2>

                <label className="block text-sm">
                  Cuenta bancaria
                  <select
                    className={campo}
                    value={nuevoMovimiento.cuentaId}
                    onChange={(e) =>
                      setNuevoMovimiento({ ...nuevoMovimiento, cuentaId: e.target.value })
                    }
                    required
                  >
                    <option value="">Seleccionar cuenta</option>
                    {cuentasActivas.map((cuenta) => (
                      <option key={cuenta.id} value={cuenta.id}>
                        {cuenta.banco} - {cuenta.nombre || cuenta.tipo}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-sm">
                  Fecha
                  <input
                    type="date"
                    className={campo}
                    value={nuevoMovimiento.fecha}
                    onChange={(e) =>
                      setNuevoMovimiento({ ...nuevoMovimiento, fecha: e.target.value })
                    }
                    required
                  />
                </label>

                <label className="block text-sm">
                  Tipo de movimiento
                  <select
                    className={campo}
                    value={nuevoMovimiento.tipo}
                    onChange={(e) =>
                      setNuevoMovimiento({ ...nuevoMovimiento, tipo: e.target.value })
                    }
                  >
                    <option>Depósito</option>
                    <option>Retiro</option>
                  </select>
                </label>

                <label className="block text-sm">
                  Concepto
                  <input
                    className={campo}
                    value={nuevoMovimiento.concepto}
                    onChange={(e) =>
                      setNuevoMovimiento({ ...nuevoMovimiento, concepto: e.target.value })
                    }
                    required
                  />
                </label>

                <label className="block text-sm">
                  Monto
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className={campo}
                    value={nuevoMovimiento.monto}
                    onChange={(e) =>
                      setNuevoMovimiento({ ...nuevoMovimiento, monto: e.target.value })
                    }
                    required
                  />
                </label>

                {nuevoMovimiento.cuentaId && (
                  <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
                    Saldo calculado:{" "}
                    <strong>
                      {(() => {
                        const cuenta = cuentas.find(
                          (item) => item.id === nuevoMovimiento.cuentaId
                        );
                        return cuenta
                          ? dinero(saldoCuenta(cuenta), cuenta.moneda)
                          : "—";
                      })()}
                    </strong>
                  </div>
                )}

                <button className={boton} disabled={procesando}>
                  {procesando ? "Guardando..." : "Registrar movimiento"}
                </button>
              </form>

              <div className={tarjeta}>
                <h2 className="mb-4 text-lg font-semibold">
                  Historial de movimientos bancarios
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-gray-50">
                      <tr>
                        <th className="p-3">Fecha</th>
                        <th className="p-3">Banco</th>
                        <th className="p-3">Cuenta</th>
                        <th className="p-3">Tipo</th>
                        <th className="p-3">Concepto</th>
                        <th className="p-3 text-right">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movimientos.map((item) => (
                        <tr key={item.id} className="border-b last:border-0">
                          <td className="p-3">{item.fecha}</td>
                          <td className="p-3">{item.banco}</td>
                          <td className="p-3">{item.cuenta}</td>
                          <td className="p-3">{item.tipo}</td>
                          <td className="p-3">{item.concepto}</td>
                          <td className="p-3 text-right">{dinero(item.monto)}</td>
                        </tr>
                      ))}
                      {movimientos.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-gray-500">
                            No hay movimientos bancarios registrados.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {pestaña === "Arqueos" && (
            <div className="space-y-6">
              <form
                onSubmit={abrirCaja}
                className={`${tarjeta} grid gap-4 md:grid-cols-4 md:items-end`}
              >
                <div>
                  <label className="block text-sm">Caja</label>
                  <select
                    className={campo}
                    value={apertura.caja}
                    onChange={(e) => setApertura({ ...apertura, caja: e.target.value })}
                  >
                    <option>Caja principal</option>
                    <option>Caja secundaria</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm">Responsable de apertura</label>
                  <input
                    className={campo}
                    value={apertura.responsableApertura}
                    onChange={(e) =>
                      setApertura({ ...apertura, responsableApertura: e.target.value })
                    }
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm">Saldo inicial (Bs)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={campo}
                    value={apertura.saldoInicial}
                    onChange={(e) => setApertura({ ...apertura, saldoInicial: e.target.value })}
                    required
                  />
                </div>

                <button className={boton} disabled={procesando}>Abrir caja</button>
              </form>

              <div className={tarjeta}>
                <h2 className="mb-4 text-lg font-semibold">
                  Cierres y arqueos de caja
                </h2>
                <div className="space-y-4">
                  {arqueos.map((item) => {
                    const movimientosCaja = saldoCaja(
                      item.caja,
                      item.fechaApertura.slice(0, 10)
                    );
                    const esperado = Number(item.saldoInicial) + movimientosCaja;

                    return (
                      <div key={item.id} className="rounded-lg border border-gray-200 p-4">
                        <div className="flex flex-wrap justify-between gap-3">
                          <div>
                            <h3 className="font-semibold text-gray-900">{item.caja}</h3>
                            <p className="mt-1 text-xs text-gray-500">
                              Apertura: {new Date(item.fechaApertura).toLocaleString("es-BO")}
                            </p>
                            <p className="text-xs text-gray-500">
                              Responsable: {item.responsableApertura}
                            </p>
                          </div>
                          <span
                            className={`h-fit rounded-full px-3 py-1 text-xs font-medium ${
                              item.estado === "Abierto"
                                ? "bg-green-100 text-green-700"
                                : "bg-gray-100 text-gray-700"
                            }`}
                          >
                            {item.estado}
                          </span>
                        </div>

                        <div className="mt-4 grid gap-3 sm:grid-cols-3">
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">Saldo inicial</p>
                            <p className="font-semibold">{dinero(item.saldoInicial)}</p>
                          </div>
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">Saldo esperado</p>
                            <p className="font-semibold">
                              {dinero(
                                item.estado === "Cerrado"
                                  ? Number(item.saldoEsperado || 0)
                                  : esperado
                              )}
                            </p>
                          </div>
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">Diferencia</p>
                            <p className="font-semibold">
                              {item.estado === "Cerrado"
                                ? dinero(Number(item.diferencia || 0))
                                : "Pendiente"}
                            </p>
                          </div>
                        </div>

                        {item.estado === "Abierto" && (
                          <form
                            onSubmit={(e) => cerrarCaja(e, item)}
                            className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
                          >
                            <label className="flex-1 text-sm">
                              Dinero contado (Bs)
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                className={campo}
                                value={cierre[item.id] || ""}
                                onChange={(e) =>
                                  setCierre({ ...cierre, [item.id]: e.target.value })
                                }
                                required
                              />
                            </label>
                            <button className={boton} disabled={procesando}>
                              Cerrar y registrar arqueo
                            </button>
                          </form>
                        )}

                        {item.estado === "Cerrado" && (
                          <p className="mt-3 text-sm text-gray-500">
                            Contado: {dinero(Number(item.dineroContado || 0))}
                            {" · "}Responsable de cierre: {item.responsableCierre || "—"}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {arqueos.length === 0 && (
                    <p className="py-6 text-center text-sm text-gray-500">
                      Todavía no hay aperturas ni arqueos registrados.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {pestaña === "Cuentas" && (
            <div className="space-y-6">
              <form
                onSubmit={registrarCuenta}
                className={`${tarjeta} grid gap-4 md:grid-cols-3`}
              >
                <h2 className="md:col-span-3 text-lg font-semibold">
                  Registrar cuenta bancaria
                </h2>

                <label className="block text-sm">
                  Banco
                  <input
                    className={campo}
                    value={nuevaCuenta.banco}
                    onChange={(e) => setNuevaCuenta({ ...nuevaCuenta, banco: e.target.value })}
                    required
                  />
                </label>

                <label className="block text-sm">
                  Nombre o alias de la cuenta
                  <input
                    className={campo}
                    value={nuevaCuenta.nombre}
                    onChange={(e) => setNuevaCuenta({ ...nuevaCuenta, nombre: e.target.value })}
                    placeholder="Ej. Cuenta principal"
                  />
                </label>

                <label className="block text-sm">
                  Tipo de cuenta
                  <select
                    className={campo}
                    value={nuevaCuenta.tipo}
                    onChange={(e) => setNuevaCuenta({ ...nuevaCuenta, tipo: e.target.value })}
                  >
                    <option>Caja de ahorro</option>
                    <option>Cuenta corriente</option>
                    <option>Cuenta digital</option>
                  </select>
                </label>

                <label className="block text-sm">
                  Titular
                  <input
                    className={campo}
                    value={nuevaCuenta.titular}
                    onChange={(e) => setNuevaCuenta({ ...nuevaCuenta, titular: e.target.value })}
                    required
                  />
                </label>

                <label className="block text-sm">
                  Moneda
                  <select
                    className={campo}
                    value={nuevaCuenta.moneda}
                    onChange={(e) => setNuevaCuenta({ ...nuevaCuenta, moneda: e.target.value })}
                  >
                    <option value="BOB">Bolivianos (BOB)</option>
                    <option value="USD">Dólares (USD)</option>
                  </select>
                </label>

                <label className="block text-sm">
                  Saldo inicial
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={campo}
                    value={nuevaCuenta.saldoInicial}
                    onChange={(e) =>
                      setNuevaCuenta({ ...nuevaCuenta, saldoInicial: e.target.value })
                    }
                    required
                  />
                </label>

                <label className="block text-sm md:col-span-2">
                  Cuenta contable asociada (opcional)
                  <select
                    className={campo}
                    value={nuevaCuenta.cuentaContableId}
                    onChange={(e) =>
                      setNuevaCuenta({ ...nuevaCuenta, cuentaContableId: e.target.value })
                    }
                  >
                    <option value="">Sin asociación contable</option>
                    {opcionesContables().map((cuenta) => (
                      <option key={cuenta.id} value={cuenta.id}>
                        {cuenta.codigo} - {cuenta.nombre}
                      </option>
                    ))}
                  </select>
                  <span className="mt-1 block text-xs text-gray-500">
                    Solo aparecen cuentas de Activo activas que aceptan movimientos
                    y que no están vinculadas a otra cuenta bancaria.
                  </span>
                </label>

                <div className="flex items-end">
                  <button className={boton} disabled={procesando}>
                    Registrar cuenta
                  </button>
                </div>
              </form>

              <div className={tarjeta}>
                <h2 className="mb-4 text-lg font-semibold">
                  Cuentas bancarias registradas
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-gray-50">
                      <tr>
                        <th className="p-3">Banco</th>
                        <th className="p-3">Nombre</th>
                        <th className="p-3">Tipo</th>
                        <th className="p-3">Titular</th>
                        <th className="p-3">Moneda</th>
                        <th className="p-3 text-right">Saldo calculado</th>
                        <th className="p-3">Cuenta contable</th>
                        <th className="p-3">Estado</th>
                        <th className="p-3">Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cuentas.map((cuenta) => (
                        <tr key={cuenta.id} className="border-b last:border-0 align-top">
                          <td className="p-3">{cuenta.banco}</td>
                          <td className="p-3">{cuenta.nombre || "—"}</td>
                          <td className="p-3">{cuenta.tipo}</td>
                          <td className="p-3">{cuenta.titular}</td>
                          <td className="p-3">{cuenta.moneda}</td>
                          <td className="p-3 text-right font-semibold">
                            {dinero(saldoCuenta(cuenta), cuenta.moneda)}
                          </td>
                          <td className="min-w-64 p-3">
                            <select
                              className={campo}
                              value={asociaciones[cuenta.id] ?? cuenta.cuentaContableId ?? ""}
                              onChange={(e) =>
                                setAsociaciones({
                                  ...asociaciones,
                                  [cuenta.id]: e.target.value,
                                })
                              }
                              disabled={procesando}
                            >
                              <option value="">Sin asociación contable</option>
                              {opcionesContables(cuenta.id).map((contable) => (
                                <option key={contable.id} value={contable.id}>
                                  {contable.codigo} - {contable.nombre}
                                </option>
                              ))}
                            </select>
                            <p className="mt-1 text-xs text-gray-500">
                              Actual: {nombreCuentaContable(cuenta.cuentaContableId)}
                            </p>
                            <button
                              type="button"
                              className="mt-2 text-xs font-semibold text-blue-700 hover:underline disabled:opacity-50"
                              disabled={
                                procesando ||
                                (asociaciones[cuenta.id] ?? cuenta.cuentaContableId ?? "") ===
                                  (cuenta.cuentaContableId ?? "")
                              }
                              onClick={() => guardarAsociacionContable(cuenta)}
                            >
                              Guardar asociación
                            </button>
                          </td>
                          <td className="p-3">
                            {cuenta.activa ? "Activa" : "Inactiva"}
                          </td>
                          <td className="p-3">
                            <button
                              type="button"
                              className="text-xs font-medium text-blue-700 hover:underline"
                              disabled={procesando}
                              onClick={() => cambiarEstadoCuenta(cuenta)}
                            >
                              {cuenta.activa ? "Desactivar" : "Activar"}
                            </button>
                          </td>
                        </tr>
                      ))}
                      {cuentas.length === 0 && (
                        <tr>
                          <td colSpan={9} className="p-6 text-center text-gray-500">
                            No hay cuentas bancarias registradas.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
