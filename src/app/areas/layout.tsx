import Link from "next/link";

const areas = [
  { id: "01", nombre: "Administración y Finanzas", slug: "administracion-finanzas" },
  { id: "02", nombre: "Comercial y Atención al Cliente", slug: "comercial-atencion" },
  { id: "03", nombre: "Operaciones y Logística", slug: "operaciones-logistica" },
  { id: "04", nombre: "Recursos Humanos", slug: "recursos-humanos" },
  { id: "05", nombre: "Seguridad Operativa y Legal", slug: "seguridad-legal" },
  { id: "06", nombre: "Gerencia General", slug: "gerencia-general" },
];

export default function AreasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-[#f3f5f7] text-[#202b36]">
      <aside className="hidden w-[260px] shrink-0 flex-col bg-[#142b3a] text-white lg:flex">
        <div className="border-b border-white/10 px-7 py-7">
          <Link href="/" className="text-xl font-semibold tracking-[0.16em]">
            ÁNGELES
          </Link>
          <p className="mt-1 text-[10px] tracking-[0.2em] text-[#b6a16d]">
            SOCIEDAD DE RESPONSABILIDAD LIMITADA
          </p>
        </div>

        <nav className="px-5 py-7">
          <Link
            href="/"
            className="mb-6 block rounded-md px-4 py-3 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            Panel general
          </Link>

          <p className="mb-4 px-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
            Áreas de gestión
          </p>

          <div className="space-y-1">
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
          </div>
        </nav>

        <div className="mt-auto border-t border-white/10 px-7 py-6">
          <p className="text-xs font-medium">Administrador General</p>
          <p className="mt-1 text-[11px] text-slate-400">
            Sistema de gestión empresarial
          </p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="border-b border-slate-200 bg-white px-6 py-5 md:px-10">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
            ÁNGELES S.R.L. / Gestión empresarial
          </p>
          <p className="mt-1 text-sm font-medium text-[#1b3445]">
            Áreas de gestión
          </p>
        </header>

        {children}
      </div>
    </div>
  );
}