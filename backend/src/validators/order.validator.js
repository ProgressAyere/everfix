const { z } = require('zod');

const createOrderSchema = z.object({
  deviceType: z
    .enum(['phone', 'laptop'], { required_error: 'Device type is required' })
    .default('phone'),

  deviceBrand: z
    .string({ required_error: 'Device brand is required' })
    .trim()
    .min(1, 'Device brand is required')
    .max(50, 'Device brand is too long'),

  deviceModel: z
    .string({ required_error: 'Device model is required' })
    .trim()
    .min(1, 'Device model is required')
    .max(100, 'Device model is too long'),

  deviceColor: z
    .string()
    .trim()
    .max(50, 'Device color is too long')
    .optional()
    .nullable(),

  deviceCondition: z
    .string()
    .trim()
    .max(500, 'Device condition description is too long')
    .optional()
    .nullable(),

  issueDescription: z
    .string({ required_error: 'Issue description is required' })
    .trim()
    .min(10, 'Issue description must be at least 10 characters')
    .max(1000, 'Issue description is too long'),

  additionalInfo: z
    .string()
    .trim()
    .max(1000, 'Additional information is too long')
    .optional()
    .nullable(),

  pickupAddress: z
    .string({ required_error: 'Pickup address is required' })
    .trim()
    .min(10, 'Pickup address must be at least 10 characters')
    .max(500, 'Pickup address is too long'),

  pickupLga: z
    .string({ required_error: 'Pickup LGA is required' })
    .trim()
    .min(1, 'Pickup LGA is required')
    .max(100, 'Pickup LGA is too long'),

  pickupState: z
    .string({ required_error: 'Pickup state is required' })
    .trim()
    .min(1, 'Pickup state is required')
    .max(50, 'Pickup state is too long'),

  pickupPhone: z
    .string({ required_error: 'Pickup phone is required' })
    .trim()
    .min(10, 'Pickup phone must be at least 10 characters')
    .max(20, 'Pickup phone is too long')
    .regex(/^[\d\s\+\-\(\)]+$/, 'Invalid phone number format'),

  scheduledPickupAt: z
    .string()
    .datetime('Scheduled pickup date must be a valid ISO datetime')
    .optional()
    .nullable()
    .refine((value) => {
      if (!value) return true;
      return new Date(value).getTime() > Date.now();
    }, 'Scheduled pickup date must be in the future'),

  needsRider: z
    .boolean()
    .default(false)
    .optional()
});

module.exports = {
  createOrderSchema
};
