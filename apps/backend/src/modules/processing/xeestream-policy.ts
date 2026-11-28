import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../database/prisma.service';
import { normalizeAiProcessingMode } from './ai-processing-mode';

export const CLIPKARO_CONSENT_CODE = 'AI_CONSENT_REQUIRED';
export const CLIPKARO_CONSENT_MESSAGE = 'Allow AI processing in Settings before using XeePro.';

export class ClipKaroConsentError extends ForbiddenException {
  constructor() {
    super({ code: CLIPKARO_CONSENT_CODE, message: CLIPKARO_CONSENT_MESSAGE });
  }
}

export function assertClipKaroPolicy(
  project: { workflow: string; user?: { aiProcessingConsentAt: Date | null } | null } | null | undefined,
  aiMode: unknown,
  automaticRender = false
) {
  if (project?.workflow !== 'CLIPKARO') return;
  if (automaticRender) throw new BadRequestException('Review clip candidates before rendering.');
  if (normalizeAiProcessingMode(aiMode) === 'ONLINE' && !project.user?.aiProcessingConsentAt) {
    throw new ClipKaroConsentError();
  }
}

export async function assertClipKaroProjectPolicy(
  prisma: Pick<PrismaService, 'project'>, projectId: string, aiMode: unknown
) {
  if (normalizeAiProcessingMode(aiMode) !== 'ONLINE') return null;
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { workflow: true, xeeStreamProfile: true, user: { select: { aiProcessingConsentAt: true } } }
  });
  assertClipKaroPolicy(project, aiMode);
  return project?.workflow === 'CLIPKARO' ? project : null;
}
