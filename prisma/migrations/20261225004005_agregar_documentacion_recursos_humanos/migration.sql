-- CreateTable
CREATE TABLE "DocumentoEmpleado" (
    "id" TEXT NOT NULL,
    "empleadoId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT,
    "fechaEmision" TIMESTAMP(3),
    "fechaVencimiento" TIMESTAMP(3),
    "estado" TEXT NOT NULL DEFAULT 'Vigente',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentoEmpleado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentoEmpleadoAdjunto" (
    "id" TEXT NOT NULL,
    "documentoId" TEXT NOT NULL,
    "nombreOriginal" TEXT NOT NULL,
    "nombreAlmacenado" TEXT NOT NULL,
    "rutaArchivo" TEXT NOT NULL,
    "tipoMime" TEXT NOT NULL,
    "extension" TEXT NOT NULL,
    "tamanoBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentoEmpleadoAdjunto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentoEmpleado_empleadoId_idx" ON "DocumentoEmpleado"("empleadoId");

-- CreateIndex
CREATE INDEX "DocumentoEmpleado_tipo_idx" ON "DocumentoEmpleado"("tipo");

-- CreateIndex
CREATE INDEX "DocumentoEmpleado_estado_idx" ON "DocumentoEmpleado"("estado");

-- CreateIndex
CREATE INDEX "DocumentoEmpleado_fechaVencimiento_idx" ON "DocumentoEmpleado"("fechaVencimiento");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentoEmpleadoAdjunto_nombreAlmacenado_key" ON "DocumentoEmpleadoAdjunto"("nombreAlmacenado");

-- CreateIndex
CREATE INDEX "DocumentoEmpleadoAdjunto_documentoId_idx" ON "DocumentoEmpleadoAdjunto"("documentoId");

-- AddForeignKey
ALTER TABLE "DocumentoEmpleado" ADD CONSTRAINT "DocumentoEmpleado_empleadoId_fkey" FOREIGN KEY ("empleadoId") REFERENCES "Empleado"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoEmpleadoAdjunto" ADD CONSTRAINT "DocumentoEmpleadoAdjunto_documentoId_fkey" FOREIGN KEY ("documentoId") REFERENCES "DocumentoEmpleado"("id") ON DELETE CASCADE ON UPDATE CASCADE;
