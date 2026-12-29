const { z } = require('zod');

// Create bid schema
const createBidSchema = z.object({
  orderId: z
    .string({ required_error: 'Order ID is required' })
    .uuid('Invalid order ID format'),

  bidAmount: z
    .number({ required_error: 'Bid amount is required' })
    .positive('Bid amount must be greater than 0')
    .max(10000000, 'Bid amount is too high')
    .refine(
      (val) => Number.isFinite(val) && val === Math.floor(val * 100) / 100,
      'Bid amount can have at most 2 decimal places'
    ),

  estimatedTime: z
    .string({ required_error: 'Estimated time is required' })
    .trim()
    .min(1, 'Estimated time is required')
    .max(100, 'Estimated time description is too long'),

  message: z
    .string()
    .trim()
    .max(500, 'Message is too long (max 500 characters)')
    .optional()
    .nullable()
});

module.exports = {
  createBidSchema
};
