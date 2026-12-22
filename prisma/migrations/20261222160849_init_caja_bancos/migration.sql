-- CreateTable
CREATE TABLE "CuentaBancaria" (
    "id" TEXT NOT NULL,
    "banco" TEXT NOT NULL,
    "tipoCuenta" TEXT NOT NULL,
    "titular" TEXT NOT NULL,
    "moneda" TEXT NOT NULL DEFAULT 'BOB',
    "saldoInicial" DECIMAL(14,2) NOT NULL,
    "alias" TEXT,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CuentaBancaria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ingreso" (
    "id" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "tipo" TEXT NOT NULL,
    "origen" TEXT NOT NULL,
    "destino" TEXT NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "referencia" TEXT,
    "observaciones" TEXT,
    "cuentaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Ingreso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Egreso" (
    "id" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "tipo" TEXT NOT NULL,
    "concepto" TEXT NOT NULL,
    "responsable" TEXT NOT NULL,
    "destino" TEXT NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'Pagado',
    "referencia" TEXT,
    "observaciones" TEXT,
    "cuentaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Egreso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArqueoCaja" (
    "id" TEXT NOT NULL,
    "caja" TEXT NOT NULL,
    "fechaApertura" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaCierre" TIMESTAMP(3),
    "saldoInicial" DECIMAL(14,2) NOT NULL,
    "saldoEsperado" DECIMAL(14,2),
    "dineroContado" DECIMAL(14,2),
    "diferencia" DECIMAL(14,2),
    "estado" TEXT NOT NULL DEFAULT 'Abierta',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArqueoCaja_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Ingreso_fecha_idx" ON "Ingreso"("fecha");

-- CreateIndex
CREATE INDEX "Ingreso_cuentaId_idx" ON "Ingreso"("cuentaId");

-- CreateIndex
CREATE INDEX "Egreso_fecha_idx" ON "Egreso"("fecha");

-- CreateIndex
CREATE INDEX "Egreso_estado_idx" ON "Egreso"("estado");

-- CreateIndex
CREATE INDEX "Egreso_cuentaId_idx" ON "Egreso"("cuentaId");

-- CreateIndex
CREATE INDEX "ArqueoCaja_fechaApertura_idx" ON "ArqueoCaja"("fechaApertura");

-- CreateIndex
CREATE INDEX "ArqueoCaja_estado_idx" ON "ArqueoCaja"("estado");

-- AddForeignKey
ALTER TABLE "Ingreso" ADD CONSTRAINT "Ingreso_cuentaId_fkey" FOREIGN KEY ("cuentaId") REFERENCES "CuentaBancaria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Egreso" ADD CONSTRAINT "Egreso_cuentaId_fkey" FOREIGN KEY ("cuentaId") REFERENCES "CuentaBancaria"("id") ON DELETE SET NULL ON UPDATE CASCADE;
