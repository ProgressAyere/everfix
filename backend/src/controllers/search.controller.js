const supabase = require('../config/supabase');

// Helper function to validate UUID
const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');

/**
 * SEARCH ENGINEERS WITH FILTERS
 * GET /api/search/engineers
 * Search and filter engineers by multiple criteria
 */
const searchEngineers = async (req, res) => {
  try {
    const {
      state,
      lga,
      specialization,
      minRating,
      maxPrice,
      availability,
      deviceType,
      sortBy = 'rating',
      limit = 50,
      offset = 0
    } = req.query;

    // Start with base query - only verified engineers
    let query = supabase
      .from('users')
      .select(`
        id,
        full_name,
        email,
        phone_number,
        profile_picture,
        rating,
        completed_jobs,
        availability_status,
        created_at,
        engineers_verification!inner(
          status,
          specializations,
          years_of_experience,
          service_areas,
          certification_names
        )
      `)
      .eq('role', 'engineer')
      .eq('engineers_verification.status', 'approved');

    // Location filters
    if (state) {
      query = query.contains('engineers_verification.service_areas', [state]);
    }

    // Specialization filter (iPhone, Android, Samsung, laptops, etc.)
    if (specialization) {
      query = query.contains('engineers_verification.specializations', [specialization]);
    }

    // Rating filter (minimum rating)
    if (minRating) {
      const rating = parseFloat(minRating);
      if (!isNaN(rating)) {
        query = query.gte('rating', rating);
      }
    }

    // Availability filter
    if (availability) {
      query = query.eq('availability_status', availability);
    }

    // Sorting
    switch (sortBy) {
      case 'rating':
        query = query.order('rating', { ascending: false });
        break;
      case 'experience':
        query = query.order('completed_jobs', { ascending: false });
        break;
      case 'newest':
        query = query.order('created_at', { ascending: false });
        break;
      default:
        query = query.order('rating', { ascending: false });
    }

    // Pagination
    query = query.range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    const { data: engineers, error, count } = await query;

    if (error) {
      console.error('Database error searching engineers:', error);
      throw error;
    }

    // Transform data for cleaner response
    const transformedEngineers = engineers?.map(eng => ({
      id: eng.id,
      fullName: eng.full_name,
      email: eng.email,
      phoneNumber: eng.phone_number,
      profilePicture: eng.profile_picture,
      rating: eng.rating,
      completedJobs: eng.completed_jobs,
      availabilityStatus: eng.availability_status,
      verification: {
        specializations: eng.engineers_verification?.[0]?.specializations || [],
        yearsOfExperience: eng.engineers_verification?.[0]?.years_of_experience,
        serviceAreas: eng.engineers_verification?.[0]?.service_areas || [],
        certifications: eng.engineers_verification?.[0]?.certification_names || []
      }
    })) || [];

    return res.status(200).json({
      success: true,
      message: `Found ${transformedEngineers.length} engineers matching your criteria`,
      data: transformedEngineers,
      filters: {
        state,
        lga,
        specialization,
        minRating,
        availability,
        sortBy
      },
      pagination: {
        total: count,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Search engineers error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to search engineers'
    });
  }
};

/**
 * GET ENGINEERS BY LOCATION/PROXIMITY
 * GET /api/search/engineers/nearby
 * Get engineers near a specific location
 */
const getEngineersByLocation = async (req, res) => {
  try {
    const { state, lga, limit = 20, offset = 0 } = req.query;

    if (!state) {
      return res.status(400).json({
        success: false,
        message: 'State is required for location search'
      });
    }

    let query = supabase
      .from('users')
      .select(`
        id,
        full_name,
        phone_number,
        profile_picture,
        rating,
        completed_jobs,
        availability_status,
        engineers_verification!inner(
          status,
          specializations,
          service_areas,
          years_of_experience
        )
      `)
      .eq('role', 'engineer')
      .eq('engineers_verification.status', 'approved')
      .eq('availability_status', 'online') // Only online engineers
      .contains('engineers_verification.service_areas', [state])
      .order('rating', { ascending: false });

    // Optional LGA filter
    if (lga) {
      // This would work if service_areas includes LGAs
      // For now, we filter by state only
    }

    query = query.range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    const { data: engineers, error } = await query;

    if (error) {
      console.error('Database error fetching nearby engineers:', error);
      throw error;
    }

    return res.status(200).json({
      success: true,
      message: `Found ${engineers?.length || 0} engineers in ${state}${lga ? `, ${lga}` : ''}`,
      data: engineers || [],
      location: { state, lga },
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Get engineers by location error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch nearby engineers'
    });
  }
};

/**
 * CALCULATE DISTANCE AND GET NEARBY ENGINEERS
 * POST /api/search/engineers/calculate-distance
 * Calculate distance using coordinates (requires Google Maps API in future)
 */
const getNearbyEngineers = async (req, res) => {
  try {
    const { latitude, longitude, radiusKm = 10, limit = 20 } = req.body;

    // Validate coordinates
    if (!latitude || !longitude) {
      return res.status(400).json({
        success: false,
        message: 'Latitude and longitude are required'
      });
    }

    // Note: This is a placeholder for future Google Maps Distance Matrix API integration
    // For now, return engineers in the same state as a fallback
    
    return res.status(200).json({
      success: true,
      message: 'Distance calculation requires Google Maps API integration',
      note: 'Use /api/search/engineers/nearby with state/lga for now',
      data: []
    });
  } catch (error) {
    console.error('Calculate distance error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to calculate distance'
    });
  }
};

/**
 * FILTER ORDERS (ENHANCED)
 * GET /api/search/orders/filter
 * Advanced order filtering
 */
const filterOrders = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;
    const {
      status,
      deviceType,
      state,
      lga,
      startDate,
      endDate,
      minPrice,
      maxPrice,
      sortBy = 'created_at',
      limit = 50,
      offset = 0
    } = req.query;

    let query = supabase
      .from('orders')
      .select(`
        *,
        customer:customer_id(id, full_name, phone_number),
        engineer:engineer_id(id, full_name, rating),
        rider:rider_id(id, full_name)
      `);

    // Role-based filtering
    if (userRole === 'customer') {
      query = query.eq('customer_id', userId);
    } else if (userRole === 'engineer') {
      query = query.or(`status.eq.awaiting_bids,engineer_id.eq.${userId}`);
    } else if (userRole === 'rider') {
      query = query.or(`needs_rider.eq.true,rider_id.eq.${userId}`);
    }
    // Admin sees all

    // Status filter
    if (status) {
      query = query.eq('status', status);
    }

    // Device type filter
    if (deviceType) {
      query = query.eq('device_type', deviceType);
    }

    // Location filters
    if (state) {
      query = query.eq('pickup_state', state);
    }
    if (lga) {
      query = query.eq('pickup_lga', lga);
    }

    // Date range filter
    if (startDate) {
      query = query.gte('created_at', startDate);
    }
    if (endDate) {
      query = query.lte('created_at', endDate);
    }

    // Sorting
    const validSorts = ['created_at', 'pickup_date', 'updated_at'];
    const sortField = validSorts.includes(sortBy) ? sortBy : 'created_at';
    query = query.order(sortField, { ascending: false });

    // Pagination
    query = query.range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    const { data: orders, error, count } = await query;

    if (error) {
      console.error('Database error filtering orders:', error);
      throw error;
    }

    return res.status(200).json({
      success: true,
      message: `Found ${orders?.length || 0} orders matching filters`,
      data: orders || [],
      filters: {
        status,
        deviceType,
        state,
        lga,
        startDate,
        endDate,
        sortBy
      },
      pagination: {
        total: count,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Filter orders error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to filter orders'
    });
  }
};

module.exports = {
  searchEngineers,
  getEngineersByLocation,
  getNearbyEngineers,
  filterOrders
};
