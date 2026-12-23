-- CreateTable
CREATE TABLE "DocumentoContable" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "numero" TEXT,
    "fechaEmision" TIMESTAMP(3) NOT NULL,
    "emisor" TEXT,
    "descripcion" TEXT NOT NULL,
    "monto" DECIMAL(14,2),
    "moneda" TEXT NOT NULL DEFAULT 'BOB',
    "nombreArchivo" TEXT,
    "rutaArchivo" TEXT,
    "tipoArchivo" TEXT,
    "tamanoArchivo" INTEGER,
    "estado" TEXT NOT NULL DEFAULT 'Vigente',
    "observaciones" TEXT,
    "comprobanteId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentoContable_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentoContable_fechaEmision_idx" ON "DocumentoContable"("fechaEmision");

-- CreateIndex
CREATE INDEX "DocumentoContable_tipo_idx" ON "DocumentoContable"("tipo");

-- CreateIndex
CREATE INDEX "DocumentoContable_estado_idx" ON "DocumentoContable"("estado");

-- CreateIndex
CREATE INDEX "DocumentoContable_comprobanteId_idx" ON "DocumentoContable"("comprobanteId");

-- CreateIndex
CREATE INDEX "DocumentoContable_numero_idx" ON "DocumentoContable"("numero");

-- AddForeignKey
ALTER TABLE "DocumentoContable" ADD CONSTRAINT "DocumentoContable_comprobanteId_fkey" FOREIGN KEY ("comprobanteId") REFERENCES "ComprobanteContable"("id") ON DELETE SET NULL ON UPDATE CASCADE;
