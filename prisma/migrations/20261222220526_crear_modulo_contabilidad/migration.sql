-- CreateTable
CREATE TABLE "PlanCuenta" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "nivel" INTEGER NOT NULL DEFAULT 1,
    "descripcion" TEXT,
    "aceptaMovimientos" BOOLEAN NOT NULL DEFAULT true,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "cuentaPadreId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanCuenta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComprobanteContable" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "tipo" TEXT NOT NULL,
    "concepto" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'Borrador',
    "totalDebe" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalHaber" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "origen" TEXT,
    "referenciaOrigen" TEXT,
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ComprobanteContable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DetalleComprobante" (
    "id" TEXT NOT NULL,
    "comprobanteId" TEXT NOT NULL,
    "cuentaId" TEXT NOT NULL,
    "descripcion" TEXT,
    "debe" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "haber" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DetalleComprobante_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlanCuenta_codigo_key" ON "PlanCuenta"("codigo");

-- CreateIndex
CREATE INDEX "PlanCuenta_nombre_idx" ON "PlanCuenta"("nombre");

-- CreateIndex
CREATE INDEX "PlanCuenta_tipo_idx" ON "PlanCuenta"("tipo");

-- CreateIndex
CREATE INDEX "PlanCuenta_cuentaPadreId_idx" ON "PlanCuenta"("cuentaPadreId");

-- CreateIndex
CREATE INDEX "PlanCuenta_activa_idx" ON "PlanCuenta"("activa");

-- CreateIndex
CREATE UNIQUE INDEX "ComprobanteContable_numero_key" ON "ComprobanteContable"("numero");

-- CreateIndex
CREATE INDEX "ComprobanteContable_fecha_idx" ON "ComprobanteContable"("fecha");

-- CreateIndex
CREATE INDEX "ComprobanteContable_estado_idx" ON "ComprobanteContable"("estado");

-- CreateIndex
CREATE INDEX "ComprobanteContable_tipo_idx" ON "ComprobanteContable"("tipo");

-- CreateIndex
CREATE INDEX "ComprobanteContable_origen_referenciaOrigen_idx" ON "ComprobanteContable"("origen", "referenciaOrigen");

-- CreateIndex
CREATE INDEX "DetalleComprobante_comprobanteId_idx" ON "DetalleComprobante"("comprobanteId");

-- CreateIndex
CREATE INDEX "DetalleComprobante_cuentaId_idx" ON "DetalleComprobante"("cuentaId");

-- AddForeignKey
ALTER TABLE "PlanCuenta" ADD CONSTRAINT "PlanCuenta_cuentaPadreId_fkey" FOREIGN KEY ("cuentaPadreId") REFERENCES "PlanCuenta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DetalleComprobante" ADD CONSTRAINT "DetalleComprobante_comprobanteId_fkey" FOREIGN KEY ("comprobanteId") REFERENCES "ComprobanteContable"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DetalleComprobante" ADD CONSTRAINT "DetalleComprobante_cuentaId_fkey" FOREIGN KEY ("cuentaId") REFERENCES "PlanCuenta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
