-- CreateTable
CREATE TABLE "DocumentoAdjunto" (
    "id" TEXT NOT NULL,
    "documentoId" TEXT NOT NULL,
    "nombreOriginal" TEXT NOT NULL,
    "nombreAlmacenado" TEXT NOT NULL,
    "rutaArchivo" TEXT NOT NULL,
    "tipoMime" TEXT NOT NULL,
    "extension" TEXT NOT NULL,
    "tamanoBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentoAdjunto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DocumentoAdjunto_nombreAlmacenado_key" ON "DocumentoAdjunto"("nombreAlmacenado");

-- CreateIndex
CREATE INDEX "DocumentoAdjunto_documentoId_idx" ON "DocumentoAdjunto"("documentoId");

-- CreateIndex
CREATE INDEX "DocumentoAdjunto_createdAt_idx" ON "DocumentoAdjunto"("createdAt");

-- AddForeignKey
ALTER TABLE "DocumentoAdjunto" ADD CONSTRAINT "DocumentoAdjunto_documentoId_fkey" FOREIGN KEY ("documentoId") REFERENCES "DocumentoContable"("id") ON DELETE CASCADE ON UPDATE CASCADE;
