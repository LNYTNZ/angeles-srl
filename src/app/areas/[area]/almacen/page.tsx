
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type TipoRegistro =
  | "Recepcion"
  | "ControlFisico"
  | "Ubicacion"
  | "Despacho";

type EstadoGarrafas = "Llenas" | "Vacias" | "Observadas";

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
};

type RegistroAlmacen = {
  id: string;
  tipoRegistro: TipoRegistro;
  fecha: string;
  responsable: string;
  ubicacion: string | null;
  referencia: string | null;
  observaciones: string | null;
  cantidad: number | null;
  estadoGarrafas: string | null;
  cantidadLlenas: number | null;
  cantidadVacias: number | null;
  cantidadObservadas: number | null;
  movimientoId: string | null;
  movimiento: Movimiento | null;
};

const OPERACIONES: {
  tipo: TipoRegistro;
  nombre: string;
  descripcion: string;
}[] = [
  {
    tipo: "Recepcion",
    nombre: "Recepción",
    descripcion: "Registro de garrafas que ingresan físicamente al almacén.",
  },
  {
    tipo: "ControlFisico",
    nombre: "Control físico",
    descripcion: "Verificación de las cantidades existentes en el almacén.",
  },
  {
    tipo: "Ubicacion",
    nombre: "Ubicaciones",
    descripcion: "Registro de las zonas donde se almacenan las garrafas.",
  },
  {
    tipo: "Despacho",
    nombre: "Despachos",
    descripcion: "Registro de garrafas que salen físicamente del almacén.",
  },
];

const ESTADOS: EstadoGarrafas[] = [
  "Llenas",
  "Vacias",
  "Observadas",
];

function fechaActual() {
  const fecha = new Date();
  const zona = fecha.getTimezoneOffset() * 60000;
  return new Date(fecha.getTime() - zona).toISOString().slice(0, 16);
}

function formatoFecha(valor: string) {
  return new Date(valor).toLocaleString("es-BO", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function nombreTipo(tipo: string) {
  return (
    OPERACIONES.find((operacion) => operacion.tipo === tipo)?.nombre ??
    tipo
  );
}

export default function AlmacenPage() {
  const [registros, setRegistros] = useState<RegistroAlmacen[]>([]);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [tipoActivo, setTipoActivo] = useState<TipoRegistro>("Recepcion");

  const [fecha, setFecha] = useState(fechaActual());
  const [responsable, setResponsable] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [referencia, setReferencia] = useState("");
  const [observaciones, setObservaciones] = useState("");

  const [cantidad, setCantidad] = useState("");
  const [estadoGarrafas, setEstadoGarrafas] =
    useState<EstadoGarrafas>("Llenas");
  const [movimientoId, setMovimientoId] = useState("");

  const [cantidadLlenas, setCantidadLlenas] = useState("0");
  const [cantidadVacias, setCantidadVacias] = useState("0");
  const [cantidadObservadas, setCantidadObservadas] = useState("0");

  const [filtroTipo, setFiltroTipo] = useState("Todos");
  const [busqueda, setBusqueda] = useState("");

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const [respuestaAlmacen, respuestaInventario] =
        await Promise.all([
          fetch("/api/operaciones-logistica/almacen", {
            cache: "no-store",
          }),
          fetch("/api/operaciones-logistica/inventarios", {
            cache: "no-store",
          }),
        ]);

      const datosAlmacen = await respuestaAlmacen.json();
      const datosInventario = await respuestaInventario.json();

      if (!respuestaAlmacen.ok) {
        throw new Error(
          datosAlmacen.error || "No se pudieron consultar los registros."
        );
      }

      if (!respuestaInventario.ok) {
        throw new Error(
          datosInventario.error || "No se pudieron consultar los movimientos."
        );
      }

      setRegistros(
        Array.isArray(datosAlmacen) ? datosAlmacen : []
      );

      setMovimientos(
        Array.isArray(datosInventario.movimientos)
          ? datosInventario.movimientos
          : []
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar los datos."
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const movimientosDisponibles = useMemo(() => {
    const movimientosVinculados = new Set(
      registros
        .map((registro) => registro.movimientoId)
        .filter((id): id is string => Boolean(id))
    );

    const tiposPermitidos =
      tipoActivo === "Recepcion"
        ? ["Abastecimiento", "Devolucion", "Ingreso"]
        : tipoActivo === "Despacho"
          ? ["Intercambio", "Venta", "Salida"]
          : [];

    return movimientos.filter(
      (movimiento) =>
        tiposPermitidos.includes(movimiento.tipoMovimiento) &&
        !movimientosVinculados.has(movimiento.id)
    );
  }, [movimientos, registros, tipoActivo]);

  const movimientosSeleccionados = movimientosDisponibles.find(
    (movimiento) => movimiento.id === movimientoId
  );

  const registrosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return registros.filter((registro) => {
      const coincideTipo =
        filtroTipo === "Todos" || registro.tipoRegistro === filtroTipo;

      const texto = [
        registro.responsable,
        registro.ubicacion,
        registro.referencia,
        registro.observaciones,
        registro.movimiento?.tipoMovimiento,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return coincideTipo && (!termino || texto.includes(termino));
    });
  }, [registros, filtroTipo, busqueda]);

  function limpiarFormulario() {
    setFecha(fechaActual());
    setResponsable("");
    setUbicacion("");
    setReferencia("");
    setObservaciones("");
    setCantidad("");
    setEstadoGarrafas("Llenas");
    setMovimientoId("");
    setCantidadLlenas("0");
    setCantidadVacias("0");
    setCantidadObservadas("0");
  }

  function cambiarOperacion(tipo: TipoRegistro) {
    setTipoActivo(tipo);
    setMovimientoId("");
    setError("");
    setMensaje("");
  }

  async function guardarRegistro(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    setError("");
    setMensaje("");

    if (!responsable.trim()) {
      setError("Debe indicar el nombre del responsable.");
      return;
    }

    if (
      (tipoActivo === "Recepcion" || tipoActivo === "Despacho") &&
      !movimientoId
    ) {
      setError("Debe seleccionar un movimiento de Inventarios.");
      return;
    }

    const datos: Record<string, unknown> = {
      tipoRegistro: tipoActivo,
      fecha: new Date(fecha).toISOString(),
      responsable: responsable.trim(),
      referencia: referencia.trim() || null,
      observaciones: observaciones.trim() || null,
    };

    if (tipoActivo === "Recepcion" || tipoActivo === "Despacho") {
      const numero = Number(cantidad);

      if (!Number.isInteger(numero) || numero <= 0) {
        setError("La cantidad debe ser un número entero mayor que cero.");
        return;
      }

      datos.cantidad = numero;
      datos.estadoGarrafas = estadoGarrafas;
      datos.movimientoId = movimientoId;
    }

    if (tipoActivo === "ControlFisico") {
      const llenas = Number(cantidadLlenas);
      const vacias = Number(cantidadVacias);
      const observadas = Number(cantidadObservadas);

      if (
        !Number.isInteger(llenas) ||
        !Number.isInteger(vacias) ||
        !Number.isInteger(observadas) ||
        llenas < 0 ||
        vacias < 0 ||
        observadas < 0
      ) {
        setError("Las cantidades del control físico deben ser enteros no negativos.");
        return;
      }

      datos.cantidadLlenas = llenas;
      datos.cantidadVacias = vacias;
      datos.cantidadObservadas = observadas;
    }

    if (tipoActivo === "Ubicacion") {
      if (!ubicacion.trim()) {
        setError("Debe indicar la ubicación del almacén.");
        return;
      }

      datos.ubicacion = ubicacion.trim();
    }

    setGuardando(true);

    try {
      const respuesta = await fetch(
        "/api/operaciones-logistica/almacen",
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
          resultado.error || "No se pudo guardar el registro."
        );
      }

      setMensaje("Registro guardado correctamente.");
      limpiarFormulario();
      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar el registro."
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1500px] px-5 py-8 md:px-10">
      <div className="mb-8">
        <p className="text-sm font-medium uppercase tracking-widest text-[#9b8350]">
          Operaciones y Logística
        </p>

        <h1 className="mt-2 text-3xl font-semibold text-[#1b3445]">
          Almacén
        </h1>

        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">
          Gestión física de recepción, control, ubicación y despacho
          de garrafas GLP de 10 kg. Los registros se vinculan con
          Inventarios cuando corresponde, sin duplicar movimientos
          de existencias.
        </p>
      </div>

      {/* OPERACIONES */}

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {OPERACIONES.map((operacion) => (
          <button
            key={operacion.tipo}
            type="button"
            onClick={() => cambiarOperacion(operacion.tipo)}
            className={`rounded-xl border p-5 text-left transition ${
              tipoActivo === operacion.tipo
                ? "border-[#1b3445] bg-[#1b3445] text-white shadow-md"
                : "border-slate-200 bg-white text-[#1b3445] hover:border-[#9b8350]"
            }`}
          >
            <h2 className="text-base font-semibold">
              {operacion.nombre}
            </h2>
            <p
              className={`mt-2 text-sm leading-5 ${
                tipoActivo === operacion.tipo
                  ? "text-slate-200"
                  : "text-slate-500"
              }`}
            >
              {operacion.descripcion}
            </p>
          </button>
        ))}
      </div>

      {/* FORMULARIO */}

      <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#9b8350]">
              Nuevo registro
            </p>
            <h2 className="mt-1 text-xl font-semibold text-[#1b3445]">
              {nombreTipo(tipoActivo)}
            </h2>
          </div>

          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            Almacén físico
          </span>
        </div>

        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {mensaje && (
          <div className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {mensaje}
          </div>
        )}

        <form onSubmit={guardarRegistro} className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Fecha y hora
              </label>
              <input
                type="datetime-local"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#1b3445]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Responsable
              </label>
              <input
                type="text"
                value={responsable}
                onChange={(e) => setResponsable(e.target.value)}
                maxLength={120}
                required
                placeholder="Nombre del responsable"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#1b3445]"
              />
            </div>
          </div>

          {/* RECEPCIÓN Y DESPACHO */}

          {(tipoActivo === "Recepcion" || tipoActivo === "Despacho") && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
              <h3 className="mb-4 text-sm font-semibold text-[#1b3445]">
                Vinculación con Inventarios
              </h3>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Movimiento de inventario
                  </label>

                  <select
                    value={movimientoId}
                    onChange={(e) => {
                      setMovimientoId(e.target.value);

                      const seleccionado = movimientosDisponibles.find(
                        (movimiento) => movimiento.id === e.target.value
                      );

                      if (seleccionado) {
                        setCantidad(String(seleccionado.cantidad));
                        setEstadoGarrafas(
                          (tipoActivo === "Recepcion"
                            ? seleccionado.estadoDestino
                            : seleccionado.estadoOrigen) as EstadoGarrafas
                        );
                      } else {
                        setCantidad("");
                      }
                    }}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1b3445]"
                  >
                    <option value="">Seleccionar movimiento</option>
                    {movimientosDisponibles.map((movimiento) => (
                      <option key={movimiento.id} value={movimiento.id}>
                        {movimiento.tipoMovimiento} — {movimiento.cantidad} garrafas —{" "}
                        {formatoFecha(movimiento.fecha)}
                      </option>
                    ))}
                  </select>

                  {movimientosDisponibles.length === 0 && (
                    <p className="mt-2 text-xs text-amber-700">
                      No hay movimientos compatibles disponibles para vincular.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Cantidad de garrafas
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100000"
                    step="1"
                    value={cantidad}
                    onChange={(e) => setCantidad(e.target.value)}
                    required
                    placeholder="Cantidad"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1b3445]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Estado de las garrafas
                  </label>
                  <select
                    value={estadoGarrafas}
                    onChange={(e) =>
                      setEstadoGarrafas(e.target.value as EstadoGarrafas)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1b3445]"
                  >
                    {ESTADOS.map((estado) => (
                      <option key={estado} value={estado}>
                        {estado}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {movimientosSeleccionados && (
                <div className="mt-4 rounded-lg bg-white p-4 text-sm text-slate-600">
                  <p>
                    <strong>Movimiento:</strong>{" "}
                    {movimientosSeleccionados.tipoMovimiento}
                  </p>
                  <p className="mt-1">
                    <strong>Responsable en inventario:</strong>{" "}
                    {movimientosSeleccionados.responsable}
                  </p>
                  <p className="mt-1">
                    <strong>Cantidad original:</strong>{" "}
                    {movimientosSeleccionados.cantidad}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* CONTROL FÍSICO */}

          {tipoActivo === "ControlFisico" && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
              <h3 className="mb-4 text-sm font-semibold text-[#1b3445]">
                Conteo físico de garrafas
              </h3>

              <p className="mb-4 text-xs leading-5 text-slate-500">
                Registra las cantidades encontradas físicamente en el almacén.
                Este control no modifica automáticamente el inventario central.
              </p>

              <div className="grid gap-5 md:grid-cols-3">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Garrafas llenas
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    step="1"
                    value={cantidadLlenas}
                    onChange={(e) => setCantidadLlenas(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Garrafas vacías
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    step="1"
                    value={cantidadVacias}
                    onChange={(e) => setCantidadVacias(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Garrafas observadas
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    step="1"
                    value={cantidadObservadas}
                    onChange={(e) => setCantidadObservadas(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {/* UBICACIONES */}

          {tipoActivo === "Ubicacion" && (
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Ubicación física
              </label>
              <input
                type="text"
                value={ubicacion}
                onChange={(e) => setUbicacion(e.target.value)}
                maxLength={150}
                required
                placeholder="Ej. Sector A, estante 1, zona de llenas"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#1b3445]"
              />
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            {tipoActivo !== "Ubicacion" && (
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Ubicación (opcional)
                </label>
                <input
                  type="text"
                  value={ubicacion}
                  onChange={(e) => setUbicacion(e.target.value)}
                  maxLength={150}
                  placeholder="Sector o zona del almacén"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#1b3445]"
                />
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Referencia (opcional)
              </label>
              <input
                type="text"
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                maxLength={150}
                placeholder="Documento o referencia"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#1b3445]"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Observaciones (opcional)
            </label>
            <textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Detalles adicionales del registro..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#1b3445]"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={limpiarFormulario}
              disabled={guardando}
              className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Limpiar
            </button>

            <button
              type="submit"
              disabled={guardando}
              className="rounded-lg bg-[#1b3445] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#294b60] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {guardando ? "Guardando..." : "Guardar registro"}
            </button>
          </div>
        </form>
      </section>

      {/* HISTORIAL */}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#9b8350]">
              Control documental
            </p>
            <h2 className="mt-1 text-xl font-semibold text-[#1b3445]">
              Historial de almacén
            </h2>
          </div>

          <button
            type="button"
            onClick={cargarDatos}
            disabled={cargando}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            {cargando ? "Actualizando..." : "Actualizar"}
          </button>
        </div>

        <div className="mb-5 grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-xs font-medium text-slate-600">
              Filtrar por operación
            </label>
            <select
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="Todos">Todas las operaciones</option>
              {OPERACIONES.map((operacion) => (
                <option key={operacion.tipo} value={operacion.tipo}>
                  {operacion.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-slate-600">
              Buscar
            </label>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Responsable, ubicación o referencia..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        {cargando ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Cargando registros...
          </p>
        ) : registrosFiltrados.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No hay registros para mostrar.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-semibold">Fecha</th>
                  <th className="px-4 py-3 font-semibold">Operación</th>
                  <th className="px-4 py-3 font-semibold">Detalle</th>
                  <th className="px-4 py-3 font-semibold">Ubicación</th>
                  <th className="px-4 py-3 font-semibold">Responsable</th>
                  <th className="px-4 py-3 font-semibold">Referencia</th>
                </tr>
              </thead>

              <tbody>
                {registrosFiltrados.map((registro) => (
                  <tr
                    key={registro.id}
                    className="border-b border-slate-100 hover:bg-slate-50"
                  >
                    <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                      {formatoFecha(registro.fecha)}
                    </td>

                    <td className="px-4 py-4">
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-[#1b3445]">
                        {nombreTipo(registro.tipoRegistro)}
                      </span>
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {registro.tipoRegistro === "ControlFisico" ? (
                        <div className="space-y-1">
                          <p>Llenas: {registro.cantidadLlenas ?? 0}</p>
                          <p>Vacías: {registro.cantidadVacias ?? 0}</p>
                          <p>Observadas: {registro.cantidadObservadas ?? 0}</p>
                        </div>
                      ) : registro.tipoRegistro === "Ubicacion" ? (
                        "Registro de ubicación"
                      ) : (
                        <div>
                          <p>
                            {registro.cantidad ?? 0} garrafas (
                            {registro.estadoGarrafas ?? "Sin estado"})
                          </p>
                          {registro.movimiento && (
                            <p className="mt-1 text-xs text-slate-400">
                              Movimiento: {registro.movimiento.tipoMovimiento}
                            </p>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {registro.ubicacion || "—"}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {registro.responsable}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {registro.referencia || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p className="mt-4 text-xs text-slate-400">
              Mostrando {registrosFiltrados.length} de {registros.length} registros.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
