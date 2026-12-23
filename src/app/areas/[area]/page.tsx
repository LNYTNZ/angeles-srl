
import Link from "next/link";
import { notFound } from "next/navigation";

const areas: Record<
  string,
  {
    nombre: string;
    descripcion: string;
    modulos: {
      nombre: string;
      descripcion: string;
      ruta?: string;
    }[];
  }
> = {
  "administracion-finanzas": {
    nombre: "Administración y Finanzas",
    descripcion: "Control administrativo, financiero y económico de ÁNGELES S.R.L.",
    modulos: [
      {
        nombre: "Caja y bancos",
        descripcion: "Control de disponibilidades y movimientos de dinero.",
        ruta: "caja-bancos",
      },
      {
        nombre: "Contabilidad",
        descripcion: "Plan de cuentas, comprobantes, libros contables y balances.",
        ruta: "contabilidad",
      },
      {
        nombre: "Ingresos y egresos",
        descripcion: "Registro y seguimiento de operaciones económicas.",
      },
      {
        nombre: "Cuentas por cobrar y pagar",
        descripcion: "Seguimiento de obligaciones y cobros.",
      },
      {
        nombre: "Informes financieros",
        descripcion: "Consulta de resultados e información financiera.",
      },
    ],
  },
  "comercial-atencion": {
    nombre: "Comercial y Atención al Cliente",
    descripcion: "Gestión de ventas, clientes, pedidos y actividad comercial.",
    modulos: [
      { nombre: "Ventas", descripcion: "Registro y consulta de ventas." },
      { nombre: "Clientes", descripcion: "Administración de información de clientes." },
      { nombre: "Pedidos", descripcion: "Control de solicitudes y pedidos." },
      { nombre: "Precios", descripcion: "Consulta y administración de precios." },
    ],
  },
  "operaciones-logistica": {
    nombre: "Operaciones y Logística",
    descripcion: "Control de inventarios, almacenamiento, transporte y distribución.",
    modulos: [
      { nombre: "Inventarios", descripcion: "Control de existencias y movimientos." },
      { nombre: "Almacén", descripcion: "Control de entradas, salidas y disponibilidad." },
      { nombre: "Distribución", descripcion: "Planificación y seguimiento de entregas." },
      { nombre: "Camiones", descripcion: "Control operativo de vehículos." },
    ],
  },
  "recursos-humanos": {
    nombre: "Recursos Humanos",
    descripcion: "Administración del personal y gestión laboral.",
    modulos: [
      { nombre: "Personal", descripcion: "Registro y administración de trabajadores." },
      { nombre: "Asistencia", descripcion: "Control de asistencia y horarios." },
      { nombre: "Planillas", descripcion: "Gestión de remuneraciones y planillas." },
      { nombre: "Documentación", descripcion: "Archivo de documentos del personal." },
    ],
  },
  "seguridad-legal": {
    nombre: "Seguridad Operativa y Legal",
    descripcion: "Seguimiento de seguridad, cumplimiento y documentación legal.",
    modulos: [
      { nombre: "Seguridad operativa", descripcion: "Control de condiciones de seguridad." },
      { nombre: "Inspecciones", descripcion: "Registro y seguimiento de inspecciones." },
      { nombre: "Documentación legal", descripcion: "Organización de documentos y requisitos legales." },
      { nombre: "Incidentes", descripcion: "Registro y seguimiento de incidentes." },
    ],
  },
  "gerencia-general": {
    nombre: "Gerencia General",
    descripcion: "Supervisión integral y seguimiento del desempeño empresarial.",
    modulos: [
      { nombre: "Indicadores", descripcion: "Consulta de indicadores generales." },
      { nombre: "Reportes", descripcion: "Informes consolidados de la empresa." },
      { nombre: "Seguimiento", descripcion: "Supervisión de actividades y resultados." },
      { nombre: "Decisiones", descripcion: "Información de apoyo para decisiones gerenciales." },
    ],
  },
};

export default async function AreaPage({
  params,
}: {
  params: Promise<{ area: string }>;
}) {
  const { area } = await params;
  const informacion = areas[area];

  if (!informacion) notFound();

  return (
    <main className="mx-auto max-w-[1400px] px-6 py-8 md:px-10 md:py-10">
      <div className="mb-8">
        <div className="mb-4 flex items-center gap-2 text-xs text-slate-400">
          <Link href="/" className="hover:text-[#9b8350]">
            Panel general
          </Link>
          <span>/</span>
          <span className="text-slate-600">{informacion.nombre}</span>
        </div>

        <p className="text-sm font-medium uppercase tracking-[0.16em] text-[#9b8350]">
          Área de gestión
        </p>

        <h1 className="mt-2 text-2xl font-semibold text-[#1b3445] md:text-3xl">
          {informacion.nombre}
        </h1>

        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">
          {informacion.descripcion}
        </p>
      </div>

      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[#1b3445]">
            Módulos del área
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Selecciona un módulo para trabajar.
          </p>
        </div>

        <span className="text-xs text-slate-400">
          {informacion.modulos.length} módulos
        </span>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {informacion.modulos.map((modulo, index) => {
          const contenido = (
            <>
              <span className="text-xs font-semibold tracking-widest text-[#b39b65]">
                MÓDULO {String(index + 1).padStart(2, "0")}
              </span>

              <h3 className="mt-5 text-base font-semibold text-[#1b3445]">
                {modulo.nombre}
              </h3>

              <p className="mt-2 min-h-[48px] text-sm leading-6 text-slate-500">
                {modulo.descripcion}
              </p>

              <div className="mt-5 border-t border-slate-100 pt-4">
                <span className="text-xs font-medium text-slate-400">
                  {modulo.ruta
                    ? "Abrir módulo →"
                    : "Próximamente disponible"}
                </span>
              </div>
            </>
          );

          const clases =
            "block rounded-lg border border-slate-200 bg-white p-6 shadow-sm transition hover:border-[#b6a16d] hover:shadow-md";

          return modulo.ruta ? (
            <Link
              key={modulo.nombre}
              href={`/areas/${area}/${modulo.ruta}`}
              className={clases}
            >
              {contenido}
            </Link>
          ) : (
            <div key={modulo.nombre} className={clases}>
              {contenido}
            </div>
          );
        })}
      </div>
    </main>
  );
}
