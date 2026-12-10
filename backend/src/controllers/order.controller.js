const { createOrderSchema } = require('../validators/order.validator');
const supabase = require('../config/supabase');

const buildOrderCode = async () => {
  const year = new Date().getFullYear();
  const { data, error } = await supabase.rpc('next_code_number', { seq_name: 'order_code_seq' });
  if (error) throw error;
  return `ORD-${year}-${String(data).padStart(4, '0')}`;
};

const createOrder = async (req, res) => {
  try {
    console.log('req.user:', req.user);
    const data = createOrderSchema.parse(req.body);
    const orderCode = await buildOrderCode();
    

    const { data: order, error } = await supabase
      .from('orders')
      .insert([{
        order_code: orderCode,
        user_id: req.user.userId,
        device_brand: data.deviceBrand,
        device_model: data.deviceModel,
        issue_description: data.issueDescription,
        pickup_address: data.pickupAddress,
        pickup_lga: data.pickupLga,
        pickup_state: data.pickupState,
        pickup_phone: data.pickupPhone,
        scheduled_pickup_at: data.scheduledPickupAt || null,
        status: 'pending'
      }])
      .select()
      .single();

    if (error) throw error;

    await supabase.from('order_status_history').insert([{
      order_id: order.id,
      status: 'pending',
      note: 'Order created',
      changed_by: req.user.userId
    }]);

    res.status(201).json({ success: true, data: order });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.errors.map((e) => ({ field: e.path.join('.'), message: e.message }))
      });
    }
    console.error('Create order error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const listMyOrders = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', req.user.userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error('List orders error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const trackOrder = async (req, res) => {
  try {
    const { data: order, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', req.params.id)
      .eq('user_id', req.user.userId)
      .single();
    if (error || !order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    const { data: history } = await supabase
      .from('order_status_history')
      .select('*')
      .eq('order_id', order.id)
      .order('created_at', { ascending: true });
    res.status(200).json({ success: true, data: { order, history: history || [] } });
  } catch (error) {
    console.error('Track order error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = { createOrder, listMyOrders, trackOrder };