import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { requestIdentity } from '../auth/request-context';
import { PrismaService } from '../database/prisma.service';
import { StorageService } from '../storage/storage.service';
import { editAssetStorageLocation } from '../edit-mode/edit-asset-storage';
import { VideosService } from './videos.service';

export const ADMIN_MEDIA_KINDS = ['SOURCE', 'GENERATED', 'EDITOR', 'REFERENCE', 'CAMPAIGN'] as const;
export type AdminMediaKind = typeof ADMIN_MEDIA_KINDS[number];
type MediaIdentity = { kind: AdminMediaKind; id: string };
type StoredLocation = { bucket: string; objectKey: string; mimeType: string; sizeBytes: bigint };

const isKind = (value: unknown): value is AdminMediaKind =>
  typeof value === 'string' && (ADMIN_MEDIA_KINDS as readonly string[]).includes(value);
const publicBytes = (value: bigint | number) => Number(value);

@Injectable()
export class AdminMediaService {
  constructor(private readonly prisma: PrismaService, private readonly storage: StorageService,
    private readonly videos: VideosService) {}

  async list() {
    const [sources, generated, editor, references, campaign] = await Promise.all([
      this.prisma.video.findMany({ orderBy: { createdAt: 'desc' }, select: {
        id: true, originalName: true, mimeType: true, sizeBytes: true, duration: true, createdAt: true,
        project: { select: { name: true, user: { select: { email: true } } } },
        _count: { select: { generatedClips: true } }
      } }),
      this.prisma.generatedClip.findMany({ orderBy: { createdAt: 'desc' }, select: {
        id: true, mimeType: true, sizeBytes: true, duration: true, createdAt: true,
        video: { select: { originalName: true, project: { select: { name: true,
          user: { select: { email: true } } } } } }
      } }),
      this.prisma.editAsset.findMany({ where: { storageOwnership: 'OWNED', mimeType: { startsWith: 'video/' } },
        orderBy: { createdAt: 'desc' }, select: { id: true, originalName: true, mimeType: true,
          sizeBytes: true, duration: true, createdAt: true, role: true,
          editProject: { select: { name: true, user: { select: { email: true } } } } } }),
      this.prisma.referenceAsset.findMany({ where: { mimeType: { startsWith: 'video/' } },
        orderBy: { createdAt: 'desc' }, select: { id: true, originalName: true, mimeType: true,
          sizeBytes: true, createdAt: true, user: { select: { email: true } },
          video: { select: { project: { select: { name: true } } } } } }),
      this.prisma.campaignAsset.findMany({ where: { mimeType: { startsWith: 'video/' } },
        orderBy: { uploadedAt: 'desc' }, select: { id: true, fileName: true, mimeType: true,
          sizeBytes: true, uploadedAt: true, type: true,
          campaign: { select: { name: true, user: { select: { email: true } } } } } })
    ]);

    const items = [
      ...sources.map((row) => ({ id: row.id, kind: 'SOURCE' as const, category: 'Source videos',
        name: row.originalName, mimeType: row.mimeType, sizeBytes: publicBytes(row.sizeBytes),
        duration: row.duration, createdAt: row.createdAt, owner: row.project.user?.email ?? 'Legacy/local',
        project: row.project.name, detail: `${row._count.generatedClips} generated clip${row._count.generatedClips === 1 ? '' : 's'}`,
        playbackUrl: `/admin/media/SOURCE/${row.id}/file` })),
      ...generated.map((row) => ({ id: row.id, kind: 'GENERATED' as const, category: 'Generated clips',
        name: `Clip from ${row.video.originalName}`, mimeType: row.mimeType,
        sizeBytes: publicBytes(row.sizeBytes), duration: row.duration, createdAt: row.createdAt,
        owner: row.video.project.user?.email ?? 'Legacy/local', project: row.video.project.name,
        detail: row.video.originalName, playbackUrl: `/admin/media/GENERATED/${row.id}/file` })),
      ...editor.map((row) => ({ id: row.id, kind: 'EDITOR' as const, category: 'Editor videos',
        name: row.originalName, mimeType: row.mimeType, sizeBytes: publicBytes(row.sizeBytes),
        duration: row.duration, createdAt: row.createdAt,
        owner: row.editProject.user?.email ?? 'Legacy/local', project: row.editProject.name,
        detail: row.role.toLowerCase().replaceAll('_', ' '), playbackUrl: `/admin/media/EDITOR/${row.id}/file` })),
      ...references.map((row) => ({ id: row.id, kind: 'REFERENCE' as const, category: 'Reference videos',
        name: row.originalName, mimeType: row.mimeType, sizeBytes: publicBytes(row.sizeBytes),
        duration: null, createdAt: row.createdAt, owner: row.user?.email ?? 'Legacy/local',
        project: row.video?.project.name ?? 'Saved reference', detail: 'Editing reference',
        playbackUrl: `/admin/media/REFERENCE/${row.id}/file` })),
      ...campaign.map((row) => ({ id: row.id, kind: 'CAMPAIGN' as const, category: 'Campaign videos',
        name: row.fileName, mimeType: row.mimeType, sizeBytes: publicBytes(row.sizeBytes),
        duration: null, createdAt: row.uploadedAt, owner: row.campaign.user.email,
        project: row.campaign.name, detail: row.type.toLowerCase().replaceAll('_', ' '),
        playbackUrl: `/admin/media/CAMPAIGN/${row.id}/file` }))
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const categories = ADMIN_MEDIA_KINDS.map((kind) => {
      const categoryItems = items.filter((item) => item.kind === kind);
      return { kind, label: categoryItems[0]?.category ?? kind, count: categoryItems.length,
        sizeBytes: categoryItems.reduce((sum, item) => sum + item.sizeBytes, 0) };
    }).filter((category) => category.count > 0);
    return { items, summary: { count: items.length,
      sizeBytes: items.reduce((sum, item) => sum + item.sizeBytes, 0), categories } };
  }

  private parseIdentities(body: unknown): { items: MediaIdentity[]; all: boolean } {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequestException('Invalid deletion request.');
    const value = body as { all?: unknown; confirm?: unknown; items?: unknown };
    if (value.all === true) {
      if (value.confirm !== 'DELETE ALL VIDEOS') throw new BadRequestException('Delete-all confirmation is required.');
      return { items: [], all: true };
    }
    if (!Array.isArray(value.items) || !value.items.length || value.items.length > 1000)
      throw new BadRequestException('Select between 1 and 1000 videos.');
    const items = value.items.map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new BadRequestException('Invalid video selection.');
      const candidate = item as { kind?: unknown; id?: unknown };
      if (!isKind(candidate.kind) || typeof candidate.id !== 'string' || !/^[a-zA-Z0-9-]{1,100}$/u.test(candidate.id))
        throw new BadRequestException('Invalid video selection.');
      return { kind: candidate.kind, id: candidate.id };
    });
    return { items: [...new Map(items.map((item) => [`${item.kind}:${item.id}`, item])).values()], all: false };
  }

  async remove(body: unknown) {
    const parsed = this.parseIdentities(body);
    const identities = parsed.all ? (await this.list()).items.map(({ kind, id }) => ({ kind, id })) : parsed.items;
    // Delete individually selected dependent videos before attempting to remove their sources.
    const order: Record<AdminMediaKind, number> = { EDITOR: 0, REFERENCE: 1, CAMPAIGN: 2, GENERATED: 3, SOURCE: 4 };
    identities.sort((a, b) => order[a.kind] - order[b.kind]);
    const deleted: MediaIdentity[] = [];
    const failed: Array<MediaIdentity & { error: string }> = [];
    for (const item of identities) {
      try { await this.removeOne(item); deleted.push(item); }
      catch (error) {
        if (error instanceof NotFoundException) deleted.push(item);
        else failed.push({ ...item, error: error instanceof ConflictException
          ? error.message : 'Storage cleanup failed. Try again.' });
      }
    }
    await this.prisma.auditLog.create({ data: { adminId: requestIdentity.getStore()!.userId!,
      targetUserId: requestIdentity.getStore()!.userId!, action: parsed.all ? 'ADMIN_DELETE_ALL_VIDEOS' : 'ADMIN_DELETE_VIDEOS',
      before: { requested: identities.length }, after: { deleted: deleted.length, failed: failed.length },
      reason: 'Admin storage cleanup' } }).catch(() => undefined);
    return { deleted, failed };
  }

  private async removeOne(item: MediaIdentity) {
    if (item.kind === 'SOURCE') return this.videos.delete(item.id, { adminPurge: true });
    if (item.kind === 'GENERATED') return this.videos.deleteGeneratedClip(item.id, { adminPurge: true });
    if (item.kind === 'EDITOR') {
      const row = await this.prisma.editAsset.findFirst({ where: { id: item.id, storageOwnership: 'OWNED',
        mimeType: { startsWith: 'video/' } }, include: { editProject: { select: { status: true,
          quickReframe: { select: { operationId: true } } } } } });
      if (!row) throw new NotFoundException('Editor video not found');
      if (row.editProject.status === 'EXPORTING' || row.editProject.quickReframe?.operationId)
        throw new ConflictException('This video is being processed. Try again after it finishes.');
      const location = editAssetStorageLocation(row);
      await this.storage.purgeObject(location.bucket, location.objectKey);
      await this.prisma.editAsset.delete({ where: { id: row.id } });
      return;
    }
    if (item.kind === 'REFERENCE') {
      const row = await this.prisma.referenceAsset.findFirst({ where: { id: item.id,
        mimeType: { startsWith: 'video/' } } });
      if (!row) throw new NotFoundException('Reference video not found');
      if (row.status === 'ANALYZING') throw new ConflictException('This reference is being analyzed. Try again after it finishes.');
      await this.storage.purgeObject(row.bucket, row.objectKey);
      await this.prisma.referenceAsset.delete({ where: { id: row.id } });
      return;
    }
    const row = await this.prisma.campaignAsset.findFirst({ where: { id: item.id,
      mimeType: { startsWith: 'video/' } } });
    if (!row) throw new NotFoundException('Campaign video not found');
    await this.storage.purgeObject(row.bucket, row.storageKey);
    await this.prisma.$transaction(async (tx) => {
      await tx.campaignAsset.delete({ where: { id: row.id } });
      await tx.campaignBrief.updateMany({ where: { campaignId: row.campaignId },
        data: { confirmedByUser: false, confirmedAt: null, version: { increment: 1 } } });
    });
  }

  async location(kindValue: string, id: string): Promise<StoredLocation> {
    if (!isKind(kindValue) || !['EDITOR', 'REFERENCE', 'CAMPAIGN'].includes(kindValue))
      throw new NotFoundException('Video not found');
    if (kindValue === 'EDITOR') {
      const row = await this.prisma.editAsset.findFirst({ where: { id, storageOwnership: 'OWNED',
        mimeType: { startsWith: 'video/' } } });
      if (!row) throw new NotFoundException('Video not found');
      const location = editAssetStorageLocation(row);
      return { ...location, mimeType: row.mimeType, sizeBytes: row.sizeBytes };
    }
    if (kindValue === 'REFERENCE') {
      const row = await this.prisma.referenceAsset.findFirst({ where: { id, mimeType: { startsWith: 'video/' } } });
      if (!row) throw new NotFoundException('Video not found');
      return { bucket: row.bucket, objectKey: row.objectKey, mimeType: row.mimeType, sizeBytes: row.sizeBytes };
    }
    const row = await this.prisma.campaignAsset.findFirst({ where: { id, mimeType: { startsWith: 'video/' } } });
    if (!row) throw new NotFoundException('Video not found');
    return { bucket: row.bucket, objectKey: row.storageKey, mimeType: row.mimeType, sizeBytes: row.sizeBytes };
  }

  async file(kind: string, id: string, rangeHeader?: string) {
    if (kind === 'SOURCE') return this.videos.getVideoFile(id, rangeHeader);
    if (kind === 'GENERATED') return this.videos.getGeneratedClipFile(id, rangeHeader);
    const row = await this.location(kind, id); const size = Number(row.sizeBytes);
    const match = rangeHeader?.match(/^bytes=(\d*)-(\d*)$/u);
    if (!match) return { stream: await this.storage.getObject(row.bucket, row.objectKey), size,
      start: 0, end: size - 1, partial: false, mimeType: row.mimeType };
    const start = Math.max(0, Math.min(size - 1, match[1] ? Number(match[1]) : 0));
    const end = Math.max(start, Math.min(size - 1, match[2] ? Number(match[2]) : size - 1));
    return { stream: await this.storage.getPartialObject(row.bucket, row.objectKey, start, end - start + 1),
      size, start, end, partial: true, mimeType: row.mimeType };
  }
}
