import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import {
  verificarCredenciales,
  crearSesion,
} from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  try {
    const datos = await request.json();
    const { username, password } = datos;

    const hash = process.env.ADMIN_PASSWORD_HASH || "";

    const pruebaDirecta =
      typeof password === "string" && hash
        ? await bcrypt.compare(password, hash)
        : false;

    console.log("DIAGNÓSTICO BCRYPT:", {
      usuarioCorrecto:
        typeof username === "string" &&
        username.trim() === process.env.ADMIN_USERNAME,
      hashCargado: Boolean(hash),
      longitudHash: hash.length,
      longitudContraseña:
        typeof password === "string" ? password.length : 0,
      pruebaDirecta,
    });

    const usuario = await verificarCredenciales(
      typeof username === "string" ? username.trim() : "",
      typeof password === "string" ? password : ""
    );

    console.log("RESULTADO FUNCIÓN:", Boolean(usuario));

    if (!usuario) {
      return NextResponse.json(
        { error: "Usuario o contraseña incorrectos." },
        { status: 401 }
      );
    }

    await crearSesion(usuario);

    return NextResponse.json({
      mensaje: "Inicio de sesión correcto.",
    });
  } catch (error) {
    console.error("Error en inicio de sesión:", error);

    return NextResponse.json(
      { error: "No se pudo iniciar sesión." },
      { status: 500 }
    );
  }
}