'use client';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { User, CheckCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState('customer');
  const [userName, setUserName] = useState('USER');
  const [isOnline, setIsOnline] = useState(false);
  const [profileImage, setProfileImage] = useState(null);
  const [isVerified, setIsVerified] = useState(false);
  const profileRef = useRef(null);
  const menuRef = useRef(null);

  const formatName = (fullName) => {
    if (!fullName || fullName === 'User') return 'USER';
    const parts = fullName.trim().split(' ');
    if (parts.length <= 2) return fullName;
    // If more than 2 names, show first two names + initial of last
    const firstName = parts[0];
    const secondName = parts[1];
    const lastInitial = parts[parts.length - 1][0];
    return `${firstName} ${secondName} ${lastInitial}.`;
  };

  useEffect(() => {
    const updateUserState = async () => {
      const loggedIn = localStorage.getItem('userLoggedIn');
      const role = localStorage.getItem('userRole') || 'customer';
      const online = localStorage.getItem('riderOnlineStatus') === 'true';
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      
      setIsLoggedIn(!!loggedIn);
      setUserRole(role);
      setIsOnline(online);
      
      if (!loggedIn) {
        setUserName('USER');
        setProfileImage(null);
        return;
      }
      
      // Load full name from customers_verification table
      if (user.id) {
        const { data: verificationData, error: verificationError } = await supabase
          .from('customers_verification')
          .select('full_name, verification_status')
          .eq('user_id', user.id)
          .maybeSingle(); // Use maybeSingle instead of single
        
        if (verificationError && verificationError.code !== 'PGRST116') {
          console.error('Error loading verification data:', verificationError);
        }
        
        const fullName = verificationData?.full_name || localStorage.getItem('userName') || 'USER';
        setUserName(formatName(fullName));
        setIsVerified(verificationData?.verification_status === 'approved' || verificationData?.verification_status === 'verified');
        
        // Load profile image
        const { data: imageData, error: imageError } = await supabase
          .from('customers_profile_image')
          .select('image_url')
          .eq('user_id', user.id)
          .maybeSingle(); // Use maybeSingle instead of single
          
        if (imageError && imageError.code !== 'PGRST116') {
          console.error('Error loading profile image:', imageError);
        }
        
        if (imageData?.image_url) {
          setProfileImage(imageData.image_url);
        } else {
          setProfileImage(null);
        }
      } else {
        setUserName('USER');
        setProfileImage(null);
      }
    };
    
    updateUserState();
    window.addEventListener('storage', updateUserState);
    return () => window.removeEventListener('storage', updateUserState);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setIsProfileOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    try {
      // Call backend signout API
      await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/signout`, {
        method: 'POST',
        credentials: 'include'
      });
    } catch (error) {
      console.error('Signout error:', error);
    }
    
    // Clear local storage
    localStorage.removeItem('userLoggedIn');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userId');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('riderOnlineStatus');
    
    setIsLoggedIn(false);
    setUserRole('customer');
    setUserName('USER');
    setIsOnline(false);
    setIsProfileOpen(false);
    setProfileImage(null);
    
    window.location.href = '/';
  };

  const toggleOnlineStatus = () => {
    const newStatus = !isOnline;
    setIsOnline(newStatus);
    localStorage.setItem('riderOnlineStatus', newStatus.toString());
  };

  const customerMenuItems = [
    { label: 'Dashboard', href: '/customer/dashboard' },
    { label: 'Profile', href: '/customer/profile' },
    { label: 'Verification', href: '/customer/verification' },
    { label: 'Tracking', href: '/customer/tracking' },
    { label: 'Support', href: '/customer/support' },
    { label: 'Rate an Engineer', href: '/customer/ratings' }
  ];

  const engineerMenuItems = [
    { label: 'Dashboard', href: '/engineer/dashboard' },
    { label: 'Profile', href: '/engineer/profile' },
    { label: 'Account Settings', href: '/settingsPage' },
    { label: 'Verification', href: '/engineer/verification' },
    { label: 'Tracking', href: '/engineer/tracking' },
    { label: 'Support', href: '/support' },
    { label: 'Your Ratings', href: '/engineer/ratings' }
  ];

  const riderMenuItems = [
    { label: 'Dashboard', href: '/rider/dashboard' },
    { label: 'Profile', href: '/rider/profile' },
    { label: 'Active Deliveries', href: '/activeDeliveries' },
    { label: 'Delivery History', href: '/deliveryHistory' },
    { label: 'Verification', href: '/rider/verification' },
    { label: 'Ratings & Feedback', href: '/rider/ratings' },
    { label: 'Navigation / Maps', href: '/navigation' },
    { label: 'Account Settings', href: '/rider/settings' }
  ];

  const menuItems = userRole === 'engineer' ? engineerMenuItems : userRole === 'rider' ? riderMenuItems : customerMenuItems;

  return (
    <header className="bg-white shadow-sm fixed w-full top-0 z-50">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link href="/">
            <img src="/phonefix2-logo-zoomed.png" alt="Phone Fix" className="h-10" />
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-8">
            <Link href="/#how-it-works" className="text-gray-700 hover:text-blue-600">How It Works</Link>
            <Link href="/#engineers" className="text-gray-700 hover:text-blue-600">Engineers</Link>
            <Link href="/pickup" className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
              Request Pickup
            </Link>
            
            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-100 text-blue-600 hover:bg-blue-200 transition overflow-hidden"
              >
                {profileImage ? (
                  <img src={profileImage} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <User size={20} />
                )}
              </button>
              
              {isProfileOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
                  {isLoggedIn ? (
                    <>
                      <div className="px-4 py-3 border-b border-gray-200">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900">{userName}</p>
                          {isVerified && <CheckCircle size={16} className="text-green-500" />}
                        </div>
                        <p className="text-xs text-gray-500 uppercase">{userRole}</p>
                      </div>
                      {userRole === 'rider' && (
                        <div className="px-4 py-3 border-b border-gray-200">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-gray-700">Availability Status</span>
                            <button
                              onClick={toggleOnlineStatus}
                              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                                isOnline ? 'bg-green-500' : 'bg-gray-300'
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                  isOnline ? 'translate-x-6' : 'translate-x-1'
                                }`}
                              />
                            </button>
                          </div>
                          <p className={`text-xs mt-1 ${
                            isOnline ? 'text-green-600' : 'text-gray-500'
                          }`}>
                            {isOnline ? 'Online' : 'Offline'}
                          </p>
                        </div>
                      )}
                      {menuItems.map((item) => (
                        <Link
                          key={item.label}
                          href={item.href}
                          onClick={() => setIsProfileOpen(false)}
                          className="block px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition"
                        >
                          {item.label}
                        </Link>
                      ))}
                      <button
                        onClick={handleSignOut}
                        className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition border-t border-gray-200 mt-2"
                      >
                        Sign Out
                      </button>
                    </>
                  ) : (
                    <Link
                      href="/login"
                      onClick={() => setIsProfileOpen(false)}
                      className="block px-4 py-3 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition text-center font-medium"
                    >
                      Sign In / Sign Up
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Menu Button & Profile */}
          <div className="md:hidden flex items-center space-x-3" ref={menuRef}>
            <button 
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="text-gray-700"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {isMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-100 text-blue-600 overflow-hidden"
              >
                {profileImage ? (
                  <img src={profileImage} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <User size={20} />
                )}
              </button>
              
              {isProfileOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
                  {isLoggedIn ? (
                    <>
                      <div className="px-4 py-3 border-b border-gray-200">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900">{userName}</p>
                          {isVerified && <CheckCircle size={16} className="text-green-500" />}
                        </div>
                        <p className="text-xs text-gray-500 uppercase">{userRole}</p>
                      </div>
                      {userRole === 'rider' && (
                        <div className="px-4 py-3 border-b border-gray-200">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-gray-700">Availability Status</span>
                            <button
                              onClick={toggleOnlineStatus}
                              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                                isOnline ? 'bg-green-500' : 'bg-gray-300'
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                  isOnline ? 'translate-x-6' : 'translate-x-1'
                                }`}
                              />
                            </button>
                          </div>
                          <p className={`text-xs mt-1 ${
                            isOnline ? 'text-green-600' : 'text-gray-500'
                          }`}>
                            {isOnline ? 'Online' : 'Offline'}
                          </p>
                        </div>
                      )}
                      {menuItems.map((item) => (
                        <Link
                          key={item.label}
                          href={item.href}
                          onClick={() => setIsProfileOpen(false)}
                          className="block px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition"
                        >
                          {item.label}
                        </Link>
                      ))}
                      <button
                        onClick={handleSignOut}
                        className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition border-t border-gray-200 mt-2"
                      >
                        Sign Out
                      </button>
                    </>
                  ) : (
                    <Link
                      href="/login"
                      onClick={() => setIsProfileOpen(false)}
                      className="block px-4 py-3 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition text-center font-medium"
                    >
                      Sign In / Sign Up
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="md:hidden py-4 space-y-3">
            <Link href="/#how-it-works" className="block text-gray-700 hover:text-blue-600">How It Works</Link>
            <Link href="/#engineers" className="block text-gray-700 hover:text-blue-600">Engineers</Link>
            <Link href="/pickup" className="block bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 text-center">
              Request Pickup
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}
