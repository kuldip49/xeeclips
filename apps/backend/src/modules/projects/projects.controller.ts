import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query
} from "@nestjs/common";
import { CreateProjectDto } from "./dto/create-project.dto";
import { ProjectsService } from "./projects.service";

@Controller("projects")
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  listProjects(@Query('workflow') workflow?: string) {
    return this.projectsService.list(workflow);
  }

  @Get(":id")
  async getProject(@Param("id") id: string) {
    const project = await this.projectsService.getById(id);

    if (!project) {
      throw new NotFoundException("Project not found");
    }

    return project;
  }

  @Post()
  createProject(@Body() body: CreateProjectDto) {
    return this.projectsService.create(body ?? {});
  }
}
