
"use client";

import { useCallback, useEffect, useState } from "react";

type Cliente = {
  id: string;
  nombre: string;
  ciNit: string | null;
  telefono: string | null;
  direccion: string | null;
  zona: string | null;
  referencia: string | null;
  observaciones: string | null;
  estado: string;
  _count?: {
    entregas: number;
  };
};

type FormularioCliente = {
  nombre: string;
  ciNit: string;
  telefono: string;
  direccion: string;
  zona: string;
  referencia: string;
  observaciones: string;
};

type Camion = {
  id: string;
  codigo: string;
  nombre: string;
  placa: string | null;
  marca: string | null;
  modelo: string | null;
  estado: string;
};

type Empleado = {
  id: string;
  nombres: string;
  apellidos: string;
  ci: string | null;
  telefono: string | null;
  cargo: string;
  area: string;
};

type Viaje = {
  id: string;
  codigo: string;
  fechaProgramada: string;
  fechaInicio: string | null;
  fechaFin: string | null;
  origen: string | null;
  destino: string | null;
  estado: string;
  observaciones: string | null;
  camionId: string;
  conductorId: string | null;
  camion: Camion;
  conductor: Empleado | null;
  _count?: {
    entregas: number;
  };
};

const formularioInicial: FormularioCliente = {
  nombre: "",
  ciNit: "",
  telefono: "",
  direccion: "",
  zona: "",
  referencia: "",
  observaciones: "",
};

function fechaLocalInput() {
  const fecha = new Date();
  const zona = fecha.getTimezoneOffset() * 60000;
  return new Date(fecha.getTime() - zona).toISOString().slice(0, 16);
}

function fechaMostrar(valor: string | null) {
  if (!valor) return "—";

  return new Date(valor).toLocaleString("es-BO", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function colorEstado(estado: string) {
  switch (estado) {
    case "Programado":
      return "bg-blue-100 text-blue-700";
    case "EnCurso":
      return "bg-yellow-100 text-yellow-700";
    case "Finalizado":
      return "bg-green-100 text-green-700";
    case "Cancelado":
      return "bg-red-100 text-red-700";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

export default function DistribucionPage() {
  const [seccion, setSeccion] = useState<"clientes" | "viajes">("clientes");

  // CLIENTES
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [formulario, setFormulario] =
    useState<FormularioCliente>(formularioInicial);
  const [busqueda, setBusqueda] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("Todos");
  const [editando, setEditando] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  // VIAJES
  const [viajes, setViajes] = useState<Viaje[]>([]);
  const [camiones, setCamiones] = useState<Camion[]>([]);
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [fechaProgramada, setFechaProgramada] = useState(fechaLocalInput());
  const [camionId, setCamionId] = useState("");
  const [conductorId, setConductorId] = useState("");
  const [origen, setOrigen] = useState("");
  const [destino, setDestino] = useState("");
  const [observacionesViaje, setObservacionesViaje] = useState("");
  const [busquedaViajes, setBusquedaViajes] = useState("");
  const [estadoFiltroViajes, setEstadoFiltroViajes] = useState("Todos");
  const [cargandoViajes, setCargandoViajes] = useState(false);
  const [cargandoRecursos, setCargandoRecursos] = useState(false);
  const [guardandoViaje, setGuardandoViaje] = useState(false);
  const [actualizandoViaje, setActualizandoViaje] = useState<string | null>(
    null
  );

  // MENSAJES
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  // =====================================================
  // CLIENTES
  // =====================================================

  const cargarClientes = useCallback(async () => {
    try {
      setCargando(true);

      const parametros = new URLSearchParams();

      if (busqueda.trim()) {
        parametros.set("busqueda", busqueda.trim());
      }

      if (estadoFiltro !== "Todos") {
        parametros.set("estado", estadoFiltro);
      }

      const respuesta = await fetch(
        `/api/operaciones-logistica/distribucion/clientes?${parametros.toString()}`
      );

      if (!respuesta.ok) {
        throw new Error("No se pudieron cargar los clientes.");
      }

      const datos = await respuesta.json();
      setClientes(datos);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al cargar clientes."
      );
    } finally {
      setCargando(false);
    }
  }, [busqueda, estadoFiltro]);

  useEffect(() => {
    if (seccion !== "clientes") return;

    const temporizador = setTimeout(() => {
      cargarClientes();
    }, 250);

    return () => clearTimeout(temporizador);
  }, [cargarClientes, seccion]);

  function cambiarCampo(
    campo: keyof FormularioCliente,
    valor: string
  ) {
    setFormulario((actual) => ({
      ...actual,
      [campo]: valor,
    }));
  }

  function limpiarFormulario() {
    setFormulario(formularioInicial);
    setEditando(null);
  }

  function editarCliente(cliente: Cliente) {
    setFormulario({
      nombre: cliente.nombre,
      ciNit: cliente.ciNit || "",
      telefono: cliente.telefono || "",
      direccion: cliente.direccion || "",
      zona: cliente.zona || "",
      referencia: cliente.referencia || "",
      observaciones: cliente.observaciones || "",
    });

    setEditando(cliente.id);
    setMensaje("");
    setError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function guardarCliente(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!formulario.nombre.trim()) {
      setError("El nombre del cliente es obligatorio.");
      return;
    }

    try {
      setGuardando(true);
      setError("");
      setMensaje("");

      const respuesta = await fetch(
        "/api/operaciones-logistica/distribucion/clientes",
        {
          method: editando ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...formulario,
            id: editando || undefined,
          }),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo guardar el cliente."
        );
      }

      setMensaje(
        editando
          ? "Cliente actualizado correctamente."
          : "Cliente registrado correctamente."
      );

      limpiarFormulario();
      await cargarClientes();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al guardar el cliente."
      );
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarEstado(cliente: Cliente) {
    const nuevoEstado =
      cliente.estado === "Activo" ? "Inactivo" : "Activo";

    const confirmado = window.confirm(
      `¿Deseas cambiar el estado de ${cliente.nombre} a ${nuevoEstado}?`
    );

    if (!confirmado) return;

    try {
      setError("");
      setMensaje("");

      const respuesta = await fetch(
        "/api/operaciones-logistica/distribucion/clientes",
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...cliente,
            estado: nuevoEstado,
          }),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo cambiar el estado."
        );
      }

      setMensaje(`Estado del cliente cambiado a ${nuevoEstado}.`);
      await cargarClientes();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al cambiar el estado."
      );
    }
  }

  const totalActivos = clientes.filter(
    (cliente) => cliente.estado === "Activo"
  ).length;

  const totalInactivos = clientes.filter(
    (cliente) => cliente.estado === "Inactivo"
  ).length;

  // =====================================================
  // RECURSOS PARA VIAJES
  // =====================================================

  const cargarRecursos = useCallback(async () => {
    try {
      setCargandoRecursos(true);

      const respuesta = await fetch(
        "/api/operaciones-logistica/distribucion/recursos"
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudieron cargar los recursos."
        );
      }

      setCamiones(datos.camiones || []);
      setEmpleados(datos.empleados || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al cargar camiones y conductores."
      );
    } finally {
      setCargandoRecursos(false);
    }
  }, []);

  // =====================================================
  // CONSULTA DE VIAJES
  // =====================================================

  const cargarViajes = useCallback(async () => {
    try {
      setCargandoViajes(true);

      const parametros = new URLSearchParams();

      if (busquedaViajes.trim()) {
        parametros.set("busqueda", busquedaViajes.trim());
      }

      if (estadoFiltroViajes !== "Todos") {
        parametros.set("estado", estadoFiltroViajes);
      }

      const respuesta = await fetch(
        `/api/operaciones-logistica/distribucion/viajes?${parametros.toString()}`
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudieron cargar los viajes.");
      }

      setViajes(datos);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al consultar los viajes."
      );
    } finally {
      setCargandoViajes(false);
    }
  }, [busquedaViajes, estadoFiltroViajes]);

  useEffect(() => {
    if (seccion !== "viajes") return;

    const temporizador = setTimeout(() => {
      void cargarRecursos();
      void cargarViajes();
    }, 0);

    return () => clearTimeout(temporizador);
  }, [seccion, cargarRecursos, cargarViajes]);

  // =====================================================
  // PROGRAMAR VIAJE
  // =====================================================

  async function guardarViaje(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!fechaProgramada || !camionId) {
      setError("La fecha programada y el camión son obligatorios.");
      return;
    }

    try {
      setGuardandoViaje(true);
      setError("");
      setMensaje("");

      const respuesta = await fetch(
        "/api/operaciones-logistica/distribucion/viajes",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            fechaProgramada: new Date(fechaProgramada).toISOString(),
            camionId,
            conductorId: conductorId || null,
            origen,
            destino,
            observaciones: observacionesViaje,
          }),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo programar el viaje.");
      }

      setMensaje(`Viaje ${resultado.codigo} programado correctamente.`);
      setFechaProgramada(fechaLocalInput());
      setCamionId("");
      setConductorId("");
      setOrigen("");
      setDestino("");
      setObservacionesViaje("");

      await cargarViajes();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al programar el viaje."
      );
    } finally {
      setGuardandoViaje(false);
    }
  }

  // =====================================================
  // ACTUALIZAR ESTADO DEL VIAJE
  // =====================================================

  async function actualizarEstadoViaje(
    viaje: Viaje,
    nuevoEstado: "EnCurso" | "Finalizado" | "Cancelado"
  ) {
    const acciones: Record<string, string> = {
      EnCurso: "iniciar",
      Finalizado: "finalizar",
      Cancelado: "cancelar",
    };

    const confirmado = window.confirm(
      `¿Deseas ${acciones[nuevoEstado]} el viaje ${viaje.codigo}?`
    );

    if (!confirmado) return;

    try {
      setActualizandoViaje(viaje.id);
      setError("");
      setMensaje("");

      const datos: {
        id: string;
        estado: string;
        fechaInicio?: string;
        fechaFin?: string;
      } = {
        id: viaje.id,
        estado: nuevoEstado,
      };

      if (nuevoEstado === "EnCurso") {
        datos.fechaInicio = new Date().toISOString();
      }

      if (nuevoEstado === "Finalizado") {
        datos.fechaFin = new Date().toISOString();
      }

      const respuesta = await fetch(
        "/api/operaciones-logistica/distribucion/viajes",
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(datos),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo actualizar el viaje."
        );
      }

      setMensaje(
        `El viaje ${viaje.codigo} ahora está ${nuevoEstado === "EnCurso" ? "en curso" : nuevoEstado.toLowerCase()}.`
      );

      await cargarViajes();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al actualizar el viaje."
      );
    } finally {
      setActualizandoViaje(null);
    }
  }

  const viajesProgramados = viajes.filter(
    (viaje) => viaje.estado === "Programado"
  ).length;

  const viajesEnCurso = viajes.filter(
    (viaje) => viaje.estado === "EnCurso"
  ).length;

  const viajesFinalizados = viajes.filter(
    (viaje) => viaje.estado === "Finalizado"
  ).length;

  // =====================================================
  // INTERFAZ
  // =====================================================

  return (
    <main className="space-y-6 p-4 md:p-6">
      <div>
        <p className="text-sm font-medium text-blue-600">
          OPERACIONES Y LOGÍSTICA
        </p>

        <h1 className="mt-1 text-2xl font-bold text-gray-900">
          Distribución
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Administración de clientes, planificación de viajes y operaciones
          de entrega.
        </p>
      </div>

      {/* NAVEGACIÓN */}

      <div className="flex flex-wrap gap-2 border-b pb-3">
        <button
          type="button"
          onClick={() => {
            setSeccion("clientes");
            setMensaje("");
            setError("");
          }}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            seccion === "clientes"
              ? "bg-blue-600 text-white"
              : "border bg-white text-gray-600 hover:bg-gray-50"
          }`}
        >
          Clientes
        </button>

        <button
          type="button"
          onClick={() => {
            setSeccion("viajes");
            setMensaje("");
            setError("");
          }}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            seccion === "viajes"
              ? "bg-blue-600 text-white"
              : "border bg-white text-gray-600 hover:bg-gray-50"
          }`}
        >
          Viajes
        </button>
      </div>

      {/* MENSAJES */}

      {mensaje && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {mensaje}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* ================================================= */}
      {/* SECCIÓN CLIENTES */}
      {/* ================================================= */}

      {seccion === "clientes" && (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">Clientes registrados</p>
              <p className="mt-2 text-3xl font-bold text-gray-900">
                {clientes.length}
              </p>
            </div>

            <div className="rounded-xl border bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">Clientes activos</p>
              <p className="mt-2 text-3xl font-bold text-green-600">
                {totalActivos}
              </p>
            </div>

            <div className="rounded-xl border bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">Clientes inactivos</p>
              <p className="mt-2 text-3xl font-bold text-gray-500">
                {totalInactivos}
              </p>
            </div>
          </section>

          {/* FORMULARIO DE CLIENTES */}

          <section className="rounded-xl border bg-white p-5 shadow-sm">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {editando ? "Editar cliente" : "Registrar cliente"}
                </h2>

                <p className="text-sm text-gray-500">
                  Datos de contacto y ubicación para las entregas.
                </p>
              </div>

              {editando && (
                <button
                  type="button"
                  onClick={limpiarFormulario}
                  className="rounded-lg border px-4 py-2 text-sm hover:bg-gray-50"
                >
                  Cancelar edición
                </button>
              )}
            </div>

            <form onSubmit={guardarCliente} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Nombre o razón social *
                  </label>

                  <input
                    required
                    value={formulario.nombre}
                    onChange={(e) =>
                      cambiarCampo("nombre", e.target.value)
                    }
                    className="w-full rounded-lg border px-3 py-2"
                    placeholder="Nombre del cliente"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    CI / NIT
                  </label>

                  <input
                    value={formulario.ciNit}
                    onChange={(e) =>
                      cambiarCampo("ciNit", e.target.value)
                    }
                    className="w-full rounded-lg border px-3 py-2"
                    placeholder="Documento de identificación"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Teléfono
                  </label>

                  <input
                    value={formulario.telefono}
                    onChange={(e) =>
                      cambiarCampo("telefono", e.target.value)
                    }
                    className="w-full rounded-lg border px-3 py-2"
                    placeholder="Número de contacto"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Zona
                  </label>

                  <input
                    value={formulario.zona}
                    onChange={(e) =>
                      cambiarCampo("zona", e.target.value)
                    }
                    className="w-full rounded-lg border px-3 py-2"
                    placeholder="Zona o barrio"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Dirección
                  </label>

                  <input
                    value={formulario.direccion}
                    onChange={(e) =>
                      cambiarCampo("direccion", e.target.value)
                    }
                    className="w-full rounded-lg border px-3 py-2"
                    placeholder="Calle, avenida y número"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Referencia
                  </label>

                  <input
                    value={formulario.referencia}
                    onChange={(e) =>
                      cambiarCampo("referencia", e.target.value)
                    }
                    className="w-full rounded-lg border px-3 py-2"
                    placeholder="Referencia para llegar"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Observaciones
                </label>

                <textarea
                  rows={3}
                  value={formulario.observaciones}
                  onChange={(e) =>
                    cambiarCampo("observaciones", e.target.value)
                  }
                  className="w-full rounded-lg border px-3 py-2"
                  placeholder="Información adicional del cliente"
                />
              </div>

              <button
                type="submit"
                disabled={guardando}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {guardando
                  ? "Guardando..."
                  : editando
                    ? "Actualizar cliente"
                    : "Registrar cliente"}
              </button>
            </form>
          </section>

          {/* DIRECTORIO DE CLIENTES */}

          <section className="rounded-xl border bg-white p-5 shadow-sm">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-gray-900">
                Directorio de clientes
              </h2>

              <p className="text-sm text-gray-500">
                Consulta y administra los clientes registrados.
              </p>
            </div>

            <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre, CI, teléfono o zona..."
                className="rounded-lg border px-3 py-2 md:col-span-2"
              />

              <select
                value={estadoFiltro}
                onChange={(e) => setEstadoFiltro(e.target.value)}
                className="rounded-lg border px-3 py-2"
              >
                <option value="Todos">Todos los estados</option>
                <option value="Activo">Activos</option>
                <option value="Inactivo">Inactivos</option>
              </select>
            </div>

            {cargando ? (
              <p className="py-8 text-center text-sm text-gray-500">
                Cargando clientes...
              </p>
            ) : clientes.length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-500">
                No se encontraron clientes registrados.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="border-b bg-gray-50 text-gray-600">
                    <tr>
                      <th className="px-3 py-3 font-semibold">Cliente</th>
                      <th className="px-3 py-3 font-semibold">Contacto</th>
                      <th className="px-3 py-3 font-semibold">Ubicación</th>
                      <th className="px-3 py-3 font-semibold">Entregas</th>
                      <th className="px-3 py-3 font-semibold">Estado</th>
                      <th className="px-3 py-3 font-semibold">Acciones</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y">
                    {clientes.map((cliente) => (
                      <tr key={cliente.id} className="hover:bg-gray-50">
                        <td className="px-3 py-3">
                          <p className="font-semibold text-gray-900">
                            {cliente.nombre}
                          </p>
                          <p className="text-xs text-gray-500">
                            {cliente.ciNit || "Sin CI/NIT"}
                          </p>
                        </td>

                        <td className="px-3 py-3">
                          {cliente.telefono || "—"}
                        </td>

                        <td className="px-3 py-3">
                          <p>{cliente.zona || "—"}</p>
                          <p className="text-xs text-gray-500">
                            {cliente.direccion || ""}
                          </p>
                        </td>

                        <td className="px-3 py-3">
                          {cliente._count?.entregas ?? 0}
                        </td>

                        <td className="px-3 py-3">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                              cliente.estado === "Activo"
                                ? "bg-green-100 text-green-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {cliente.estado}
                          </span>
                        </td>

                        <td className="px-3 py-3">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => editarCliente(cliente)}
                              className="rounded-md border px-3 py-1.5 text-xs hover:bg-gray-100"
                            >
                              Editar
                            </button>

                            <button
                              type="button"
                              onClick={() => cambiarEstado(cliente)}
                              className="rounded-md border px-3 py-1.5 text-xs hover:bg-gray-100"
                            >
                              {cliente.estado === "Activo"
                                ? "Desactivar"
                                : "Activar"}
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
        </>
      )}

      {/* ================================================= */}
      {/* SECCIÓN VIAJES */}
      {/* ================================================= */}

      {seccion === "viajes" && (
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              Programación y seguimiento de viajes
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Planifica recorridos y asigna camiones y conductores para las
              operaciones de distribución.
            </p>
          </div>

          {/* INDICADORES */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">Total de viajes</p>
              <p className="mt-2 text-3xl font-bold text-gray-900">
                {viajes.length}
              </p>
            </div>

            <div className="rounded-xl border bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">Programados</p>
              <p className="mt-2 text-3xl font-bold text-blue-600">
                {viajesProgramados}
              </p>
            </div>

            <div className="rounded-xl border bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">En curso</p>
              <p className="mt-2 text-3xl font-bold text-yellow-600">
                {viajesEnCurso}
              </p>
            </div>

            <div className="rounded-xl border bg-white p-5 shadow-sm">
              <p className="text-sm text-gray-500">Finalizados</p>
              <p className="mt-2 text-3xl font-bold text-green-600">
                {viajesFinalizados}
              </p>
            </div>
          </div>

          {/* FORMULARIO DE PROGRAMACIÓN */}

          <section className="rounded-xl border bg-white p-5 shadow-sm">
            <div className="mb-5">
              <h3 className="text-lg font-semibold text-gray-900">
                Programar nuevo viaje
              </h3>

              <p className="text-sm text-gray-500">
                Registra el recorrido y asigna los recursos disponibles.
              </p>
            </div>

            {cargandoRecursos ? (
              <p className="py-4 text-sm text-gray-500">
                Consultando camiones y conductores...
              </p>
            ) : (
              <>
                <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg bg-blue-50 p-3">
                    <p className="text-sm text-blue-700">
                      Camiones activos disponibles en el registro
                    </p>
                    <p className="mt-1 text-2xl font-bold text-blue-800">
                      {camiones.length}
                    </p>
                  </div>

                  <div className="rounded-lg bg-green-50 p-3">
                    <p className="text-sm text-green-700">
                      Empleados activos disponibles para asignación
                    </p>
                    <p className="mt-1 text-2xl font-bold text-green-800">
                      {empleados.length}
                    </p>
                  </div>
                </div>

                <form onSubmit={guardarViaje} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Fecha y hora programada *
                      </label>

                      <input
                        type="datetime-local"
                        required
                        value={fechaProgramada}
                        onChange={(e) =>
                          setFechaProgramada(e.target.value)
                        }
                        className="w-full rounded-lg border px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Camión asignado *
                      </label>

                      <select
                        required
                        value={camionId}
                        onChange={(e) => setCamionId(e.target.value)}
                        className="w-full rounded-lg border px-3 py-2"
                      >
                        <option value="">Seleccionar camión</option>

                        {camiones.map((camion) => (
                          <option key={camion.id} value={camion.id}>
                            {camion.codigo} - {camion.nombre}
                            {camion.placa ? ` (${camion.placa})` : ""}
                          </option>
                        ))}
                      </select>

                      {camiones.length === 0 && (
                        <p className="mt-1 text-xs text-red-600">
                          No hay camiones activos registrados.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Conductor
                      </label>

                      <select
                        value={conductorId}
                        onChange={(e) => setConductorId(e.target.value)}
                        className="w-full rounded-lg border px-3 py-2"
                      >
                        <option value="">Sin conductor asignado</option>

                        {empleados.map((empleado) => (
                          <option key={empleado.id} value={empleado.id}>
                            {empleado.nombres} {empleado.apellidos}
                            {empleado.cargo ? ` - ${empleado.cargo}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Origen
                      </label>

                      <input
                        value={origen}
                        onChange={(e) => setOrigen(e.target.value)}
                        className="w-full rounded-lg border px-3 py-2"
                        placeholder="Lugar de salida"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Destino
                      </label>

                      <input
                        value={destino}
                        onChange={(e) => setDestino(e.target.value)}
                        className="w-full rounded-lg border px-3 py-2"
                        placeholder="Zona o destino del recorrido"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Observaciones del viaje
                    </label>

                    <textarea
                      rows={3}
                      value={observacionesViaje}
                      onChange={(e) =>
                        setObservacionesViaje(e.target.value)
                      }
                      className="w-full rounded-lg border px-3 py-2"
                      placeholder="Detalles adicionales de la planificación..."
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={guardandoViaje || camiones.length === 0}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {guardandoViaje
                      ? "Programando..."
                      : "Programar viaje"}
                  </button>
                </form>
              </>
            )}
          </section>

          {/* HISTORIAL Y SEGUIMIENTO */}

          <section className="rounded-xl border bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Registro y seguimiento de viajes
                </h3>

                <p className="text-sm text-gray-500">
                  Consulta los recorridos y administra su estado.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  cargarViajes();
                  cargarRecursos();
                }}
                className="rounded-lg border px-4 py-2 text-sm hover:bg-gray-50"
              >
                Actualizar información
              </button>
            </div>

            <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                value={busquedaViajes}
                onChange={(e) => setBusquedaViajes(e.target.value)}
                placeholder="Buscar por código, origen, destino, camión o conductor..."
                className="rounded-lg border px-3 py-2 md:col-span-2"
              />

              <select
                value={estadoFiltroViajes}
                onChange={(e) => setEstadoFiltroViajes(e.target.value)}
                className="rounded-lg border px-3 py-2"
              >
                <option value="Todos">Todos los estados</option>
                <option value="Programado">Programados</option>
                <option value="EnCurso">En curso</option>
                <option value="Finalizado">Finalizados</option>
                <option value="Cancelado">Cancelados</option>
              </select>
            </div>

            {cargandoViajes ? (
              <p className="py-8 text-center text-sm text-gray-500">
                Cargando viajes...
              </p>
            ) : viajes.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <p className="font-medium text-gray-700">
                  No hay viajes registrados.
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Cuando programes un viaje, aparecerá en este registro.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1150px] text-left text-sm">
                  <thead className="border-b bg-gray-50 text-gray-600">
                    <tr>
                      <th className="px-3 py-3 font-semibold">Código</th>
                      <th className="px-3 py-3 font-semibold">
                        Programación
                      </th>
                      <th className="px-3 py-3 font-semibold">Camión</th>
                      <th className="px-3 py-3 font-semibold">Conductor</th>
                      <th className="px-3 py-3 font-semibold">Recorrido</th>
                      <th className="px-3 py-3 font-semibold">Entregas</th>
                      <th className="px-3 py-3 font-semibold">Estado</th>
                      <th className="px-3 py-3 font-semibold">Acciones</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y">
                    {viajes.map((viaje) => (
                      <tr key={viaje.id} className="align-top hover:bg-gray-50">
                        <td className="px-3 py-3">
                          <p className="font-semibold text-gray-900">
                            {viaje.codigo}
                          </p>
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          {fechaMostrar(viaje.fechaProgramada)}
                          {viaje.fechaInicio && (
                            <p className="mt-1 text-xs text-gray-500">
                              Inicio: {fechaMostrar(viaje.fechaInicio)}
                            </p>
                          )}
                          {viaje.fechaFin && (
                            <p className="mt-1 text-xs text-gray-500">
                              Fin: {fechaMostrar(viaje.fechaFin)}
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-3">
                          <p className="font-medium text-gray-800">
                            {viaje.camion?.nombre || "Sin camión"}
                          </p>
                          <p className="text-xs text-gray-500">
                            {viaje.camion?.placa || viaje.camion?.codigo || ""}
                          </p>
                        </td>

                        <td className="px-3 py-3">
                          {viaje.conductor ? (
                            <>
                              <p className="font-medium text-gray-800">
                                {viaje.conductor.nombres}{" "}
                                {viaje.conductor.apellidos}
                              </p>
                              <p className="text-xs text-gray-500">
                                {viaje.conductor.cargo}
                              </p>
                            </>
                          ) : (
                            <span className="text-gray-400">
                              Sin asignar
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-3">
                          <p>
                            <span className="text-gray-500">Origen:</span>{" "}
                            {viaje.origen || "—"}
                          </p>
                          <p className="mt-1">
                            <span className="text-gray-500">Destino:</span>{" "}
                            {viaje.destino || "—"}
                          </p>
                        </td>

                        <td className="px-3 py-3 text-center">
                          {viaje._count?.entregas ?? 0}
                        </td>

                        <td className="px-3 py-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${colorEstado(
                              viaje.estado
                            )}`}
                          >
                            {viaje.estado === "EnCurso"
                              ? "En curso"
                              : viaje.estado}
                          </span>
                        </td>

                        <td className="px-3 py-3">
                          <div className="flex flex-col gap-2">
                            {viaje.estado === "Programado" && (
                              <>
                                <button
                                  type="button"
                                  disabled={
                                    actualizandoViaje === viaje.id
                                  }
                                  onClick={() =>
                                    actualizarEstadoViaje(viaje, "EnCurso")
                                  }
                                  className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                                >
                                  Iniciar viaje
                                </button>

                                <button
                                  type="button"
                                  disabled={
                                    actualizandoViaje === viaje.id
                                  }
                                  onClick={() =>
                                    actualizarEstadoViaje(viaje, "Cancelado")
                                  }
                                  className="rounded-md border border-red-200 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
                                >
                                  Cancelar
                                </button>
                              </>
                            )}

                            {viaje.estado === "EnCurso" && (
                              <button
                                type="button"
                                disabled={actualizandoViaje === viaje.id}
                                onClick={() =>
                                  actualizarEstadoViaje(viaje, "Finalizado")
                                }
                                className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                              >
                                Finalizar viaje
                              </button>
                            )}

                            {actualizandoViaje === viaje.id && (
                              <span className="text-xs text-gray-500">
                                Actualizando...
                              </span>
                            )}

                            {(viaje.estado === "Finalizado" ||
                              viaje.estado === "Cancelado") && (
                              <span className="text-xs text-gray-400">
                                Sin acciones disponibles
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </section>
      )}
    </main>
  );
}
