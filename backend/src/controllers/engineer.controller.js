const supabase = require('../config/supabase');

// Helper function to validate UUID
const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');

/**
 * UPDATE ENGINEER AVAILABILITY STATUS
 * PATCH /api/engineers/availability
 * Engineers can set themselves as online/offline/busy
 */
const updateAvailabilityStatus = async (req, res) => {
  try {
    const engineerId = req.user?.userId;
    const { status } = req.body;

    // Validate status
    const validStatuses = ['online', 'offline', 'busy'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid availability status',
        validStatuses
      });
    }

    // Update user availability
    const { data: updatedUser, error } = await supabase
      .from('users')
      .update({
        availability_status: status,
        updated_at: new Date().toISOString()
      })
      .eq('id', engineerId)
      .eq('role', 'engineer')
      .select()
      .single();

    if (error) {
      console.error('Database error updating availability:', error);
      throw error;
    }

    return res.status(200).json({
      success: true,
      message: `Availability status updated to: ${status}`,
      data: {
        id: updatedUser.id,
        availabilityStatus: updatedUser.availability_status,
        updatedAt: updatedUser.updated_at
      }
    });
  } catch (error) {
    console.error('Update availability error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update availability status'
    });
  }
};

/**
 * GET ENGINEER AVAILABILITY STATUS
 * GET /api/engineers/:engineerId/availability
 * Get availability status of a specific engineer
 */
const getEngineerAvailability = async (req, res) => {
  try {
    const { engineerId } = req.params;

    if (!isUuid(engineerId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid engineer ID'
      });
    }

    const { data: engineer, error } = await supabase
      .from('users')
      .select('id, full_name, availability_status, rating, completed_jobs')
      .eq('id', engineerId)
      .eq('role', 'engineer')
      .single();

    if (error || !engineer) {
      return res.status(404).json({
        success: false,
        message: 'Engineer not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        id: engineer.id,
        fullName: engineer.full_name,
        availabilityStatus: engineer.availability_status,
        rating: engineer.rating,
        completedJobs: engineer.completed_jobs,
        isAvailable: engineer.availability_status === 'online'
      }
    });
  } catch (error) {
    console.error('Get engineer availability error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch engineer availability'
    });
  }
};

module.exports = {
  updateAvailabilityStatus,
  getEngineerAvailability
};
