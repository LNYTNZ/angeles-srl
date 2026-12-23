
import Link from "next/link";
import LogoutButton from "@/components/logout-button";

const areas = [
  {
    id: "01",
    slug: "administracion-finanzas",
    nombre: "Administración y Finanzas",
    descripcion: "Control administrativo, financiero y económico de la empresa.",
    modulos: ["Caja y bancos", "Ingresos y egresos", "Contabilidad", "Informes financieros"],
  },
  {
    id: "02",
    slug: "comercial-atencion",
    nombre: "Comercial y Atención al Cliente",
    descripcion: "Gestión de ventas, clientes, pedidos y precios.",
    modulos: ["Ventas", "Clientes", "Pedidos", "Precios"],
  },
  {
    id: "03",
    slug: "operaciones-logistica",
    nombre: "Operaciones y Logística",
    descripcion: "Control de inventarios, distribución y transporte.",
    modulos: ["Inventarios", "Distribución", "Camiones", "Almacén"],
  },
  {
    id: "04",
    slug: "recursos-humanos",
    nombre: "Recursos Humanos",
    descripcion: "Administración del personal y gestión laboral.",
    modulos: ["Personal", "Asistencia", "Planillas", "Documentación"],
  },
  {
    id: "05",
    slug: "seguridad-legal",
    nombre: "Seguridad Operativa y Legal",
    descripcion: "Control de seguridad, cumplimiento y documentación legal.",
    modulos: ["Seguridad", "Inspecciones", "Documentación legal", "Incidentes"],
  },
  {
    id: "06",
    slug: "gerencia-general",
    nombre: "Gerencia General",
    descripcion: "Supervisión general y seguimiento del desempeño empresarial.",
    modulos: ["Indicadores", "Reportes", "Seguimiento", "Decisiones"],
  },
];

const indicadores = [
  { etiqueta: "Ventas del día", valor: "—", detalle: "Sin registros" },
  { etiqueta: "Garrafas disponibles", valor: "—", detalle: "Sin registros" },
  { etiqueta: "Entregas pendientes", valor: "—", detalle: "Sin registros" },
  { etiqueta: "Personal activo", valor: "—", detalle: "Sin registros" },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f3f5f7] text-[#202b36]">
      <div className="flex min-h-screen">
        <aside className="hidden w-[260px] shrink-0 flex-col bg-[#142b3a] text-white lg:flex">
          <div className="border-b border-white/10 px-7 py-7">
            <div className="text-xl font-semibold tracking-[0.16em]">
              ÁNGELES
            </div>
            <div className="mt-1 text-[10px] tracking-[0.28em] text-[#b6a16d]">
              SOCIEDAD DE RESPONSABILIDAD LIMITADA
            </div>
          </div>

          <div className="px-6 py-7">
            <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Principal
            </p>
            <div className="rounded-md border border-white/10 bg-white/10 px-4 py-3 text-sm font-medium">
              Panel general
            </div>
          </div>

          <div className="px-6">
            <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Áreas de gestión
            </p>

            <nav className="space-y-1">
              {areas.map((area) => (
                <Link
                  key={area.id}
                  href={`/areas/${area.slug}`}
                  className="block rounded-md px-4 py-3 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  <span className="mr-3 text-xs text-[#b6a16d]">
                    {area.id}
                  </span>
                  {area.nombre}
                </Link>
              ))}
            </nav>
          </div>

          <div className="mt-auto border-t border-white/10 px-7 py-6">
            <p className="text-xs font-medium text-white">
              Administrador General
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Sistema de gestión empresarial
            </p>
          </div>
        </aside>

        <section className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5 md:px-10">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
                ÁNGELES S.R.L. / Gestión empresarial
              </p>
              <h1 className="mt-1 text-xl font-semibold text-[#1b3445]">
                Panel general
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <div className="text-right">
                <p className="text-sm font-medium text-[#263b4a]">
                  Administrador General
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Vista general del sistema
                </p>
              </div>

              <LogoutButton />
            </div>
          </header>

          <div className="mx-auto max-w-[1500px] px-6 py-8 md:px-10 md:py-10">
            <div className="mb-9">
              <p className="text-sm font-medium text-[#9b8350]">
                CENTRO DE CONTROL
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#1b3445] md:text-3xl">
                Administración empresarial
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                Supervisión y acceso centralizado a las diferentes áreas
                operativas y administrativas de la empresa.
              </p>
            </div>

            <div className="mb-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {indicadores.map((indicador) => (
                <div
                  key={indicador.etiqueta}
                  className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <p className="text-xs font-medium text-slate-500">
                    {indicador.etiqueta}
                  </p>
                  <p className="mt-4 text-3xl font-semibold text-[#1b3445]">
                    {indicador.valor}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    {indicador.detalle}
                  </p>
                </div>
              ))}
            </div>

            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-[#1b3445]">
                  Áreas de gestión
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Selecciona un área para ingresar a sus módulos.
                </p>
              </div>
              <span className="text-xs text-slate-400">
                06 áreas establecidas
              </span>
            </div>

            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {areas.map((area) => (
                <Link
                  key={area.id}
                  href={`/areas/${area.slug}`}
                  className="group rounded-lg border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-[#b6a16d] hover:shadow-md"
                >
                  <div className="flex items-start justify-between">
                    <span className="text-sm font-semibold tracking-widest text-[#b39b65]">
                      {area.id}
                    </span>
                    <span className="text-lg text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#b39b65]">
                      →
                    </span>
                  </div>

                  <h4 className="mt-5 text-base font-semibold text-[#1b3445]">
                    {area.nombre}
                  </h4>

                  <p className="mt-2 min-h-[42px] text-sm leading-6 text-slate-500">
                    {area.descripcion}
                  </p>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-400">
                      Módulos principales
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {area.modulos.map((modulo) => (
                        <span
                          key={modulo}
                          className="rounded bg-[#f2f4f5] px-2.5 py-1.5 text-[11px] text-slate-600"
                        >
                          {modulo}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 text-xs font-semibold text-[#9b8350]">
                    Acceder al área →
                  </div>
                </Link>
              ))}
            </div>

            <footer className="mt-12 border-t border-slate-200 py-5 text-center text-xs text-slate-400">
              ÁNGELES S.R.L. © Sistema integral de gestión empresarial
            </footer>
          </div>
        </section>
      </div>
    </main>
  );
}
