import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { FiDownload, FiEye, FiSearch, FiX, FiClock, FiCheckCircle, FiXCircle, FiCalendar, FiShield, FiFileText } from 'react-icons/fi';
import toast from 'react-hot-toast';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

// Image fallbacks
import maxtoneDrumKit from '../assets/Gear_Maxtone_Drum_Kit.jpg';
import blackLesPaul from '../assets/Gear_Black_LesPaul_Guitar.jpg';
import korgMixer from '../assets/Gear_KORG_KMX8_Mixer.jpg';
import redBass from '../assets/Gear_Red_Bass_Guitar.jpg';
import chromeFlyingV from '../assets/Gear_Chrome_FlyingV_Guitar.jpg';
import washburnYellow from '../assets/Gear_Washburn_Yellow_Guitar.jpg';
import yamahaKeyboard from '../assets/Gear_Yamaha_Keyboards.jpg';
import samsonMixer from '../assets/Gear_Samson_MIX10_Mixer.jpg';

const imageMap = {
  'KORG KMX-8 Audio Mixer': korgMixer,
  'Black Les Paul Style Electric Guitar': blackLesPaul,
  'Washburn Electric Guitar': washburnYellow,
  'Chrome Flying V Electric Guitar': chromeFlyingV,
  'Maxtone Acoustic Drum Kit': maxtoneDrumKit,
  'Yamaha Electronic Keyboard': yamahaKeyboard,
  'Samson MIX-10 Audio Mixer': samsonMixer,
  'Red Sunburst Electric Bass Guitar': redBass,
};

const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1000&auto=format&fit=crop';

const TrackBooking = () => {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState('All Bookings');
  
  // Popup එකට අදාල State එක
  const [selectedBooking, setSelectedBooking] = useState(null);

  // Fetch all bookings
  useEffect(() => {
    const fetchBookings = async () => {
      try {
        const response = await axios.get('http://localhost:5000/api/bookings');
        setBookings(response.data);
      } catch (error) {
        console.error("Error:", error);
        toast.error("Failed to load bookings.");
      } finally {
        setLoading(false);
      }
    };
    fetchBookings();
  }, []);

  const handleDownloadPDF = async (id, bookingId) => {
    try {
      const response = await axios.get(`http://localhost:5000/api/bookings/${id}/contract`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Contract-${bookingId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      toast.success('Contract downloaded successfully!');
    } catch (error) {
      toast.error('Failed to download PDF.');
    }
  };

  // Filter Logic
  const filteredBookings = bookings.filter(b => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = b.bookingId.toLowerCase().includes(searchLower) || 
                          b.equipmentId?.name.toLowerCase().includes(searchLower);
    
    let matchesFilter = true;
    if (filter === 'Pending') matchesFilter = b.status === 'Pending';
    if (filter === 'Approved') matchesFilter = b.status === 'Approved' || b.status === 'Active';
    if (filter === 'Completed') matchesFilter = b.status === 'Completed';
    
    return matchesSearch && matchesFilter;
  });

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const calculateDays = (start, end) => {
    if(!start || !end) return 0;
    const diff = Math.abs(new Date(end) - new Date(start));
    return Math.ceil(diff / (1000 * 60 * 60 * 24)) || 1;
  };

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white font-sans flex flex-col relative overflow-hidden">
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-[#43B062] rounded-full blur-[150px] opacity-5 pointer-events-none"></div>

      <Navbar />

      <div className="flex-grow pt-32 pb-20 max-w-6xl mx-auto px-6 w-full relative z-10">
        
        {/* Header */}
        <div className="mb-10 text-center md:text-left">
          <h1 className="text-3xl md:text-5xl font-serif text-white mb-3 tracking-tight">My Bookings</h1>
          <p className="text-gray-400 text-sm md:text-base">
            Manage your past, current, and upcoming rental requests.
          </p>
        </div>

        {/* Filters & Search */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-8">
          <div className="flex gap-2 overflow-x-auto pb-2 w-full lg:w-auto hide-scrollbar">
            {['All Bookings', 'Pending', 'Approved', 'Completed'].map(tab => (
              <button 
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-5 py-2 rounded-full whitespace-nowrap text-sm font-medium transition-all duration-300 ${
                  filter === tab 
                    ? 'bg-[#43B062] text-black shadow-[0_0_15px_rgba(67,176,98,0.3)]' 
                    : 'bg-[#131313] text-gray-300 border border-[#2a2a2a] hover:border-[#43B062] hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80 group">
            <FiSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 group-focus-within:text-[#43B062]" size={18} />
            <input 
              type="text" 
              placeholder="Search by Booking ID or equipment..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#131313] border border-[#2a2a2a] rounded-lg pl-12 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#43B062] transition-colors duration-300"
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')} 
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-white"
              >
                <FiX size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Bookings List */}
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#43B062]"></div>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="text-center py-20 bg-[#131313]/50 border border-white/5 rounded-3xl">
            <FiClock size={48} className="mx-auto text-gray-600 mb-4" />
            <h3 className="text-xl text-white font-medium mb-2">No bookings found</h3>
            <p className="text-gray-500">Try adjusting your search or filter.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredBookings.map((booking) => {
              const eqImage = booking.equipmentId?.imageUrl || imageMap[booking.equipmentId?.name] || DEFAULT_IMAGE;

              let StatusIcon = FiClock;
              let statusColor = 'bg-gray-500/10 text-gray-400 border-gray-500/20';
              if (booking.status === 'Approved' || booking.status === 'Active') {
                StatusIcon = FiCheckCircle;
                statusColor = 'bg-green-500/10 text-green-400 border-green-500/20';
              } else if (booking.status === 'Pending') {
                statusColor = 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
              } else if (booking.status === 'Rejected' || booking.status === 'Cancelled') {
                StatusIcon = FiXCircle;
                statusColor = 'bg-red-500/10 text-red-400 border-red-500/20';
              }

              return (
                <div key={booking._id} className="bg-[#131313]/80 backdrop-blur-xl border border-white/5 rounded-2xl p-5 flex flex-col md:flex-row items-center gap-6 hover:border-[#43B062]/30 transition-all duration-300 group">
                  
                  <div className="w-full md:w-40 h-32 bg-[#0a0a0a] rounded-xl overflow-hidden flex-shrink-0 relative">
                    <img 
                      src={eqImage} 
                      alt={booking.equipmentId?.name || 'Equipment'} 
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                    />
                  </div>

                  <div className="flex-1 w-full flex flex-col justify-between h-full py-1">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <p className="text-xs font-mono text-gray-500 bg-white/5 px-2 py-1 rounded">ID: {booking.bookingId}</p>
                          <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusColor}`}>
                            <StatusIcon size={12} /> {booking.status}
                          </span>
                        </div>
                        <h3 className="text-xl font-bold text-white mb-1 group-hover:text-[#43B062] transition-colors">{booking.equipmentId?.name || 'Unknown Equipment'}</h3>
                        <p className="text-sm text-gray-400 flex items-center gap-2">
                          <FiClock size={14} /> {formatDate(booking.startDate)} &nbsp;&mdash;&nbsp; {formatDate(booking.endDate)}
                        </p>
                      </div>
                      
                      <div className="text-left md:text-right">
                        <p className="text-xs text-gray-500 mb-1">Total Amount</p>
                        <p className="text-xl font-black text-[#43B062]">LKR {booking.totalFee?.toLocaleString()}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 mt-auto pt-4 border-t border-white/5">
                      {/* මෙතන තමයි වෙනස් වුණේ. දැන් Popup එකක් එනවා */}
                      <button 
                        onClick={() => setSelectedBooking(booking)}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[#1a1a1a] border border-[#2a2a2a] text-gray-300 rounded-lg text-sm font-medium hover:bg-[#2a2a2a] hover:text-white transition-all"
                      >
                        <FiEye size={16} /> View Details
                      </button>
                      
                      {(booking.status === 'Approved' || booking.status === 'Active') && (
                        <button 
                          onClick={() => handleDownloadPDF(booking._id, booking.bookingId)} 
                          className="flex items-center gap-2 px-5 py-2.5 bg-[#43B062] text-black rounded-lg text-sm font-bold hover:bg-[#369a50] hover:shadow-[0_5px_15px_-5px_rgba(67,176,98,0.5)] transition-all"
                        >
                          <FiDownload size={16} /> Download Contract
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Footer />

      {/* --- VIEW DETAILS POPUP (GLASSMORPHISM) --- */}
      {selectedBooking && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-md transition-opacity duration-300">
          
          <div className="bg-[#131313]/90 backdrop-blur-3xl border border-white/10 rounded-3xl w-full max-w-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] relative flex flex-col max-h-[90vh] overflow-hidden animate-fade-in-up">
            
            {/* Header */}
            <div className="px-6 py-5 border-b border-white/10 flex justify-between items-center bg-[#1a1a1a]/50">
              <div>
                <h2 className="text-xl font-bold text-white tracking-tight">Booking Details</h2>
                <p className="text-gray-400 text-xs mt-1">ID: {selectedBooking.bookingId}</p>
              </div>
              <button 
                onClick={() => setSelectedBooking(null)}
                className="bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 p-2 rounded-full transition-all duration-300"
              >
                <FiX size={20} />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="p-6 sm:p-8 overflow-y-auto custom-scrollbar flex-grow">
              
              {/* Equipment Info Card */}
              <div className="flex flex-col sm:flex-row gap-5 items-center bg-[#0a0a0a] p-4 rounded-2xl border border-white/5 mb-6">
                <img 
                  src={selectedBooking.equipmentId?.imageUrl || imageMap[selectedBooking.equipmentId?.name] || DEFAULT_IMAGE} 
                  alt={selectedBooking.equipmentId?.name} 
                  className="w-24 h-24 object-cover rounded-xl border border-[#2a2a2a]" 
                />
                <div className="text-center sm:text-left">
                  <p className="text-xs text-[#43B062] font-bold uppercase tracking-wider mb-1">{selectedBooking.equipmentId?.category}</p>
                  <h3 className="text-xl font-bold text-white mb-1">{selectedBooking.equipmentId?.name}</h3>
                  <p className="text-gray-500 text-sm">{selectedBooking.equipmentId?.equipmentCode}</p>
                </div>
              </div>

              {/* Status Box */}
              <div className={`p-4 rounded-xl border mb-6 flex items-center justify-between ${
                selectedBooking.status === 'Approved' || selectedBooking.status === 'Active' ? 'bg-green-500/10 border-green-500/30 text-green-400' :
                selectedBooking.status === 'Pending' ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400' :
                'bg-red-500/10 border-red-500/30 text-red-400'
              }`}>
                <div className="flex items-center gap-3">
                  {selectedBooking.status === 'Pending' ? <FiClock size={24} /> : 
                   selectedBooking.status === 'Approved' || selectedBooking.status === 'Active' ? <FiCheckCircle size={24} /> : 
                   <FiXCircle size={24} />}
                  <div>
                    <p className="font-bold text-sm">Booking Status: {selectedBooking.status}</p>
                    <p className="text-xs opacity-80 mt-0.5">Last updated: {formatDate(selectedBooking.updatedAt || new Date())}</p>
                  </div>
                </div>
              </div>

              {/* Rental Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                <div className="bg-[#0a0a0a] p-4 rounded-xl border border-white/5">
                  <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                    <FiCalendar size={14} className="text-[#43B062]"/> Start Date
                  </div>
                  <p className="text-white font-medium">{formatDate(selectedBooking.startDate)}</p>
                </div>
                <div className="bg-[#0a0a0a] p-4 rounded-xl border border-white/5">
                  <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                    <FiCalendar size={14} className="text-[#43B062]"/> End Date
                  </div>
                  <p className="text-white font-medium">{formatDate(selectedBooking.endDate)}</p>
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="bg-[#0a0a0a] p-5 rounded-xl border border-white/5 mb-6">
                <h4 className="text-sm font-semibold text-gray-300 mb-4 border-b border-white/10 pb-2">Payment Summary</h4>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between text-gray-400">
                    <span>Daily Rate</span>
                    <span className="text-white">LKR {selectedBooking.equipmentId?.dailyRate?.toLocaleString() || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between text-gray-400">
                    <span>Duration</span>
                    <span className="text-white">{calculateDays(selectedBooking.startDate, selectedBooking.endDate)} Days</span>
                  </div>
                  <div className="flex justify-between text-gray-400">
                    <span className="flex items-center gap-1"><FiShield size={14}/> Security Deposit</span>
                    <span className="text-white">LKR {selectedBooking.equipmentId?.securityDeposit?.toLocaleString() || '5,000'}</span>
                  </div>
                  <div className="flex justify-between items-center pt-3 border-t border-white/10 mt-2">
                    <span className="text-white font-semibold">Total Amount</span>
                    <span className="text-xl font-black text-[#43B062]">LKR {selectedBooking.totalFee?.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* Notes (If any) */}
              {selectedBooking.notes && (
                <div className="bg-[#0a0a0a] p-4 rounded-xl border border-white/5">
                  <div className="flex items-center gap-2 text-gray-400 text-xs mb-2">
                    <FiFileText size={14} className="text-[#43B062]"/> Special Requests / Notes
                  </div>
                  <p className="text-gray-300 text-sm leading-relaxed">{selectedBooking.notes}</p>
                </div>
              )}

            </div>

            {/* Footer Actions */}
            <div className="px-6 py-4 border-t border-white/10 bg-[#1a1a1a]/80 flex flex-col sm:flex-row gap-3">
              <button 
                onClick={() => setSelectedBooking(null)}
                className="w-full sm:w-auto flex-1 bg-transparent border border-white/20 text-white font-medium py-3 rounded-xl hover:bg-white/5 transition-all"
              >
                Close
              </button>
              
              {(selectedBooking.status === 'Approved' || selectedBooking.status === 'Active') && (
                <button 
                  onClick={() => handleDownloadPDF(selectedBooking._id, selectedBooking.bookingId)} 
                  className="w-full sm:w-auto flex-1 bg-[#43B062] text-black font-bold py-3 rounded-xl hover:bg-[#369a50] hover:shadow-[0_5px_15px_-5px_rgba(67,176,98,0.5)] transition-all flex items-center justify-center gap-2"
                >
                  <FiDownload size={18} /> Download PDF Contract
                </button>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default TrackBooking;