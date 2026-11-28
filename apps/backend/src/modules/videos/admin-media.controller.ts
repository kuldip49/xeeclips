import { Body, Controller, Delete, Get, Header, Headers, Param, Res, StreamableFile } from '@nestjs/common';
import { Response } from 'express';
import { AdminMediaService } from './admin-media.service';

@Controller('admin/media')
export class AdminMediaController {
  constructor(private readonly media: AdminMediaService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  list() { return this.media.list(); }

  @Delete()
  remove(@Body() body: unknown) { return this.media.remove(body); }

  @Get(':kind/:id/file')
  async file(@Param('kind') kind: string, @Param('id') id: string,
    @Headers('range') range: string | undefined, @Res({ passthrough: true }) response: Response) {
    const file = await this.media.file(kind, id, range);
    response.setHeader('Accept-Ranges', 'bytes');
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('Content-Length', file.end - file.start + 1);
    response.setHeader('Cache-Control', 'private, no-store');
    if (file.partial) {
      response.status(206);
      response.setHeader('Content-Range', `bytes ${file.start}-${file.end}/${file.size}`);
    }
    return new StreamableFile(file.stream);
  }
}
