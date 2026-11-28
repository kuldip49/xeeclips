CREATE TYPE "ProjectWorkflow" AS ENUM ('XEECLIP', 'CLIPKARO');
ALTER TABLE "Project" ADD COLUMN "workflow" "ProjectWorkflow" NOT NULL DEFAULT 'XEECLIP';
ALTER TABLE "ProcessingJob" ADD COLUMN "requestedCandidateIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
