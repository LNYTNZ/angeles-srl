
"use client";

import { useEffect, useMemo, useState } from "react";

type Comprobante = {
  id: string;
  numero: string;
  fecha: string;
  concepto: string;
  estado: string;
};

type Documento = {
  id: string;
  tipo: string;
  numero: string | null;
  fechaEmision: string;
  emisor: string | null;
  descripcion: string;
  monto: number | string | null;
  moneda: string;
  nombreArchivo: string | null;
  rutaArchivo: string | null;
  tipoArchivo: string | null;
  tamanoArchivo: number | null;
  estado: string;
  observaciones: string | null;
  comprobanteId: string | null;
  comprobante?: Comprobante | null;
  createdAt: string;
};

type Adjunto = {
  id: string;
  nombreOriginal: string;
  tipoMime: string;
  extension: string;
  tamanoBytes: number;
  createdAt: string;
};

type Formulario = {
  tipo: string;
  numero: string;
  fechaEmision: string;
  emisor: string;
  descripcion: string;
  monto: string;
  moneda: string;
  estado: string;
  observaciones: string;
  comprobanteId: string;
};

const formularioInicial: Formulario = {
  tipo: "Factura",
  numero: "",
  fechaEmision: new Date().toLocaleDateString("en-CA"),
  emisor: "",
  descripcion: "",
  monto: "",
  moneda: "BOB",
  estado: "Vigente",
  observaciones: "",
  comprobanteId: "",
};

const tiposDocumento = [
  "Factura",
  "Recibo",
  "Comprobante de pago",
  "Nota de entrega",
  "Contrato",
  "Orden de compra",
  "Extracto bancario",
  "Nota de débito",
  "Nota de crédito",
  "Documento tributario",
  "Otro",
];

const dinero = (valor: number | string | null) =>
  Number(valor ?? 0).toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const fechaFormato = (fecha: string) => {
  if (!fecha) return "-";

  return new Date(`${fecha.slice(0, 10)}T12:00:00`).toLocaleDateString(
    "es-BO"
  );
};

const tamanoFormato = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export default function DocumentacionContablePage() {
  const [documentos, setDocumentos] = useState<Documento[]>([]);
  const [comprobantes, setComprobantes] = useState<Comprobante[]>([]);
  const [formulario, setFormulario] =
    useState<Formulario>(formularioInicial);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("Todos");
  const [filtroEstado, setFiltroEstado] = useState("Todos");

  const [documentoSeleccionado, setDocumentoSeleccionado] =
    useState<string | null>(null);

  const [modoEdicion, setModoEdicion] = useState(false);

  // Estados de archivos adjuntos
  const [adjuntos, setAdjuntos] = useState<Adjunto[]>([]);
  const [archivosSeleccionados, setArchivosSeleccionados] =
    useState<File[]>([]);
  const [cargandoAdjuntos, setCargandoAdjuntos] = useState(false);
  const [subiendoAdjuntos, setSubiendoAdjuntos] = useState(false);
  const [eliminandoAdjunto, setEliminandoAdjunto] = useState<string | null>(
    null
  );

  const cargarDatos = async () => {
    try {
      setCargando(true);
      setError("");

      const [respuestaDocumentos, respuestaComprobantes] =
        await Promise.all([
          fetch("/api/contabilidad/documentacion"),
          fetch("/api/contabilidad/comprobantes"),
        ]);

      if (!respuestaDocumentos.ok || !respuestaComprobantes.ok) {
        throw new Error("No se pudo conectar con la información contable.");
      }

      const datosDocumentos = await respuestaDocumentos.json();
      const datosComprobantes = await respuestaComprobantes.json();

      setDocumentos(
        Array.isArray(datosDocumentos) ? datosDocumentos : []
      );

      setComprobantes(
        Array.isArray(datosComprobantes) ? datosComprobantes : []
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al cargar la documentación."
      );
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const documentosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return documentos.filter((documento) => {
      const coincideBusqueda =
        !termino ||
        documento.tipo.toLowerCase().includes(termino) ||
        (documento.numero ?? "").toLowerCase().includes(termino) ||
        documento.descripcion.toLowerCase().includes(termino) ||
        (documento.emisor ?? "").toLowerCase().includes(termino);

      const coincideTipo =
        filtroTipo === "Todos" || documento.tipo === filtroTipo;

      const coincideEstado =
        filtroEstado === "Todos" || documento.estado === filtroEstado;

      return coincideBusqueda && coincideTipo && coincideEstado;
    });
  }, [documentos, busqueda, filtroTipo, filtroEstado]);

  const totalDocumentos = documentos.length;

  const totalVigentes = documentos.filter(
    (documento) => documento.estado === "Vigente"
  ).length;

  const totalAnulados = documentos.filter(
    (documento) => documento.estado === "Anulado"
  ).length;

  const totalImportes = documentos
    .filter((documento) => documento.estado === "Vigente")
    .reduce(
      (total, documento) => total + Number(documento.monto ?? 0),
      0
    );

  const actualizarCampo = (
    campo: keyof Formulario,
    valor: string
  ) => {
    setFormulario((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));
  };

  const limpiarFormulario = () => {
    setFormulario({
      ...formularioInicial,
      fechaEmision: new Date().toLocaleDateString("en-CA"),
    });

    setDocumentoSeleccionado(null);
    setModoEdicion(false);
    setMensaje("");
    setError("");
  };

  const registrarDocumento = async (
    evento: React.FormEvent<HTMLFormElement>
  ) => {
    evento.preventDefault();

    setError("");
    setMensaje("");

    if (!formulario.descripcion.trim()) {
      setError("Debes ingresar la descripción del documento.");
      return;
    }

    if (!formulario.fechaEmision) {
      setError("Debes seleccionar la fecha de emisión.");
      return;
    }

    if (
      formulario.monto.trim() !== "" &&
      (!Number.isFinite(Number(formulario.monto)) ||
        Number(formulario.monto) < 0)
    ) {
      setError("El importe debe ser un número válido mayor o igual a cero.");
      return;
    }

    try {
      setGuardando(true);

      const datos = {
        ...formulario,
        numero: formulario.numero.trim() || null,
        emisor: formulario.emisor.trim() || null,
        monto:
          formulario.monto.trim() === ""
            ? null
            : Number(formulario.monto),
        observaciones: formulario.observaciones.trim() || null,
        comprobanteId: formulario.comprobanteId || null,
      };

      const respuesta = await fetch(
        "/api/contabilidad/documentacion",
        {
          method: modoEdicion ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...datos,
            id: documentoSeleccionado,
          }),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo guardar el documento."
        );
      }

      setMensaje(
        modoEdicion
          ? "Documento actualizado correctamente."
          : "Documento registrado correctamente."
      );

      limpiarFormulario();
      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar."
      );
    } finally {
      setGuardando(false);
    }
  };

  const editarDocumento = (documento: Documento) => {
    setFormulario({
      tipo: documento.tipo,
      numero: documento.numero ?? "",
      fechaEmision: documento.fechaEmision.slice(0, 10),
      emisor: documento.emisor ?? "",
      descripcion: documento.descripcion,
      monto:
        documento.monto === null ? "" : String(documento.monto),
      moneda: documento.moneda,
      estado: documento.estado,
      observaciones: documento.observaciones ?? "",
      comprobanteId: documento.comprobanteId ?? "",
    });

    setDocumentoSeleccionado(documento.id);
    setModoEdicion(true);
    setMensaje("");
    setError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cambiarEstado = async (
    documento: Documento,
    nuevoEstado: string
  ) => {
    if (
      !window.confirm(
        `¿Deseas cambiar el estado del documento a ${nuevoEstado}?`
      )
    ) {
      return;
    }

    try {
      setError("");
      setMensaje("");

      const respuesta = await fetch(
        "/api/contabilidad/documentacion",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: documento.id,
            estado: nuevoEstado,
          }),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo actualizar el estado."
        );
      }

      setMensaje("Estado del documento actualizado.");
      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al actualizar el documento."
      );
    }
  };

  // CONSULTAR ADJUNTOS DE UN DOCUMENTO
  const cargarAdjuntos = async (documentoId: string) => {
    try {
      setCargandoAdjuntos(true);
      setError("");
      setAdjuntos([]);
      setArchivosSeleccionados([]);

      const respuesta = await fetch(
        `/api/contabilidad/documentacion/adjuntos?documentoId=${encodeURIComponent(documentoId)}`
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudieron consultar los adjuntos."
        );
      }

      setAdjuntos(
        Array.isArray(resultado.adjuntos) ? resultado.adjuntos : []
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al consultar los archivos adjuntos."
      );
    } finally {
      setCargandoAdjuntos(false);
    }
  };

  // ABRIR O CERRAR EL DETALLE DEL DOCUMENTO
  const alternarDetalle = async (documentoId: string) => {
    if (documentoSeleccionado === documentoId && !modoEdicion) {
      setDocumentoSeleccionado(null);
      setAdjuntos([]);
      setArchivosSeleccionados([]);
      return;
    }

    setDocumentoSeleccionado(documentoId);
    setAdjuntos([]);
    setArchivosSeleccionados([]);

    await cargarAdjuntos(documentoId);
  };

  // CARGAR ARCHIVOS AL SERVIDOR
  const subirArchivos = async (documentoId: string) => {
    if (archivosSeleccionados.length === 0) {
      setError("Selecciona al menos un archivo para adjuntar.");
      return;
    }

    if (archivosSeleccionados.length > 10) {
      setError("Puedes seleccionar un máximo de 10 archivos por operación.");
      return;
    }

    const tamanoMaximo = 10 * 1024 * 1024;

    for (const archivo of archivosSeleccionados) {
      if (archivo.size > tamanoMaximo) {
        setError(`El archivo ${archivo.name} supera los 10 MB.`);
        return;
      }

      if (archivo.size <= 0) {
        setError(`El archivo ${archivo.name} está vacío.`);
        return;
      }
    }

    try {
      setSubiendoAdjuntos(true);
      setError("");
      setMensaje("");

      const datos = new FormData();
      datos.append("documentoId", documentoId);

      archivosSeleccionados.forEach((archivo) => {
        datos.append("archivos", archivo);
      });

      const respuesta = await fetch(
        "/api/contabilidad/documentacion/adjuntos",
        {
          method: "POST",
          body: datos,
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudieron cargar los archivos."
        );
      }

      setMensaje("Archivos adjuntados correctamente.");
      setArchivosSeleccionados([]);

      const selector = document.getElementById(
        "selector-adjuntos"
      ) as HTMLInputElement | null;

      if (selector) {
        selector.value = "";
      }

      await cargarAdjuntos(documentoId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar los archivos."
      );
    } finally {
      setSubiendoAdjuntos(false);
    }
  };

  // ELIMINAR UN ARCHIVO ADJUNTO
  const eliminarAdjunto = async (adjunto: Adjunto) => {
    if (
      !window.confirm(
        `¿Deseas eliminar el archivo "${adjunto.nombreOriginal}"?`
      )
    ) {
      return;
    }

    try {
      setEliminandoAdjunto(adjunto.id);
      setError("");
      setMensaje("");

      const respuesta = await fetch(
        `/api/contabilidad/documentacion/adjuntos/${encodeURIComponent(adjunto.id)}`,
        {
          method: "DELETE",
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo eliminar el archivo."
        );
      }

      setMensaje("Archivo eliminado correctamente.");

      if (documentoSeleccionado) {
        await cargarAdjuntos(documentoSeleccionado);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al eliminar el archivo."
      );
    } finally {
      setEliminandoAdjunto(null);
    }
  };

  const exportarCSV = () => {
    const encabezado = [
      "Tipo",
      "Número",
      "Fecha de emisión",
      "Emisor",
      "Descripción",
      "Importe",
      "Moneda",
      "Estado",
      "Comprobante",
    ];

    const filas = documentosFiltrados.map((documento) => [
      documento.tipo,
      documento.numero ?? "",
      documento.fechaEmision.slice(0, 10),
      documento.emisor ?? "",
      documento.descripcion,
      documento.monto ?? "",
      documento.moneda,
      documento.estado,
      documento.comprobante?.numero ?? "",
    ]);

    const contenido = [encabezado, ...filas]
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
    enlace.download = "documentacion-contable.csv";
    enlace.click();

    URL.revokeObjectURL(url);
  };

  const campoEstilo =
    "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#9b8350] focus:ring-1 focus:ring-[#9b8350]";

  const botonSecundario =
    "rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100";

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#9b8350]">
              Administración y Finanzas / Contabilidad
            </p>

            <h1 className="mt-2 text-3xl font-bold text-[#1b3445]">
              Documentación contable
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              Registro, organización y seguimiento de documentos de respaldo.
            </p>
          </div>

          <button
            type="button"
            onClick={exportarCSV}
            disabled={documentosFiltrados.length === 0}
            className="rounded-lg bg-[#1b3445] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#294b60] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Exportar listado CSV
          </button>
        </header>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {mensaje && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {mensaje}
          </div>
        )}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              titulo: "Documentos registrados",
              valor: totalDocumentos.toString(),
            },
            {
              titulo: "Documentos vigentes",
              valor: totalVigentes.toString(),
            },
            {
              titulo: "Documentos anulados",
              valor: totalAnulados.toString(),
            },
            {
              titulo: "Importe de documentos vigentes",
              valor: `Bs ${dinero(totalImportes)}`,
            },
          ].map((indicador) => (
            <div
              key={indicador.titulo}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <p className="text-sm text-slate-500">
                {indicador.titulo}
              </p>
              <p className="mt-2 text-2xl font-bold text-[#1b3445]">
                {indicador.valor}
              </p>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-[#1b3445]">
                {modoEdicion ? "Editar documento" : "Registrar documento"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Ingresa los datos del documento de respaldo contable.
              </p>
            </div>

            {modoEdicion && (
              <button
                type="button"
                onClick={limpiarFormulario}
                className={botonSecundario}
              >
                Cancelar edición
              </button>
            )}
          </div>

          <form onSubmit={registrarDocumento} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <label className="text-sm font-medium text-slate-700">
                Tipo de documento *
                <select
                  value={formulario.tipo}
                  onChange={(e) => actualizarCampo("tipo", e.target.value)}
                  className={campoEstilo}
                  required
                >
                  {tiposDocumento.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {tipo}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm font-medium text-slate-700">
                Número o referencia
                <input
                  value={formulario.numero}
                  onChange={(e) =>
                    actualizarCampo("numero", e.target.value)
                  }
                  className={campoEstilo}
                  placeholder="Ej. FAC-000125"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Fecha de emisión *
                <input
                  type="date"
                  value={formulario.fechaEmision}
                  onChange={(e) =>
                    actualizarCampo("fechaEmision", e.target.value)
                  }
                  className={campoEstilo}
                  required
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Emisor o proveedor
                <input
                  value={formulario.emisor}
                  onChange={(e) =>
                    actualizarCampo("emisor", e.target.value)
                  }
                  className={campoEstilo}
                  placeholder="Nombre o razón social"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Importe
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formulario.monto}
                  onChange={(e) =>
                    actualizarCampo("monto", e.target.value)
                  }
                  className={campoEstilo}
                  placeholder="0.00"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Moneda
                <select
                  value={formulario.moneda}
                  onChange={(e) =>
                    actualizarCampo("moneda", e.target.value)
                  }
                  className={campoEstilo}
                >
                  <option value="BOB">Bolivianos (BOB)</option>
                  <option value="USD">Dólares (USD)</option>
                </select>
              </label>

              <label className="text-sm font-medium text-slate-700 md:col-span-3">
                Descripción del documento *
                <input
                  value={formulario.descripcion}
                  onChange={(e) =>
                    actualizarCampo("descripcion", e.target.value)
                  }
                  className={campoEstilo}
                  placeholder="Describe el contenido y motivo del documento"
                  required
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Comprobante contable asociado
                <select
                  value={formulario.comprobanteId}
                  onChange={(e) =>
                    actualizarCampo("comprobanteId", e.target.value)
                  }
                  className={campoEstilo}
                >
                  <option value="">Sin comprobante asociado</option>
                  {comprobantes.map((comprobante) => (
                    <option key={comprobante.id} value={comprobante.id}>
                      {comprobante.numero} - {comprobante.concepto}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm font-medium text-slate-700">
                Estado
                <select
                  value={formulario.estado}
                  onChange={(e) =>
                    actualizarCampo("estado", e.target.value)
                  }
                  className={campoEstilo}
                >
                  <option value="Vigente">Vigente</option>
                  <option value="Anulado">Anulado</option>
                  <option value="Archivado">Archivado</option>
                  <option value="Pendiente">Pendiente</option>
                </select>
              </label>

              <label className="text-sm font-medium text-slate-700 md:col-span-3">
                Observaciones
                <textarea
                  rows={3}
                  value={formulario.observaciones}
                  onChange={(e) =>
                    actualizarCampo("observaciones", e.target.value)
                  }
                  className={campoEstilo}
                  placeholder="Información adicional..."
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-4">
              <button
                type="submit"
                disabled={guardando}
                className="rounded-lg bg-[#1b3445] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#294b60] disabled:opacity-50"
              >
                {guardando
                  ? "Guardando..."
                  : modoEdicion
                    ? "Guardar cambios"
                    : "Registrar documento"}
              </button>

              <button
                type="button"
                onClick={limpiarFormulario}
                className={botonSecundario}
              >
                Limpiar formulario
              </button>
            </div>
          </form>

          <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
            Los archivos adjuntos se administran desde el detalle de cada
            documento. Se admiten PDF, JPG, PNG y WEBP, hasta 10 MB por archivo.
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-xl font-bold text-[#1b3445]">
              Archivo documental
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Consulta y administra los documentos registrados.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className={campoEstilo}
                placeholder="Buscar por número, emisor o descripción"
              />

              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                className={campoEstilo}
              >
                <option value="Todos">Todos los tipos</option>
                {tiposDocumento.map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {tipo}
                  </option>
                ))}
              </select>

              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className={campoEstilo}
              >
                <option value="Todos">Todos los estados</option>
                <option value="Vigente">Vigente</option>
                <option value="Anulado">Anulado</option>
                <option value="Archivado">Archivado</option>
                <option value="Pendiente">Pendiente</option>
              </select>
            </div>
          </div>

          {cargando ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Cargando documentación...
            </div>
          ) : documentosFiltrados.length === 0 ? (
            <div className="p-10 text-center">
              <h3 className="font-semibold text-slate-800">
                No hay documentos registrados.
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Los documentos que registres aparecerán en este listado.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-[#1b3445] text-white">
                  <tr>
                    <th className="px-4 py-3">Tipo / Número</th>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Emisor</th>
                    <th className="px-4 py-3">Descripción</th>
                    <th className="px-4 py-3 text-right">Importe</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Comprobante</th>
                    <th className="px-4 py-3">Acciones</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {documentosFiltrados.map((documento) => (
                    <tr
                      key={documento.id}
                      className="hover:bg-slate-50"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1b3445]">
                          {documento.tipo}
                        </p>
                        <p className="text-xs text-slate-500">
                          {documento.numero || "Sin número"}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        {fechaFormato(documento.fechaEmision)}
                      </td>

                      <td className="px-4 py-3">
                        {documento.emisor || "-"}
                      </td>

                      <td className="max-w-xs px-4 py-3">
                        <p className="truncate">
                          {documento.descripcion}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                        {documento.monto === null
                          ? "-"
                          : `${documento.moneda} ${dinero(documento.monto)}`}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            documento.estado === "Vigente"
                              ? "bg-emerald-100 text-emerald-800"
                              : documento.estado === "Anulado"
                                ? "bg-red-100 text-red-800"
                                : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {documento.estado}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        {documento.comprobante?.numero || "-"}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => alternarDetalle(documento.id)}
                            className={botonSecundario}
                          >
                            {documentoSeleccionado === documento.id
                              ? "Cerrar detalle"
                              : "Detalle"}
                          </button>

                          <button
                            type="button"
                            onClick={() => editarDocumento(documento)}
                            className={botonSecundario}
                          >
                            Editar
                          </button>

                          {documento.estado !== "Anulado" && (
                            <button
                              type="button"
                              onClick={() =>
                                cambiarEstado(documento, "Anulado")
                              }
                              className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                            >
                              Anular
                            </button>
                          )}
                        </div>

                        {documentoSeleccionado === documento.id && (
                          <div className="mt-3 min-w-64 space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                            <div className="text-xs text-slate-600">
                              <p>
                                <strong>Observaciones:</strong>{" "}
                                {documento.observaciones || "Sin observaciones"}
                              </p>

                              <p className="mt-2">
                                <strong>Registro:</strong>{" "}
                                {fechaFormato(documento.createdAt)}
                              </p>
                            </div>

                            <div className="border-t border-slate-200 pt-3">
                              <h3 className="font-semibold text-[#1b3445]">
                                Archivos adjuntos
                              </h3>

                              <p className="mt-1 text-xs text-slate-500">
                                Selecciona archivos PDF o imágenes para
                                respaldar este documento.
                              </p>

                              <input
                                id="selector-adjuntos"
                                type="file"
                                multiple
                                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                                onChange={(e) =>
                                  setArchivosSeleccionados(
                                    Array.from(e.target.files ?? [])
                                  )
                                }
                                className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#1b3445] file:px-3 file:py-2 file:font-medium file:text-white hover:file:bg-[#294b60]"
                              />

                              {archivosSeleccionados.length > 0 && (
                                <div className="mt-2 text-xs text-slate-600">
                                  {archivosSeleccionados.length} archivo(s)
                                  seleccionado(s).
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() => subirArchivos(documento.id)}
                                disabled={
                                  subiendoAdjuntos ||
                                  archivosSeleccionados.length === 0
                                }
                                className="mt-3 rounded-lg bg-[#1b3445] px-4 py-2 text-xs font-semibold text-white hover:bg-[#294b60] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {subiendoAdjuntos
                                  ? "Cargando archivos..."
                                  : "Adjuntar archivos"}
                              </button>
                            </div>

                            <div className="border-t border-slate-200 pt-3">
                              <h4 className="mb-2 text-sm font-semibold text-[#1b3445]">
                                Archivos registrados
                              </h4>

                              {cargandoAdjuntos ? (
                                <p className="text-xs text-slate-500">
                                  Consultando archivos...
                                </p>
                              ) : adjuntos.length === 0 ? (
                                <p className="text-xs text-slate-500">
                                  Este documento todavía no tiene archivos
                                  adjuntos.
                                </p>
                              ) : (
                                <div className="space-y-2">
                                  {adjuntos.map((adjunto) => (
                                    <div
                                      key={adjunto.id}
                                      className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-center"
                                    >
                                      <div className="min-w-0">
                                        <p className="break-all text-xs font-semibold text-slate-700">
                                          {adjunto.nombreOriginal}
                                        </p>
                                        <p className="mt-1 text-xs text-slate-500">
                                          {tamanoFormato(adjunto.tamanoBytes)}
                                          {" · "}
                                          {fechaFormato(adjunto.createdAt)}
                                        </p>
                                      </div>

                                      <div className="flex shrink-0 gap-2">
                                        <a
                                          href={`/api/contabilidad/documentacion/adjuntos/${encodeURIComponent(adjunto.id)}`}
                                          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                        >
                                          Descargar
                                        </a>

                                        <button
                                          type="button"
                                          onClick={() =>
                                            eliminarAdjunto(adjunto)
                                          }
                                          disabled={
                                            eliminandoAdjunto === adjunto.id
                                          }
                                          className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                                        >
                                          {eliminandoAdjunto === adjunto.id
                                            ? "Eliminando..."
                                            : "Eliminar"}
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
