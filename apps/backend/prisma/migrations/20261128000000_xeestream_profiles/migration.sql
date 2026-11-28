CREATE TYPE "XeeStreamProfile" AS ENUM ('QUICK', 'STANDARD');
ALTER TABLE "Project" ADD COLUMN "xeeStreamProfile" "XeeStreamProfile";
