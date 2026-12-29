
"use client";

import { useCallback, useEffect, useState } from "react";

type Cuenta = {
  id: string;
  codigo: string;
  nombre: string;
  tipo: string;
  activa: boolean;
  aceptaMovimientos: boolean;
};

type Configuracion = {
  id: string;
  clave: string;
  nombre: string;
  descripcion: string | null;
  cuentaId: string;
  activa: boolean;
  cuenta: Cuenta;
};

type Definicion = {
  clave: string;
  nombre: string;
  descripcion: string;
  tipoCuenta: string;
};

const secciones: {
  titulo: string;
  descripcion: string;
  configuraciones: Definicion[];
}[] = [
  {
    titulo: "Caja",
    descripcion: "Cuenta utilizada como contraparte de las operaciones realizadas en efectivo.",
    configuraciones: [
      {
        clave: "CAJA_PRINCIPAL",
        nombre: "Caja principal",
        descripcion: "Cuenta contable para ingresos y egresos realizados en caja.",
        tipoCuenta: "Activo",
      },
    ],
  },
  {
    titulo: "Ingresos",
    descripcion: "Cuentas utilizadas para registrar contablemente los ingresos recibidos.",
    configuraciones: [
      {
        clave: "INGRESO_VENTA",
        nombre: "Ingresos por ventas",
        descripcion: "Ingresos provenientes de la venta de productos.",
        tipoCuenta: "Ingreso",
      },
      {
        clave: "INGRESO_SERVICIO",
        nombre: "Ingresos por servicios",
        descripcion: "Ingresos provenientes de servicios prestados.",
        tipoCuenta: "Ingreso",
      },
      {
        clave: "PASIVO_PRESTAMO_RECIBIDO",
        nombre: "Préstamos recibidos",
        descripcion: "Obligaciones por préstamos recibidos de terceros.",
        tipoCuenta: "Pasivo",
      },
      {
        clave: "INGRESO_RECUPERACION",
        nombre: "Recuperaciones",
        descripcion: "Ingresos por recuperación de valores.",
        tipoCuenta: "Ingreso",
      },
      {
        clave: "INGRESO_OTRO",
        nombre: "Otros ingresos",
        descripcion: "Ingresos que no corresponden a las categorías anteriores.",
        tipoCuenta: "Ingreso",
      },
    ],
  },
  {
    titulo: "Egresos",
    descripcion: "Cuentas de gasto utilizadas cuando los egresos son pagados.",
    configuraciones: [
      {
        clave: "EGRESO_OPERATIVO",
        nombre: "Gastos operativos",
        descripcion: "Gastos relacionados con las operaciones de la empresa.",
        tipoCuenta: "Gasto",
      },
      {
        clave: "EGRESO_ADMINISTRATIVO",
        nombre: "Gastos administrativos",
        descripcion: "Gastos relacionados con la administración.",
        tipoCuenta: "Gasto",
      },
      {
        clave: "EGRESO_LOGISTICO",
        nombre: "Gastos logísticos",
        descripcion: "Gastos relacionados con transporte y distribución.",
        tipoCuenta: "Gasto",
      },
      {
        clave: "EGRESO_PERSONAL",
        nombre: "Gastos de personal",
        descripcion: "Gastos relacionados con el personal.",
        tipoCuenta: "Gasto",
      },
      {
        clave: "EGRESO_SERVICIOS_BASICOS",
        nombre: "Servicios básicos",
        descripcion: "Pagos de agua, electricidad, internet y otros servicios básicos.",
        tipoCuenta: "Gasto",
      },
      {
        clave: "EGRESO_OTRO",
        nombre: "Otros egresos",
        descripcion: "Gastos que no corresponden a las categorías anteriores.",
        tipoCuenta: "Gasto",
      },
    ],
  },
];

export default function ConfiguracionContablePage() {
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [configuraciones, setConfiguraciones] = useState<Configuracion[]>([]);
  const [selecciones, setSelecciones] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const [respuestaCuentas, respuestaConfiguraciones] = await Promise.all([
        fetch("/api/contabilidad/plan-cuentas"),
        fetch("/api/contabilidad/configuracion"),
      ]);

      if (!respuestaCuentas.ok || !respuestaConfiguraciones.ok) {
        throw new Error("No se pudieron cargar los datos contables.");
      }

      const datosCuentas = await respuestaCuentas.json();
      const datosConfiguraciones = await respuestaConfiguraciones.json();

      if (!Array.isArray(datosCuentas) || !Array.isArray(datosConfiguraciones)) {
        throw new Error("El servidor devolvió información con un formato incorrecto.");
      }

      setCuentas(datosCuentas);
      setConfiguraciones(datosConfiguraciones);

      const iniciales: Record<string, string> = {};

      datosConfiguraciones.forEach((configuracion: Configuracion) => {
        iniciales[configuracion.clave] = configuracion.cuentaId;
      });

      setSelecciones(iniciales);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ocurrió un error al cargar la configuración."
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  function obtenerCuentas(definicion: Definicion) {
    return cuentas.filter(
      (cuenta) =>
        cuenta.activa &&
        cuenta.aceptaMovimientos &&
        cuenta.tipo === definicion.tipoCuenta
    );
  }

  async function guardarConfiguracion(definicion: Definicion) {
    const cuentaId = selecciones[definicion.clave];

    if (!cuentaId) {
      setError("Selecciona una cuenta contable antes de guardar.");
      setMensaje("");
      return;
    }

    setGuardando(definicion.clave);
    setError("");
    setMensaje("");

    const existente = configuraciones.find(
      (configuracion) => configuracion.clave === definicion.clave
    );

    try {
      const respuesta = await fetch("/api/contabilidad/configuracion", {
        method: existente ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          existente
            ? {
                id: existente.id,
                cuentaId,
                activa: true,
              }
            : {
                clave: definicion.clave,
                nombre: definicion.nombre,
                descripcion: definicion.descripcion,
                cuentaId,
              }
        ),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || resultado.mensaje || "No se pudo guardar la configuración."
        );
      }

      setConfiguraciones((actuales) => {
        const existe = actuales.some((item) => item.clave === definicion.clave);

        if (existe) {
          return actuales.map((item) =>
            item.clave === definicion.clave ? resultado : item
          );
        }

        return [...actuales, resultado];
      });

      setMensaje(`Se guardó correctamente: ${definicion.nombre}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ocurrió un error al guardar."
      );
    } finally {
      setGuardando(null);
    }
  }

  async function cambiarEstado(configuracion: Configuracion) {
    setGuardando(configuracion.clave);
    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch("/api/contabilidad/configuracion", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: configuracion.id,
          activa: !configuracion.activa,
        }),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo cambiar el estado.");
      }

      setConfiguraciones((actuales) =>
        actuales.map((item) =>
          item.id === configuracion.id ? resultado : item
        )
      );

      setMensaje(
        resultado.activa
          ? "La configuración fue activada."
          : "La configuración fue desactivada."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo cambiar el estado."
      );
    } finally {
      setGuardando(null);
    }
  }

  const totalConfiguraciones = secciones.reduce(
    (total, seccion) => total + seccion.configuraciones.length,
    0
  );

  const totalActivas = configuraciones.filter((item) => item.activa).length;

  if (cargando) {
    return (
      <main className="mx-auto max-w-[1400px] px-6 py-10 md:px-10">
        <p className="text-sm text-slate-500">
          Cargando configuración contable...
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1400px] px-6 py-8 md:px-10 md:py-10">
      <div className="mb-8">
        <div className="mb-4 flex items-center gap-2 text-xs text-slate-400">
          <a href="/areas/administracion-finanzas" className="hover:text-[#9b8350]">
            Administración y Finanzas
          </a>
          <span>/</span>
          <a href="/areas/administracion-finanzas/contabilidad" className="hover:text-[#9b8350]">
            Contabilidad
          </a>
          <span>/</span>
          <span className="text-slate-600">Configuración</span>
        </div>

        <p className="text-sm font-medium uppercase tracking-[0.16em] text-[#9b8350]">
          Administración contable
        </p>

        <h1 className="mt-2 text-2xl font-semibold text-[#1b3445] md:text-3xl">
          Configuración contable
        </h1>

        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">
          Define las cuentas del plan contable que utilizará el sistema para
          generar automáticamente los comprobantes de ingresos y egresos.
        </p>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Asignaciones disponibles
          </p>
          <p className="mt-2 text-2xl font-semibold text-[#1b3445]">
            {totalConfiguraciones}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Configuraciones registradas
          </p>
          <p className="mt-2 text-2xl font-semibold text-[#1b3445]">
            {configuraciones.length}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Configuraciones activas
          </p>
          <p className="mt-2 text-2xl font-semibold text-[#1b3445]">
            {totalActivas}
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {mensaje && (
        <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {mensaje}
        </div>
      )}

      <div className="space-y-8">
        {secciones.map((seccion) => (
          <section
            key={seccion.titulo}
            className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"
          >
            <div className="border-b border-slate-100 px-5 py-5 md:px-6">
              <h2 className="text-lg font-semibold text-[#1b3445]">
                {seccion.titulo}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {seccion.descripcion}
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {seccion.configuraciones.map((definicion) => {
                const existente = configuraciones.find(
                  (item) => item.clave === definicion.clave
                );

                const opciones = obtenerCuentas(definicion);
                const seleccionada =
                  selecciones[definicion.clave] || existente?.cuentaId || "";

                const estaGuardando = guardando === definicion.clave;

                return (
                  <div
                    key={definicion.clave}
                    className="grid gap-4 px-5 py-5 md:grid-cols-[1fr_1.2fr_auto] md:items-center md:px-6"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#1b3445]">
                          {definicion.nombre}
                        </h3>

                        {existente && (
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                              existente.activa
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {existente.activa ? "ACTIVA" : "INACTIVA"}
                          </span>
                        )}

                        {!existente && (
                          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
                            PENDIENTE
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {definicion.descripcion}
                      </p>

                      <p className="mt-2 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                        {definicion.clave}
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor={`cuenta-${definicion.clave}`}
                        className="mb-2 block text-xs font-medium text-slate-600"
                      >
                        Cuenta contable · {definicion.tipoCuenta}
                      </label>

                      <select
                        id={`cuenta-${definicion.clave}`}
                        value={seleccionada}
                        onChange={(event) =>
                          setSelecciones((actuales) => ({
                            ...actuales,
                            [definicion.clave]: event.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#9b8350] focus:ring-2 focus:ring-[#9b8350]/10"
                      >
                        <option value="">Seleccionar cuenta contable</option>

                        {seleccionada &&
                          !opciones.some((cuenta) => cuenta.id === seleccionada) && (
                            <option value={seleccionada}>
                              Cuenta actualmente asignada (no disponible)
                            </option>
                          )}

                        {opciones.map((cuenta) => (
                          <option key={cuenta.id} value={cuenta.id}>
                            {cuenta.codigo} - {cuenta.nombre}
                          </option>
                        ))}
                      </select>

                      <p className="mt-1.5 text-[11px] text-slate-400">
                        {opciones.length} cuentas disponibles para esta asignación.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 md:justify-end">
                      <button
                        type="button"
                        onClick={() => guardarConfiguracion(definicion)}
                        disabled={!seleccionada || estaGuardando}
                        className="rounded-md bg-[#1b3445] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#294b60] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {estaGuardando
                          ? "Guardando..."
                          : existente
                            ? "Guardar cambios"
                            : "Guardar"}
                      </button>

                      {existente && (
                        <button
                          type="button"
                          onClick={() => cambiarEstado(existente)}
                          disabled={estaGuardando}
                          className="rounded-md border border-slate-200 px-3 py-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                        >
                          {existente.activa ? "Desactivar" : "Activar"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-8 rounded-lg border border-amber-200 bg-amber-50 p-5">
        <h3 className="text-sm font-semibold text-amber-900">
          Consideraciones contables
        </h3>
        <ul className="mt-2 space-y-1.5 text-xs leading-5 text-amber-800">
          <li>• Las cuentas de Caja Principal deben pertenecer al tipo Activo.</li>
          <li>• Los préstamos recibidos se registran como Pasivo.</li>
          <li>• Los ingresos deben asociarse a cuentas de tipo Ingreso.</li>
          <li>• Los egresos deben asociarse a cuentas de tipo Gasto.</li>
          <li>• Las cuentas bancarias se vincularán directamente desde Caja y Bancos.</li>
          <li>• Las configuraciones inactivas no se utilizarán para generar nuevos comprobantes automáticos.</li>
        </ul>
      </div>
    </main>
  );
}
