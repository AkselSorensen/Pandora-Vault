-- CreateTable
CREATE TABLE "Attestation" (
    "id" SERIAL NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publicId" TEXT NOT NULL,
    "requestId" INTEGER NOT NULL,
    "scriptId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "zipSha256" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "signature" TEXT NOT NULL,
    "keyId" TEXT NOT NULL,

    CONSTRAINT "Attestation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Attestation_publicId_key" ON "Attestation"("publicId");

-- CreateIndex
CREATE UNIQUE INDEX "Attestation_requestId_zipSha256_key" ON "Attestation"("requestId", "zipSha256");
