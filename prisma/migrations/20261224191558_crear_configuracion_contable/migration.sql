/*
  Warnings:

  - A unique constraint covering the columns `[cuentaContableId]` on the table `CuentaBancaria` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "CuentaBancaria" ADD COLUMN     "cuentaContableId" TEXT;

-- CreateTable
CREATE TABLE "ConfiguracionContable" (
    "id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "cuentaId" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfiguracionContable_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ConfiguracionContable_clave_key" ON "ConfiguracionContable"("clave");

-- CreateIndex
CREATE INDEX "ConfiguracionContable_cuentaId_idx" ON "ConfiguracionContable"("cuentaId");

-- CreateIndex
CREATE INDEX "ConfiguracionContable_activa_idx" ON "ConfiguracionContable"("activa");

-- CreateIndex
CREATE UNIQUE INDEX "CuentaBancaria_cuentaContableId_key" ON "CuentaBancaria"("cuentaContableId");

-- AddForeignKey
ALTER TABLE "CuentaBancaria" ADD CONSTRAINT "CuentaBancaria_cuentaContableId_fkey" FOREIGN KEY ("cuentaContableId") REFERENCES "PlanCuenta"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfiguracionContable" ADD CONSTRAINT "ConfiguracionContable_cuentaId_fkey" FOREIGN KEY ("cuentaId") REFERENCES "PlanCuenta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
