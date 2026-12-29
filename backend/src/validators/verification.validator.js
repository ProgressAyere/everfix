const { z } = require('zod');

// Upload documents schema
const uploadDocumentSchema = z.object({
  fullName: z
    .string({ required_error: 'Full name is required' })
    .trim()
    .min(3, 'Full name must be at least 3 characters')
    .max(100, 'Full name is too long'),

  identityType: z
    .enum(['nin', 'pvc', 'passport', 'drivers_license'], {
      required_error: 'Identity type is required'
    }),

  identityDocumentUrl: z
    .string({ required_error: 'Identity document is required' })
    .url('Invalid identity document URL'),

  identityBackUrl: z
    .string()
    .url('Invalid identity back URL')
    .optional()
    .nullable(),

  selfieUrl: z
    .string({ required_error: 'Selfie is required' })
    .url('Invalid selfie URL'),

  livePhotoUrl: z
    .string()
    .url('Invalid live photo URL')
    .optional()
    .nullable(),

  // Engineer-specific fields
  certifications: z
    .array(z.string())
    .optional()
    .nullable(),

  yearsExperience: z
    .number()
    .int('Years of experience must be a whole number')
    .min(0, 'Years of experience cannot be negative')
    .max(50, 'Years of experience seems unrealistic')
    .optional()
    .nullable(),

  specializations: z
    .array(z.string())
    .optional()
    .nullable(),

  serviceAreas: z
    .array(z.string())
    .optional()
    .nullable(),

  // Rider-specific fields
  vehicleType: z
    .enum(['motorcycle', 'car', 'bicycle', 'van'])
    .optional()
    .nullable(),

  vehicleMake: z
    .string()
    .trim()
    .max(50, 'Vehicle make is too long')
    .optional()
    .nullable(),

  vehicleModel: z
    .string()
    .trim()
    .max(50, 'Vehicle model is too long')
    .optional()
    .nullable(),

  vehiclePlateNumber: z
    .string()
    .trim()
    .max(20, 'Vehicle plate number is too long')
    .optional()
    .nullable(),

  driversLicenseUrl: z
    .string()
    .url('Invalid driver\'s license URL')
    .optional()
    .nullable(),

  driversLicenseNumber: z
    .string()
    .trim()
    .max(50, 'Driver\'s license number is too long')
    .optional()
    .nullable()
});

// Verify OTP schema
const verifyOtpSchema = z.object({
  phoneNumber: z
    .string({ required_error: 'Phone number is required' })
    .trim()
    .min(10, 'Phone number must be at least 10 characters')
    .max(20, 'Phone number is too long')
    .regex(/^[\d\s\+\-\(\)]+$/, 'Invalid phone number format'),

  otpCode: z
    .string({ required_error: 'OTP code is required' })
    .trim()
    .length(6, 'OTP code must be exactly 6 digits')
    .regex(/^\d{6}$/, 'OTP code must contain only digits')
});

module.exports = {
  uploadDocumentSchema,
  verifyOtpSchema
};
