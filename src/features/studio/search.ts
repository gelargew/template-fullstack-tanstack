import { z } from 'zod'
export const studioSearchSchema = z.object({
  q: z.string().max(120).catch(''),
  page: z.number().int().min(1).catch(1),
})
