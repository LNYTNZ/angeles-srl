import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json({
      conectado: true,
      mensaje: "Conexión con PostgreSQL exitosa",
    });
  } catch (error) {
    console.error("Error de conexión:", error);

    return NextResponse.json(
      {
        conectado: false,
        mensaje: "No se pudo conectar con PostgreSQL",
      },
      { status: 500 }
    );
  }
}