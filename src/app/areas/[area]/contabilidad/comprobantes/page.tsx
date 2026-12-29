
"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type Cuenta = {
  id: string;
  codigo: string;
  nombre: string;
  tipo: string;
  activa: boolean;
  aceptaMovimientos: boolean;
};

type Detalle = {
  id?: string;
  cuentaId: string;
  descripcion: string;
  debe: string;
  haber: string;
  cuenta?: {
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
  origen?: string | null;
  referenciaOrigen?: string | null;
  observaciones?: string | null;
  detalles: Detalle[];
};

const TIPOS = ["Ingreso", "Egreso", "Traspaso", "Ajuste", "Apertura"];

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

function nuevaLinea(): Detalle {
  return {
    cuentaId: "",
    descripcion: "",
    debe: "",
    haber: "",
  };
}

function esAutomatico(comprobante: Comprobante) {
  return Boolean(comprobante.origen);
}

function nombreOrigen(origen?: string | null) {
  switch (origen) {
    case "CajaBancosIngreso":
      return "Caja y Bancos · Ingreso";
    case "CajaBancosEgreso":
      return "Caja y Bancos · Egreso";
    default:
      return origen || "Origen automático";
  }
}

export default function ComprobantesPage() {
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [comprobantes, setComprobantes] = useState<Comprobante[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const [fecha, setFecha] = useState(fechaLocal());
  const [tipo, setTipo] = useState("Ingreso");
  const [concepto, setConcepto] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [detalles, setDetalles] = useState<Detalle[]>([
    nuevaLinea(),
    nuevaLinea(),
  ]);
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("Todos");
  const [filtroEstado, setFiltroEstado] = useState("Todos");
  const [filtroOrigen, setFiltroOrigen] = useState("Todos");
  const [detalleAbierto, setDetalleAbierto] = useState<string | null>(null);

  const cuentasDisponibles = useMemo(
    () =>
      cuentas.filter(
        (cuenta) => cuenta.activa && cuenta.aceptaMovimientos,
      ),
    [cuentas],
  );

  const totalDebe = useMemo(
    () =>
      detalles.reduce(
        (total, detalle) => total + (Number(detalle.debe) || 0),
        0,
      ),
    [detalles],
  );

  const totalHaber = useMemo(
    () =>
      detalles.reduce(
        (total, detalle) => total + (Number(detalle.haber) || 0),
        0,
      ),
    [detalles],
  );

  const diferencia = Number((totalDebe - totalHaber).toFixed(2));
  const estaCuadrado =
    Math.abs(diferencia) < 0.001 && totalDebe > 0;

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const [respuestaCuentas, respuestaComprobantes] = await Promise.all([
        fetch("/api/contabilidad/plan-cuentas"),
        fetch("/api/contabilidad/comprobantes"),
      ]);

      if (!respuestaCuentas.ok || !respuestaComprobantes.ok) {
        throw new Error("No se pudieron cargar los datos contables.");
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
          : "Ocurrió un error al cargar los datos.",
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const comprobantesFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return comprobantes.filter((comprobante) => {
      const coincideBusqueda =
        !termino ||
        comprobante.numero.toLowerCase().includes(termino) ||
        comprobante.concepto.toLowerCase().includes(termino);

      const coincideTipo =
        filtroTipo === "Todos" || comprobante.tipo === filtroTipo;

      const coincideEstado =
        filtroEstado === "Todos" ||
        comprobante.estado === filtroEstado;

      const automatico = esAutomatico(comprobante);

      const coincideOrigen =
        filtroOrigen === "Todos" ||
        (filtroOrigen === "Automatico" && automatico) ||
        (filtroOrigen === "Manual" && !automatico);

      return (
        coincideBusqueda &&
        coincideTipo &&
        coincideEstado &&
        coincideOrigen
      );
    });
  }, [
    comprobantes,
    busqueda,
    filtroTipo,
    filtroEstado,
    filtroOrigen,
  ]);

  function actualizarLinea(
    indice: number,
    campo: keyof Detalle,
    valor: string,
  ) {
    setDetalles((actuales) =>
      actuales.map((detalle, i) =>
        i === indice ? { ...detalle, [campo]: valor } : detalle,
      ),
    );
  }

  function agregarLinea() {
    setDetalles((actuales) => [...actuales, nuevaLinea()]);
  }

  function eliminarLinea(indice: number) {
    if (detalles.length <= 2) {
      setError("El comprobante debe tener al menos dos líneas.");
      return;
    }

    setDetalles((actuales) =>
      actuales.filter((_, i) => i !== indice),
    );
    setError("");
  }

  function limpiarFormulario() {
    setFecha(fechaLocal());
    setTipo("Ingreso");
    setConcepto("");
    setObservaciones("");
    setDetalles([nuevaLinea(), nuevaLinea()]);
    setEditandoId(null);
    setMensaje("");
    setError("");
  }

  function editarComprobante(comprobante: Comprobante) {
    if (esAutomatico(comprobante)) {
      setError("Los comprobantes automáticos no pueden editarse manualmente.");
      return;
    }

    if (comprobante.estado !== "Borrador") {
      setError("Solo se pueden editar comprobantes en borrador.");
      return;
    }

    setEditandoId(comprobante.id);
    setFecha(comprobante.fecha.slice(0, 10));
    setTipo(comprobante.tipo);
    setConcepto(comprobante.concepto);
    setObservaciones(comprobante.observaciones || "");

    setDetalles(
      comprobante.detalles.map((detalle) => ({
        id: detalle.id,
        cuentaId: detalle.cuentaId,
        descripcion: detalle.descripcion || "",
        debe: Number(detalle.debe) > 0 ? String(detalle.debe) : "",
        haber: Number(detalle.haber) > 0 ? String(detalle.haber) : "",
      })),
    );

    setMensaje("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function guardarComprobante(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError("");
    setMensaje("");

    if (cuentasDisponibles.length === 0) {
      setError(
        "Primero debes crear al menos una cuenta contable activa que acepte movimientos.",
      );
      return;
    }

    if (!concepto.trim()) {
      setError("Debes ingresar el concepto del comprobante.");
      return;
    }

    if (detalles.length < 2) {
      setError("El comprobante necesita al menos dos líneas.");
      return;
    }

    for (const [indice, detalle] of detalles.entries()) {
      const debe = Number(detalle.debe) || 0;
      const haber = Number(detalle.haber) || 0;

      if (!detalle.cuentaId) {
        setError(`Selecciona una cuenta en la línea ${indice + 1}.`);
        return;
      }

      if (debe < 0 || haber < 0) {
        setError("Los importes no pueden ser negativos.");
        return;
      }

      if ((debe > 0 && haber > 0) || (debe === 0 && haber === 0)) {
        setError(
          `La línea ${indice + 1} debe tener un importe en Debe o Haber, pero no en ambos.`,
        );
        return;
      }
    }

    if (!estaCuadrado) {
      setError(
        "El comprobante no está cuadrado. El total Debe debe ser igual al total Haber.",
      );
      return;
    }

    setGuardando(true);

    try {
      const cuerpo = {
        ...(editandoId ? { id: editandoId } : {}),
        fecha,
        tipo,
        concepto: concepto.trim(),
        observaciones: observaciones.trim(),
        estado: "Borrador",
        detalles: detalles.map((detalle) => ({
          cuentaId: detalle.cuentaId,
          descripcion: detalle.descripcion.trim(),
          debe: Number(detalle.debe) || 0,
          haber: Number(detalle.haber) || 0,
        })),
      };

      const respuesta = await fetch("/api/contabilidad/comprobantes", {
        method: editandoId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo guardar el comprobante.",
        );
      }

      setMensaje(
        editandoId
          ? "Comprobante actualizado correctamente."
          : `Comprobante ${resultado.numero} registrado correctamente.`,
      );

      limpiarFormulario();
      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar.",
      );
    } finally {
      setGuardando(false);
    }
  }

  async function contabilizar(comprobante: Comprobante) {
    if (esAutomatico(comprobante)) {
      setError("Los comprobantes automáticos ya son contabilizados por el sistema.");
      return;
    }

    const confirmado = window.confirm(
      `¿Confirmas contabilizar el comprobante ${comprobante.numero}? Después de contabilizarlo ya no podrá editarse.`,
    );

    if (!confirmado) return;

    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch("/api/contabilidad/comprobantes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: comprobante.id,
          accion: "contabilizar",
        }),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo contabilizar el comprobante.",
        );
      }

      setMensaje(`${comprobante.numero} fue contabilizado correctamente.`);
      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al contabilizar.",
      );
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#9b8350]">
              ÁNGELES S.R.L. / Administración y Finanzas
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[#1b3445]">
              Comprobantes contables
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Registro de asientos contables mediante el principio de partida doble.
            </p>
          </div>

          <button
            type="button"
            onClick={cargarDatos}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#1b3445] hover:bg-slate-50"
          >
            Actualizar información
          </button>
        </div>

        {mensaje && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            {mensaje}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div>
              <h2 className="text-xl font-bold text-[#1b3445]">
                {editandoId ? "Editar comprobante" : "Nuevo comprobante"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Los comprobantes se guardan inicialmente como borradores.
              </p>
            </div>

            {editandoId && (
              <button
                type="button"
                onClick={limpiarFormulario}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar edición
              </button>
            )}
          </div>

          {cuentasDisponibles.length === 0 && (
            <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <strong>No hay cuentas habilitadas para movimientos.</strong>
              <p className="mt-1">
                El plan de cuentas actual todavía no contiene subcuentas activas
                que acepten movimientos. Primero deberás completar esa parte del
                plan de cuentas. Las cuentas agrupadoras no pueden utilizarse
                directamente en los asientos.
              </p>
            </div>
          )}

          <form onSubmit={guardarComprobante} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Fecha
                </label>
                <input
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Tipo de comprobante
                </label>
                <select
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                >
                  {TIPOS.map((opcion) => (
                    <option key={opcion} value={opcion}>
                      {opcion}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Concepto
                </label>
                <input
                  type="text"
                  value={concepto}
                  onChange={(e) => setConcepto(e.target.value)}
                  placeholder="Descripción del hecho contable"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#9b8350]"
                />
              </div>
            </div>

            <div>
              <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <h3 className="font-bold text-[#1b3445]">
                  Detalle del asiento contable
                </h3>

                <button
                  type="button"
                  onClick={agregarLinea}
                  className="rounded-lg bg-[#1b3445] px-4 py-2 text-sm font-semibold text-white hover:bg-[#294b62]"
                >
                  + Agregar línea
                </button>
              </div>

              <div className="space-y-3">
                {detalles.map((detalle, indice) => (
                  <div
                    key={indice}
                    className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 md:grid-cols-12"
                  >
                    <div className="md:col-span-4">
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Cuenta contable
                      </label>
                      <select
                        value={detalle.cuentaId}
                        onChange={(e) =>
                          actualizarLinea(indice, "cuentaId", e.target.value)
                        }
                        required
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="">Seleccionar cuenta</option>
                        {cuentasDisponibles.map((cuenta) => (
                          <option key={cuenta.id} value={cuenta.id}>
                            {cuenta.codigo} - {cuenta.nombre}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-3">
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Descripción
                      </label>
                      <input
                        type="text"
                        value={detalle.descripcion}
                        onChange={(e) =>
                          actualizarLinea(indice, "descripcion", e.target.value)
                        }
                        placeholder="Detalle opcional"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Debe (Bs)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={detalle.debe}
                        onChange={(e) =>
                          actualizarLinea(indice, "debe", e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Haber (Bs)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={detalle.haber}
                        onChange={(e) =>
                          actualizarLinea(indice, "haber", e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="flex items-end md:col-span-1">
                      <button
                        type="button"
                        onClick={() => eliminarLinea(indice)}
                        title="Eliminar línea"
                        className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-bold text-red-600 hover:bg-red-50"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-100 p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Total Debe
                </p>
                <p className="mt-1 text-xl font-bold text-[#1b3445]">
                  Bs {formatoMonto(totalDebe)}
                </p>
              </div>

              <div className="rounded-lg bg-slate-100 p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Total Haber
                </p>
                <p className="mt-1 text-xl font-bold text-[#1b3445]">
                  Bs {formatoMonto(totalHaber)}
                </p>
              </div>

              <div className="rounded-lg bg-slate-100 p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Diferencia
                </p>
                <p
                  className={`mt-1 text-xl font-bold ${
                    estaCuadrado ? "text-green-700" : "text-red-600"
                  }`}
                >
                  Bs {formatoMonto(Math.abs(diferencia))}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {estaCuadrado ? "Comprobante cuadrado" : "Pendiente de cuadrar"}
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">
                Observaciones
              </label>
              <textarea
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                rows={2}
                placeholder="Observaciones adicionales..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-col justify-end gap-3 sm:flex-row">
              <button
                type="button"
                onClick={limpiarFormulario}
                className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Limpiar
              </button>

              <button
                type="submit"
                disabled={guardando || cuentasDisponibles.length === 0}
                className="rounded-lg bg-[#1b3445] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#294b62] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {guardando
                  ? "Guardando..."
                  : editandoId
                    ? "Guardar cambios"
                    : "Guardar como borrador"}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <h2 className="text-xl font-bold text-[#1b3445]">
              Historial de comprobantes
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Consulta, filtra y administra los comprobantes registrados.
            </p>
          </div>

          <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-4">
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por número o concepto..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />

            <select
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="Todos">Todos los tipos</option>
              {TIPOS.map((opcion) => (
                <option key={opcion} value={opcion}>
                  {opcion}
                </option>
              ))}
            </select>

            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="Todos">Todos los estados</option>
              <option value="Borrador">Borrador</option>
              <option value="Contabilizado">Contabilizado</option>
            </select>

            <select
              value={filtroOrigen}
              onChange={(e) => setFiltroOrigen(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="Todos">Todos los orígenes</option>
              <option value="Manual">Manuales</option>
              <option value="Automatico">Automáticos</option>
            </select>
          </div>

          {cargando ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Cargando comprobantes...
            </p>
          ) : comprobantesFiltrados.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 py-10 text-center">
              <p className="font-semibold text-slate-600">
                No hay comprobantes para mostrar.
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Los comprobantes registrados aparecerán aquí.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {comprobantesFiltrados.map((comprobante) => {
                const automatico = esAutomatico(comprobante);

                return (
                  <div
                    key={comprobante.id}
                    className="overflow-hidden rounded-lg border border-slate-200"
                  >
                    <div className="flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#1b3445]">
                            {comprobante.numero}
                          </span>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              comprobante.estado === "Contabilizado"
                                ? "bg-green-100 text-green-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {comprobante.estado}
                          </span>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              automatico
                                ? "bg-blue-100 text-blue-800"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {automatico ? "Automático" : "Manual"}
                          </span>
                        </div>

                        <p className="mt-1 font-medium text-slate-700">
                          {comprobante.concepto}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {new Date(comprobante.fecha).toLocaleDateString("es-BO")}{" "}
                          · {comprobante.tipo}
                        </p>

                        {automatico && (
                          <p className="mt-1 text-xs font-medium text-blue-700">
                            Origen: {nombreOrigen(comprobante.origen)}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-4 text-sm lg:min-w-64">
                        <div>
                          <p className="text-xs text-slate-500">Debe</p>
                          <p className="font-bold text-[#1b3445]">
                            Bs {formatoMonto(comprobante.totalDebe)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500">Haber</p>
                          <p className="font-bold text-[#1b3445]">
                            Bs {formatoMonto(comprobante.totalHaber)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setDetalleAbierto(
                              detalleAbierto === comprobante.id
                                ? null
                                : comprobante.id,
                            )
                          }
                          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {detalleAbierto === comprobante.id
                            ? "Ocultar detalle"
                            : "Ver detalle"}
                        </button>

                        {!automatico && comprobante.estado === "Borrador" && (
                          <>
                            <button
                              type="button"
                              onClick={() => editarComprobante(comprobante)}
                              className="rounded-lg border border-[#9b8350] px-3 py-2 text-xs font-semibold text-[#806a3d] hover:bg-amber-50"
                            >
                              Editar
                            </button>

                            <button
                              type="button"
                              onClick={() => contabilizar(comprobante)}
                              className="rounded-lg bg-[#1b3445] px-3 py-2 text-xs font-semibold text-white hover:bg-[#294b62]"
                            >
                              Contabilizar
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {detalleAbierto === comprobante.id && (
                      <div className="border-t border-slate-200 bg-slate-50 p-4">
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[600px] text-left text-sm">
                            <thead>
                              <tr className="border-b border-slate-300 text-xs uppercase text-slate-500">
                                <th className="px-3 py-2">Cuenta</th>
                                <th className="px-3 py-2">Descripción</th>
                                <th className="px-3 py-2 text-right">Debe</th>
                                <th className="px-3 py-2 text-right">Haber</th>
                              </tr>
                            </thead>

                            <tbody>
                              {comprobante.detalles.map((detalle, indice) => (
                                <tr
                                  key={detalle.id || indice}
                                  className="border-b border-slate-200"
                                >
                                  <td className="px-3 py-2">
                                    <span className="font-semibold text-[#1b3445]">
                                      {detalle.cuenta?.codigo || ""}
                                    </span>
                                    {" - "}
                                    {detalle.cuenta?.nombre || "Cuenta"}
                                  </td>

                                  <td className="px-3 py-2 text-slate-600">
                                    {detalle.descripcion || "—"}
                                  </td>

                                  <td className="px-3 py-2 text-right">
                                    {formatoMonto(detalle.debe)}
                                  </td>

                                  <td className="px-3 py-2 text-right">
                                    {formatoMonto(detalle.haber)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>

                            <tfoot>
                              <tr className="font-bold text-[#1b3445]">
                                <td colSpan={2} className="px-3 py-3">
                                  TOTALES
                                </td>
                                <td className="px-3 py-3 text-right">
                                  {formatoMonto(comprobante.totalDebe)}
                                </td>
                                <td className="px-3 py-3 text-right">
                                  {formatoMonto(comprobante.totalHaber)}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>

                        {comprobante.observaciones && (
                          <p className="mt-3 text-sm text-slate-600">
                            <strong>Observaciones:</strong>{" "}
                            {comprobante.observaciones}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <p className="mt-4 text-xs text-slate-400">
            Comprobantes encontrados: {comprobantesFiltrados.length}
          </p>
        </section>
      </div>
    </main>
  );
}
