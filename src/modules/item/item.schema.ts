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
  imageUrl: z.string().trim().min(1, 'Image URL cannot be empty').optional(),
  imagePath: z.string().trim().min(1, 'Image path cannot be empty').optional(),
  imageMimeType: z.string().trim().min(1).optional(),
  imageSizeBytes: z.coerce.number().int().nonnegative().optional(),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;
