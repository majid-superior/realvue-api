import { z } from 'zod';

export const businessIdItemsParamSchema = z.object({
  businessId: z.coerce.number().int().positive('Business ID must be a positive integer'),
});

export const createItemSchema = z.object({
  name: z
    .string({ required_error: 'Item name is required' })
    .trim()
    .min(1, 'Item name is required')
    .max(200, 'Item name must be 200 characters or fewer'),
  businessId: z.coerce.number().int().positive('Business ID must be a positive integer').optional(),
  videoUrl: z.string().trim().min(1, 'Video URL cannot be empty').optional(),
  videoPath: z.string().trim().min(1, 'Video path cannot be empty').optional(),
  videoMimeType: z.string().trim().min(1).optional(),
  videoSizeBytes: z.coerce.number().int().nonnegative().optional(),
  videoDurationMs: z.coerce.number().int().nonnegative().optional(),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;
