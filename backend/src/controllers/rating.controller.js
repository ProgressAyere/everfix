const supabase = require('../config/supabase');
const { z } = require('zod');

// Validation schemas
const submitRatingSchema = z.object({
  orderId: z.string().uuid('Invalid order ID'),
  revieweeId: z.string().uuid('Invalid reviewee ID'),
  rating: z.number().int().min(1, 'Rating must be at least 1').max(5, 'Rating must be at most 5'),
  reviewText: z.string().max(1000, 'Review text is too long').optional().nullable(),
  isAnonymous: z.boolean().optional()
});

const replyToRatingSchema = z.object({
  replyText: z.string().min(10, 'Reply must be at least 10 characters').max(1000, 'Reply is too long')
});

const reportRatingSchema = z.object({
  reason: z.string().min(10, 'Report reason must be at least 10 characters').max(500, 'Reason is too long')
});

// Helper function to validate UUID
const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');

/**
 * SUBMIT RATING
 * POST /api/ratings
 * Submit rating after order completion
 */
const submitRating = async (req, res) => {
  try {
    const reviewerId = req.user?.userId;
    const reviewerRole = req.user?.role;

    if (!isUuid(reviewerId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    const validatedData = submitRatingSchema.parse(req.body);

    // Fetch order to verify it's completed
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', validatedData.orderId)
      .single();

    if (orderError || !order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Verify order is completed
    if (!['completed', 'delivered'].includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: 'Can only rate completed orders'
      });
    }

    // Verify reviewer is part of the order
    const isCustomer = order.customer_id === reviewerId;
    const isEngineer = order.engineer_id === reviewerId;
    const isRider = order.rider_id === reviewerId;

    if (!isCustomer && !isEngineer && !isRider) {
      return res.status(403).json({
        success: false,
        message: 'You can only rate orders you were involved in'
      });
    }

    // Verify reviewee is part of the order
    const { data: reviewee, error: revieweeError } = await supabase
      .from('users')
      .select('id, role')
      .eq('id', validatedData.revieweeId)
      .single();

    if (revieweeError || !reviewee) {
      return res.status(404).json({
        success: false,
        message: 'User to rate not found'
      });
    }

    // Can't rate yourself
    if (reviewerId === validatedData.revieweeId) {
      return res.status(400).json({
        success: false,
        message: 'You cannot rate yourself'
      });
    }

    // Check if rating already exists
    const { data: existingRating } = await supabase
      .from('ratings')
      .select('id')
      .eq('order_id', validatedData.orderId)
      .eq('reviewer_id', reviewerId)
      .eq('reviewee_id', validatedData.revieweeId)
      .maybeSingle();

    if (existingRating) {
      return res.status(400).json({
        success: false,
        message: 'You have already rated this person for this order'
      });
    }

    // Insert rating
    const { data: rating, error } = await supabase
      .from('ratings')
      .insert([
        {
          order_id: validatedData.orderId,
          reviewer_id: reviewerId,
          reviewer_role: reviewerRole,
          reviewee_id: validatedData.revieweeId,
          reviewee_role: reviewee.role,
          rating: validatedData.rating,
          review_text: validatedData.reviewText,
          is_anonymous: validatedData.isAnonymous || false,
          is_verified_purchase: true
        }
      ])
      .select()
      .single();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      message: 'Rating submitted successfully',
      data: rating
    });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message
        }))
      });
    }

    console.error('Submit rating error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to submit rating'
    });
  }
};

/**
 * GET USER RATINGS
 * GET /api/ratings/user/:userId
 * Get all ratings for a specific user
 */
const getUserRatings = async (req, res) => {
  try {
    const { userId } = req.params;
    const { rating: ratingFilter, limit = 50, offset = 0, sortBy = 'created_at' } = req.query;

    if (!isUuid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    let query = supabase
      .from('ratings')
      .select(`
        *,
        reviewer:reviewer_id(id, full_name, profile_picture),
        order:order_id(order_code, device_type, device_model, completed_at)
      `)
      .eq('reviewee_id', userId)
      .eq('is_hidden', false);

    // Filter by rating if specified
    if (ratingFilter) {
      query = query.eq('rating', parseInt(ratingFilter));
    }

    // Sorting
    if (sortBy === 'rating_high') {
      query = query.order('rating', { ascending: false });
    } else if (sortBy === 'rating_low') {
      query = query.order('rating', { ascending: true });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    // Pagination
    query = query.range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    const { data: ratings, error, count } = await query;

    if (error) throw error;

    // Calculate statistics
    const { data: stats } = await supabase
      .from('ratings')
      .select('rating')
      .eq('reviewee_id', userId)
      .eq('is_hidden', false);

    const ratingStats = {
      total: stats?.length || 0,
      average: 0,
      distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
    };

    if (stats && stats.length > 0) {
      const sum = stats.reduce((acc, r) => acc + r.rating, 0);
      ratingStats.average = (sum / stats.length).toFixed(2);
      
      stats.forEach(r => {
        ratingStats.distribution[r.rating]++;
      });
    }

    return res.status(200).json({
      success: true,
      data: ratings || [],
      statistics: ratingStats,
      pagination: {
        total: count,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Get user ratings error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch ratings'
    });
  }
};

/**
 * REPLY TO RATING
 * POST /api/ratings/:id/reply
 * Reviewee replies to a rating
 */
const replyToRating = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const ratingId = req.params.id;

    if (!isUuid(ratingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid rating ID'
      });
    }

    const validatedData = replyToRatingSchema.parse(req.body);

    // Fetch rating
    const { data: rating, error: ratingError } = await supabase
      .from('ratings')
      .select('*')
      .eq('id', ratingId)
      .single();

    if (ratingError || !rating) {
      return res.status(404).json({
        success: false,
        message: 'Rating not found'
      });
    }

    // Only reviewee can reply
    if (rating.reviewee_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Only the person being rated can reply'
      });
    }

    // Update rating with reply
    const { data: updatedRating, error: updateError } = await supabase
      .from('ratings')
      .update({
        reply_text: validatedData.replyText,
        reply_date: new Date().toISOString()
      })
      .eq('id', ratingId)
      .select()
      .single();

    if (updateError) throw updateError;

    return res.status(200).json({
      success: true,
      message: 'Reply posted successfully',
      data: updatedRating
    });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message
        }))
      });
    }

    console.error('Reply to rating error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to post reply'
    });
  }
};

/**
 * REPORT RATING
 * POST /api/ratings/:id/report
 * Report inappropriate rating
 */
const reportRating = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const ratingId = req.params.id;

    if (!isUuid(ratingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid rating ID'
      });
    }

    const validatedData = reportRatingSchema.parse(req.body);

    // Update rating as reported
    const { data: rating, error } = await supabase
      .from('ratings')
      .update({
        is_reported: true,
        report_reason: validatedData.reason
      })
      .eq('id', ratingId)
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'Rating reported successfully. Admin will review it.'
    });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message
        }))
      });
    }

    console.error('Report rating error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to report rating'
    });
  }
};

/**
 * ADMIN: GET REPORTED RATINGS
 * GET /api/ratings/reported
 * Get all reported ratings for admin review
 */
const getReportedRatings = async (req, res) => {
  try {
    const { data: ratings, error } = await supabase
      .from('ratings')
      .select(`
        *,
        reviewer:reviewer_id(id, full_name, email),
        reviewee:reviewee_id(id, full_name, email),
        order:order_id(order_code)
      `)
      .eq('is_reported', true)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: ratings || []
    });
  } catch (error) {
    console.error('Get reported ratings error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch reported ratings'
    });
  }
};

/**
 * ADMIN: HIDE RATING
 * PATCH /api/ratings/:id/hide
 * Admin hides inappropriate rating
 */
const hideRating = async (req, res) => {
  try {
    const ratingId = req.params.id;

    if (!isUuid(ratingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid rating ID'
      });
    }

    const { data: rating, error } = await supabase
      .from('ratings')
      .update({ is_hidden: true })
      .eq('id', ratingId)
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'Rating hidden successfully',
      data: rating
    });
  } catch (error) {
    console.error('Hide rating error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to hide rating'
    });
  }
};

module.exports = {
  submitRating,
  getUserRatings,
  replyToRating,
  reportRating,
  getReportedRatings,
  hideRating
};
