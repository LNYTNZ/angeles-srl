
import path from "node:path";
import crypto from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";

const DIRECTORIO_BASE = path.resolve(
  process.cwd(),
  "storage",
  "documentos-seguridad-legal"
);

const TAMANO_MAXIMO = 10 * 1024 * 1024;

const TIPOS_PERMITIDOS: Record<
  string,
  { mime: string; extension: string }
> = {
  "application/pdf": {
    mime: "application/pdf",
    extension: ".pdf",
  },
  "image/jpeg": {
    mime: "image/jpeg",
    extension: ".jpg",
  },
  "image/png": {
    mime: "image/png",
    extension: ".png",
  },
  "image/webp": {
    mime: "image/webp",
    extension: ".webp",
  },
};

export type ArchivoGuardadoSeguridad = {
  nombreAlmacenado: string;
  rutaArchivo: string;
  tipoMime: string;
  extension: string;
  tamanoBytes: number;
};

function validarContenido(
  buffer: Buffer,
  mime: string
): boolean {
  if (mime === "application/pdf") {
    return buffer.subarray(0, 5).toString() === "%PDF-";
  }

  if (mime === "image/jpeg") {
    return (
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (mime === "image/png") {
    return buffer.subarray(0, 8).equals(
      Buffer.from([
        0x89, 0x50, 0x4e, 0x47,
        0x0d, 0x0a, 0x1a, 0x0a,
      ])
    );
  }

  if (mime === "image/webp") {
    return (
      buffer.subarray(0, 4).toString() === "RIFF" &&
      buffer.subarray(8, 12).toString() === "WEBP"
    );
  }

  return false;
}

export async function guardarArchivoSeguridad(
  archivo: File
): Promise<ArchivoGuardadoSeguridad> {
  if (!archivo || archivo.size <= 0) {
    throw new Error("El archivo está vacío.");
  }

  if (archivo.size > TAMANO_MAXIMO) {
    throw new Error("El archivo supera el límite de 10 MB.");
  }

  const tipo = TIPOS_PERMITIDOS[archivo.type];

  if (!tipo) {
    throw new Error(
      "Formato no permitido. Utiliza PDF, JPG, PNG o WEBP."
    );
  }

  const buffer = Buffer.from(await archivo.arrayBuffer());

  if (!validarContenido(buffer, tipo.mime)) {
    throw new Error(
      "El contenido del archivo no coincide con su formato."
    );
  }

  await mkdir(DIRECTORIO_BASE, { recursive: true });

  const nombreAlmacenado =
    `${crypto.randomUUID()}${tipo.extension}`;

  const rutaCompleta = path.join(
    DIRECTORIO_BASE,
    nombreAlmacenado
  );

  await writeFile(rutaCompleta, buffer, {
    flag: "wx",
    mode: 0o600,
  });

  return {
    nombreAlmacenado,
    rutaArchivo: nombreAlmacenado,
    tipoMime: tipo.mime,
    extension: tipo.extension,
    tamanoBytes: buffer.length,
  };
}

export async function eliminarArchivoSeguridad(
  nombreAlmacenado: string
): Promise<void> {
  if (
    !/^[a-f0-9-]+\.(pdf|jpg|png|webp)$/i.test(
      nombreAlmacenado
    )
  ) {
    throw new Error("Nombre de archivo no válido.");
  }

  const rutaCompleta = path.join(
    DIRECTORIO_BASE,
    nombreAlmacenado
  );

  await unlink(rutaCompleta);
}

export async function obtenerRutaArchivoSeguridad(
  nombreAlmacenado: string
): Promise<string> {
  if (
    !/^[a-f0-9-]+\.(pdf|jpg|png|webp)$/i.test(
      nombreAlmacenado
    )
  ) {
    throw new Error("Nombre de archivo no válido.");
  }

  return path.join(DIRECTORIO_BASE, nombreAlmacenado);
}
