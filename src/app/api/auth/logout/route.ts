import { NextResponse } from "next/server";
import { cerrarSesion } from "@/lib/auth/session";

export async function POST() {
  try {
    await cerrarSesion();

    return NextResponse.json({
      mensaje: "Sesión cerrada correctamente.",
    });
  } catch (error) {
    console.error("Error al cerrar sesión:", error);

    return NextResponse.json(
      { error: "No se pudo cerrar la sesión." },
      { status: 500 }
    );
  }
}