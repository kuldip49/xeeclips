import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { CreateProjectDto } from "./dto/create-project.dto";

const serializeVideo = (video: {
  sizeBytes: bigint;
  bitrate?: bigint | null;
  transcript?: { id: string } | null;
  _count?: { chunks: number };
  [key: string]: unknown;
}) => {
  const { transcript, _count, ...data } = video;
  return {
    ...data,
    hasTranscript: !!transcript,
    hasChunks: (_count?.chunks ?? 0) > 0,
    sizeBytes: Number(video.sizeBytes),
    bitrate: video.bitrate == null ? video.bitrate : Number(video.bitrate)
  };
};

const serializeProject = (project: {
  videos: Array<{ sizeBytes: bigint; [key: string]: unknown }>;
  [key: string]: unknown;
}) => ({
  ...project,
  videos: project.videos.map(serializeVideo)
});

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(workflow?: string) {
    if (workflow !== undefined && workflow !== 'XEECLIP' && workflow !== 'CLIPKARO') {
      throw new BadRequestException('Choose a supported project workflow.');
    }
    const projects = await this.prisma.project.findMany({
      ...(workflow ? { where: { workflow } } : {}),
      orderBy: { createdAt: "desc" },
      include: {
        videos: {
          orderBy: { createdAt: "desc" },
          include: {
            processingStages: true,
            processingJobs: { orderBy: { createdAt: "desc" }, take: 1 },
            transcript: { select: { id: true } },
            _count: { select: { chunks: true } }
          }
        }
      }
    });

    return projects.map(serializeProject);
  }

  async getById(id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        videos: {
          orderBy: { createdAt: "desc" },
          include: {
            processingStages: true,
            processingJobs: { orderBy: { createdAt: "desc" }, take: 1 },
            transcript: { select: { id: true } },
            _count: { select: { chunks: true } }
          }
        }
      }
    });

    return project ? serializeProject(project) : null;
  }

  async create(input: Partial<CreateProjectDto>) {
    if (typeof input.name !== 'string' || !input.name.trim() || input.name.length > 120) throw new BadRequestException('Enter a project name of at most 120 characters.');
    if (input.workflow !== undefined && input.workflow !== 'XEECLIP' && input.workflow !== 'CLIPKARO') {
      throw new BadRequestException('Choose a supported project workflow.');
    }
    if (input.xeeStreamProfile !== undefined &&
      (input.workflow !== 'CLIPKARO' || (input.xeeStreamProfile !== 'QUICK' && input.xeeStreamProfile !== 'STANDARD'))) {
      throw new BadRequestException('Choose Quick or Standard for an XeeStream project.');
    }
    const project = await this.prisma.project.create({
      data: { name: input.name.trim(), workflow: input.workflow,
        xeeStreamProfile: input.workflow === 'CLIPKARO' ? input.xeeStreamProfile ?? 'STANDARD' : undefined,
        description: typeof input.description === 'string' ? input.description.trim().slice(0, 2000) || undefined : undefined },
      include: { videos: true }
    });

    return serializeProject(project);
  }
}
