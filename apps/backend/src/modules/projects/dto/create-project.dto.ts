export type CreateProjectDto = {
  name: string;
  description?: string;
  workflow?: 'XEECLIP' | 'CLIPKARO';
  xeeStreamProfile?: 'QUICK' | 'STANDARD';
};
