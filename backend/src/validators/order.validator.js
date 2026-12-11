const { z } = require('zod');

const createOrderSchema = z.object({
  deviceBrand: z
    .string({ required_error: 'Device brand is required' })
    .trim()
    .min(1, 'Device brand is required'),

  deviceModel: z
    .string({ required_error: 'Device model is required' })
    .trim()
    .min(1, 'Device model is required'),

  issueDescription: z
    .string({ required_error: 'Issue description is required' })
    .trim()
    .min(5, 'Issue description must be at least 5 characters'),

  pickupAddress: z
    .string({ required_error: 'Pickup address is required' })
    .trim()
    .min(5, 'Pickup address must be at least 5 characters'),

  pickupLga: z
    .string({ required_error: 'Pickup LGA is required' })
    .trim()
    .min(1, 'Pickup LGA is required'),

  pickupState: z
    .string({ required_error: 'Pickup state is required' })
    .trim()
    .min(1, 'Pickup state is required'),

  pickupPhone: z
    .string({ required_error: 'Pickup phone is required' })
    .trim()
    .min(7, 'Pickup phone must be at least 7 characters')
    .max(20, 'Pickup phone is too long'),

  scheduledPickupAt: z
    .string()
    .datetime('Scheduled pickup date must be a valid ISO datetime')
    .optional()
    .nullable()
    .refine((value) => {
      if (!value) return true;
      return new Date(value).getTime() > Date.now();
    }, 'Scheduled pickup date must be in the future')
});

module.exports = {
  createOrderSchema
};