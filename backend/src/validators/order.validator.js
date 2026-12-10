const { z } = require('zod');
const createOrderSchema = z.object({
  deviceBrand: z.string().min(2),
  deviceModel: z.string().min(1),
  issueDescription: z.string().min(10),
  pickupAddress: z.string().min(10),
  pickupLga: z.string().optional(),
  pickupState: z.string().optional(),
  pickupPhone: z.string().min(7),
  scheduledPickupAt: z.string().datetime().optional()
});
module.exports = { createOrderSchema };