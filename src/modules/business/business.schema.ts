import { z } from 'zod';

export const businessIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Business ID must be a positive integer'),
});

export const updateBusinessSchema = z
  .object({
    businessName: z.string().trim().min(1, 'Business name cannot be empty').optional(),
    address: z.string().trim().nullable().optional(),
    phoneNumber: z.string().trim().nullable().optional(),
  })
  .refine(
    (data) =>
      data.businessName !== undefined || data.address !== undefined || data.phoneNumber !== undefined,
    { message: 'At least one field (businessName, address, or phoneNumber) must be provided' },
  );

export type UpdateBusinessInput = z.infer<typeof updateBusinessSchema>;
