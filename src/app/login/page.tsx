"use client";

import { FormEvent, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function FormularioLogin() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  async function iniciarSesion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setCargando(true);

    try {
      const respuesta = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        setError(datos.error || "No se pudo iniciar sesión.");
        return;
      }

      const destino = searchParams.get("next");

      const rutaSegura =
        destino && destino.startsWith("/") && !destino.startsWith("//")
          ? destino
          : "/";

      router.replace(rutaSegura);
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
      <div className="mb-7">
        <h2 className="text-xl font-bold text-slate-900">Iniciar sesión</h2>

        <p className="mt-2 text-sm text-slate-500">
          Ingresa tus credenciales para acceder al sistema.
        </p>
      </div>

      <form onSubmit={iniciarSesion} className="space-y-5">
        <div>
          <label
            htmlFor="username"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Usuario
          </label>

          <input
            id="username"
            type="text"
            autoComplete="username"
            required
            autoFocus
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Ingresa tu usuario"
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Contraseña
          </label>

          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Ingresa tu contraseña"
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={cargando}
          className="w-full rounded-lg bg-blue-900 px-4 py-3 font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {cargando ? "Verificando acceso..." : "Ingresar al sistema"}
        </button>
      </form>

      <div className="mt-7 border-t border-slate-100 pt-5 text-center">
        <p className="text-xs text-slate-400">
          Acceso exclusivo para personal autorizado.
        </p>
      </div>
    </section>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-900 text-2xl font-bold text-white shadow-lg">
            A
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            ÁNGELES S.R.L.
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Sistema Integral de Gestión Empresarial
          </p>
        </div>

        <Suspense
          fallback={
            <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
              <p className="text-center text-sm text-slate-500">
                Cargando formulario de acceso...
              </p>
            </section>
          }
        >
          <FormularioLogin />
        </Suspense>

        <p className="mt-6 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} ÁNGELES S.R.L.
        </p>
      </div>
    </main>
  );
}
