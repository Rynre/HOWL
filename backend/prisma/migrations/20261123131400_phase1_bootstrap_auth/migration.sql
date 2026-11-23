ALTER TABLE "app_user"
ADD COLUMN "disabled" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX "account_providerId_accountId_key"
ON "account"("provider_id", "account_id");
