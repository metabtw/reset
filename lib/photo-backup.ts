import { z } from 'zod'
import { backupSchema } from './schema'

export const photoCategories=['body','skin','hair-front','hair-temples','hair-crown','dental','screen','book'] as const
export const photoTypes=['image/jpeg','image/png','image/webp'] as const
export const photoInfo=z.object({category:z.enum(photoCategories),date:z.iso.date()})
export const photoBackup=z.object({
  ...photoInfo.shape,
  mime:z.enum(photoTypes),
  content:z.base64().min(8).max(5_592_408),
}).refine(p=>p.content.length/4*3-(p.content.endsWith('==')?2:p.content.endsWith('=')?1:0)<=4_194_304)
export const fullBackup=z.object({version:z.literal(2),data:backupSchema.shape.data,photos:z.array(photoBackup).max(2000)})
