
import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const COOKIE_NAME = "angeles_session";
const ISSUER = "angeles-srl";
const AUDIENCE = "angeles-srl-users";

function obtenerClaveSecreta(): Uint8Array | null {
  const secreto = process.env.AUTH_SECRET;

  if (!secreto || secreto.length < 32) {
    return null;
  }

  return new TextEncoder().encode(secreto);
}

export async function proxy(request: NextRequest) {
  const ruta = request.nextUrl.pathname;

  if (ruta.startsWith("/api/auth/")) {
    return NextResponse.next();
  }

  const token = request.cookies.get(COOKIE_NAME)?.value;
  const clave = obtenerClaveSecreta();

  let autorizado = false;

  if (token && clave) {
    try {
      const { payload } = await jwtVerify(token, clave, {
        algorithms: ["HS256"],
        issuer: ISSUER,
        audience: AUDIENCE,
      });

      autorizado =
        payload.sub === "administrador-general" &&
        typeof payload.username === "string" &&
        typeof payload.nombre === "string" &&
        payload.rol === "ADMINISTRADOR_GENERAL";
    } catch {
      autorizado = false;
    }
  }

  if (autorizado) {
    return NextResponse.next();
  }

  if (ruta.startsWith("/api/")) {
    return NextResponse.json(
      { error: "No autorizado. Debes iniciar sesión." },
      { status: 401 }
    );
  }

  const destino = request.nextUrl.clone();
  destino.pathname = "/login";
  destino.search = "";
  destino.searchParams.set("next", ruta);

  return NextResponse.redirect(destino);
}

export const config = {
  matcher: ["/", "/areas/:path*", "/api/:path*"],
};
