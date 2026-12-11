'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function ConfirmationPage() {
  const router = useRouter();
  const [request, setRequest] = useState(null);
  const [userId, setUserId] = useState(null);
  const [engineers, setEngineers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [sessionExpired, setSessionExpired] = useState(false);
  const [error, setError] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [selectedEngineer, setSelectedEngineer] = useState(null);
  const [showEngineerList, setShowEngineerList] = useState(true);

  useEffect(() => {
    const init = async () => {
      const saved = localStorage.getItem('pickupRequest');
      if (!saved) {
        router.replace('/pickup');
        return;
      }

      let parsed;
      try {
        parsed = JSON.parse(saved);
      } catch {
        localStorage.removeItem('pickupRequest');
        router.replace('/pickup');
        return;
      }

      // Use the real Supabase session (this is what RLS checks), not localStorage
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        if (localStorage.getItem('userLoggedIn')) {
          // Backend login worked but there is no Supabase session
          setSessionExpired(true);
          setLoading(false);
        } else {
          localStorage.setItem('redirectAfterLogin', '/confirmation');
          router.replace('/login');
        }
        return;
      }

      setRequest(parsed);
      setUserId(user.id);

      const { data, error: engError } = await supabase
        .from('available_engineers')
        .select('id, name, rating, completed_jobs')
        .order('rating', { ascending: false });

      if (engError) {
        console.error('Error loading engineers:', engError);
        setLoadError('Could not load engineers. Please try again.');
      } else {
        setEngineers(data || []);
      }
      setLoading(false);
    };

    init();
  }, [router]);

  const handleSessionReset = async () => {
    await supabase.auth.signOut();
    localStorage.clear();
    router.replace('/login');
  };

  const handleSelectEngineer = (engineer) => {
    setSelectedEngineer(engineer);
    setShowEngineerList(false);
  };

  const handleConfirm = async () => {
    if (!selectedEngineer || !request || isConfirming) return;

    setIsConfirming(true);
    setError('');

    const { formData: f, location: l } = request;

    const { data, error: insertError } = await supabase
      .from('orders')
      .insert({
        customer_id: userId,
        engineer_id: selectedEngineer.id,
        engineer_name: selectedEngineer.name,
        status: 'assigned',
        device_type: f.deviceType,
        brand: f.brand,
        model: f.model,
        problem: f.problem,
        service_type: f.problem,
        device_info: `${f.brand} ${f.model}`,
        condition: f.condition,
        color: f.color,
        description: f.description || null,
        other_info: f.otherInfo || null,
        pickup_date: f.pickupDate,
        state: l.state,
        lga: l.lga,
        pickup_address: l.address || null,
      })
      .select('id, order_number')
      .single();

    if (insertError) {
      console.error('Create order error:', insertError);
      setError('Could not create your request. Please try again.');
      setIsConfirming(false);
      return;
    }

    if ('vibrate' in navigator) navigator.vibrate(200);
    localStorage.removeItem('pickupRequest');
    router.push('/dashboardC');
  };

  const handleCancel = () => {
    localStorage.removeItem('pickupRequest');
    router.push('/pickup');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 pt-20 flex items-center justify-center">
        <p className="text-gray-500">Loading your request...</p>
      </div>
    );
  }

  if (sessionExpired) {
    return (
      <div className="min-h-screen bg-gray-50 pt-20 px-4 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-sm p-8 max-w-md w-full text-center">
          <h1 className="text-xl font-bold text-gray-900 mb-2">Session expired</h1>
          <p className="text-gray-600 mb-6">Please sign in again to confirm your request. Your details will be kept.</p>
          <button
            onClick={async () => {
              // keep pickupRequest so the user does not lose their form
              const keep = localStorage.getItem('pickupRequest');
              await supabase.auth.signOut();
              localStorage.clear();
              if (keep) localStorage.setItem('pickupRequest', keep);
              localStorage.setItem('redirectAfterLogin', '/confirmation');
              router.replace('/login');
            }}
            className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition"
          >
            Sign in again
          </button>
        </div>
      </div>
    );
  }

  const f = request.formData;
  const l = request.location;

  const summaryRows = [
    ['Device', `${f.brand} ${f.model}`],
    ['Type', f.deviceType === 'laptop' ? 'Laptop' : 'Phone'],
    ['Problem', f.problem],
    ...(f.problem === 'Others' && f.description ? [['Description', f.description]] : []),
    ['Condition', f.condition],
    ['Color', f.color],
    ['Pickup Date', new Date(f.pickupDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })],
    ['Pickup Location', [l.address, l.lga, l.state].filter(Boolean).join(', ')],
    ...(f.otherInfo ? [['Other Info', f.otherInfo]] : []),
  ];

  const ratingText = (e) => (Number(e.rating) > 0 ? Number(e.rating).toFixed(1) : 'New');

  return (
    <div className="min-h-screen bg-gray-50 pt-20 pb-12">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Confirm Your Request</h1>
          <p className="text-gray-600">Review your pickup details before confirming</p>
        </div>

        {/* Pickup Summary */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Pickup Summary</h2>
          <div>
            {summaryRows.map(([label, value], i) => (
              <div
                key={label}
                className={`flex justify-between gap-4 py-3 ${i < summaryRows.length - 1 ? 'border-b border-gray-100' : ''}`}
              >
                <span className="text-gray-600">{label}</span>
                <span className="font-semibold text-gray-900 text-right">{value}</span>
              </div>
            ))}
          </div>
          <button
            onClick={() => router.push('/pickup')}
            className="mt-4 text-blue-600 text-sm font-medium hover:underline"
          >
            ← Edit Details
          </button>
        </div>

        {/* Engineer Selection */}
        {showEngineerList ? (
          <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Select Your Engineer</h2>
            <p className="text-gray-600 mb-6">Choose from verified engineers</p>

            {loadError && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">{loadError}</div>
            )}

            {!loadError && engineers.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                No verified engineers are available right now. Please try again later.
              </div>
            )}

            <div className="space-y-4">
              {engineers.map((engineer) => (
                <div
                  key={engineer.id}
                  onClick={() => handleSelectEngineer(engineer)}
                  className="border-2 border-gray-200 rounded-lg p-4 hover:border-blue-500 cursor-pointer transition"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-xl font-bold text-blue-600">{(engineer.name || '?').charAt(0)}</span>
                    </div>

                    <div className="flex-1">
                      <h3 className="font-bold text-gray-900 text-lg">{engineer.name}</h3>
                      <div className="flex items-center gap-4 text-sm mt-1">
                        <div className="flex items-center">
                          <svg className="w-4 h-4 text-yellow-400 fill-current mr-1" viewBox="0 0 20 20">
                            <path d="M10 15l-5.878 3.09 1.123-6.545L.489 6.91l6.572-.955L10 0l2.939 5.955 6.572.955-4.756 4.635 1.123 6.545z" />
                          </svg>
                          <span className="font-semibold">{ratingText(engineer)}</span>
                        </div>
                        <span className="text-gray-600">{engineer.completed_jobs} jobs completed</span>
                      </div>
                    </div>

                    <button className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition">
                      Select
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">Selected Engineer</h2>
              <button
                onClick={() => setShowEngineerList(true)}
                className="text-blue-600 text-sm font-semibold hover:underline"
              >
                Change Engineer
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-2xl font-bold text-blue-600">{(selectedEngineer?.name || '?').charAt(0)}</span>
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-gray-900 text-lg">{selectedEngineer?.name}</h3>
                <div className="flex items-center gap-4 text-sm mt-1">
                  <div className="flex items-center">
                    <svg className="w-4 h-4 text-yellow-400 fill-current mr-1" viewBox="0 0 20 20">
                      <path d="M10 15l-5.878 3.09 1.123-6.545L.489 6.91l6.572-.955L10 0l2.939 5.955 6.572.955-4.756 4.635 1.123 6.545z" />
                    </svg>
                    <span className="font-semibold">{selectedEngineer && ratingText(selectedEngineer)}</span>
                  </div>
                  <span className="text-gray-600">{selectedEngineer?.completed_jobs} jobs completed</span>
                </div>
              </div>
            </div>

            <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <p className="text-sm text-yellow-800">
                <span className="font-semibold">Note:</span> Engineer assignment is final. To change, you must cancel and create a new request.
              </p>
            </div>
          </div>
        )}

        {/* Confirmation Button */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">{error}</div>
          )}
          <button
            onClick={handleConfirm}
            disabled={!selectedEngineer || isConfirming}
            className="w-full bg-blue-600 text-white py-4 rounded-lg text-lg font-semibold hover:bg-blue-700 active:bg-blue-800 transition disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-blue-600"
          >
            {isConfirming ? 'Confirming...' : 'Confirm Pickup Request'}
          </button>
          <p className="text-center text-sm text-gray-500 mt-4">
            By confirming, you agree to our terms and conditions
          </p>
        </div>

        {/* Cancel Option */}
        <div className="text-center mt-6">
          <button onClick={handleCancel} className="text-gray-600 hover:text-gray-900 font-medium">
            Cancel Request
          </button>
        </div>
      </div>
    </div>
  );
}