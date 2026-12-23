import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";

const COOKIE_NAME = "angeles_session";
const SESSION_DURATION = 60 * 60 * 8;

const ISSUER = "angeles-srl";
const AUDIENCE = "angeles-srl-users";

function obtenerClaveSecreta(): Uint8Array {
  const secreto = process.env.AUTH_SECRET;

  if (!secreto || secreto.length < 32) {
    throw new Error(
      "AUTH_SECRET no está configurada correctamente en .env"
    );
  }

  return new TextEncoder().encode(secreto);
}

export type SesionUsuario = {
  id: string;
  username: string;
  nombre: string;
  rol: "ADMINISTRADOR_GENERAL";
};

export async function verificarCredenciales(
  username: string,
  password: string
): Promise<SesionUsuario | null> {
  const usuarioConfigurado = process.env.ADMIN_USERNAME;
  const hashConfigurado = process.env.ADMIN_PASSWORD_HASH;

  if (!usuarioConfigurado || !hashConfigurado) {
    throw new Error(
      "Las credenciales del Administrador General no están configuradas."
    );
  }

  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    username !== usuarioConfigurado
  ) {
    return null;
  }

  const passwordValida = await bcrypt.compare(
    password,
    hashConfigurado
  );

  if (!passwordValida) {
    return null;
  }

  return {
    id: "administrador-general",
    username: usuarioConfigurado,
    nombre: "Administrador General",
    rol: "ADMINISTRADOR_GENERAL",
  };
}

export async function crearSesion(
  usuario: SesionUsuario
): Promise<void> {
  const ahora = Math.floor(Date.now() / 1000);

  const token = await new SignJWT({
    username: usuario.username,
    nombre: usuario.nombre,
    rol: usuario.rol,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(usuario.id)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(ahora)
    .setExpirationTime(ahora + SESSION_DURATION)
    .sign(obtenerClaveSecreta());

  const cookieStore = await cookies();

  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_DURATION,
  });
}

export async function obtenerSesion(): Promise<SesionUsuario | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;

    if (!token) {
      return null;
    }

    const { payload } = await jwtVerify(
      token,
      obtenerClaveSecreta(),
      {
        algorithms: ["HS256"],
        issuer: ISSUER,
        audience: AUDIENCE,
      }
    );

    if (
      payload.sub !== "administrador-general" ||
      typeof payload.username !== "string" ||
      typeof payload.nombre !== "string" ||
      payload.rol !== "ADMINISTRADOR_GENERAL"
    ) {
      return null;
    }

    return {
      id: payload.sub,
      username: payload.username,
      nombre: payload.nombre,
      rol: "ADMINISTRADOR_GENERAL",
    };
  } catch {
    return null;
  }
}

export async function cerrarSesion(): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}

export async function exigirSesion(): Promise<SesionUsuario> {
  const sesion = await obtenerSesion();

  if (!sesion) {
    throw new Error("No autorizado. Debes iniciar sesión.");
  }

  return sesion;
}