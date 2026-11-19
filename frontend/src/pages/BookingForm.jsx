import { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { FiUser, FiInfo, FiArrowRight, FiCalendar, FiShield, FiCheckCircle, FiAlertCircle, FiX } from 'react-icons/fi';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

// Image Imports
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
const API_URL = 'http://localhost:5000/api';

function BookingForm() {
  const navigate = useNavigate();
  const { id } = useParams(); 
  const location = useLocation(); 
  
  const { startDate: passedStartDate, endDate: passedEndDate, equipment: passedEquipment } = location.state || {};
  
  const [formData, setFormData] = useState({
    customerId: '653f8a1b2c3d4e5f6a7b8c9d',
    equipmentId: id || (passedEquipment ? passedEquipment._id : ''),
    startDate: passedStartDate || '',
    endDate: passedEndDate || '',
    notes: ''
  });

  const [equipment, setEquipment] = useState(passedEquipment || null);
  const [totalFee, setTotalFee] = useState(0);
  const [days, setDays] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [activeModal, setActiveModal] = useState(null);
  
  // Booking Success Popup එක පෙන්නන්න අලුත් State එකක්
  const [bookingSuccess, setBookingSuccess] = useState(null);

  // Fetch equipment details
  useEffect(() => {
    const fetchEquipment = async () => {
      if (!formData.equipmentId) return;
      if (!/^[0-9a-fA-F]{24}$/.test(formData.equipmentId)) return; 

      if (equipment && equipment._id === formData.equipmentId) return;

      try {
        const response = await axios.get(`${API_URL}/equipment/${formData.equipmentId}`);
        setEquipment(response.data);
      } catch (error) {
        toast.error('Failed to load equipment details.');
        setEquipment(null);
      }
    };
    fetchEquipment();
  }, [formData.equipmentId, equipment]);

  // Real-time Validation & Fee Calculation
  useEffect(() => {
    let newErrors = {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (formData.startDate) {
      const start = new Date(formData.startDate);
      if (start < today) newErrors.startDate = 'Start date cannot be a past date.';
    }

    if (formData.startDate && formData.endDate) {
      const start = new Date(formData.startDate);
      const end = new Date(formData.endDate);
      if (end < start) newErrors.endDate = 'End date cannot be before Start date.';
    }

    setErrors(newErrors);

    if (formData.startDate && formData.endDate && equipment && !newErrors.startDate && !newErrors.endDate) {
      const start = new Date(formData.startDate);
      const end = new Date(formData.endDate);
      const diffTime = Math.abs(end - start);
      const calculatedDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1; 
      
      const deposit = equipment.securityDeposit || 5000; 
      const calculatedTotal = (equipment.dailyRate * calculatedDays) + deposit;
      
      setDays(calculatedDays);
      setTotalFee(calculatedTotal);
    } else {
      setDays(0);
      setTotalFee(0);
    }
  }, [formData.startDate, formData.endDate, equipment]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!agreeTerms) {
      toast.error("Please agree to the Terms & Conditions.");
      return;
    }

    let submitErrors = { ...errors };
    if (!formData.startDate) submitErrors.startDate = 'Start date is required.';
    if (!formData.endDate) submitErrors.endDate = 'End date is required.';
    setErrors(submitErrors);

    if (Object.keys(submitErrors).length > 0) return;

    setLoading(true);

    try {
      // API එකට ඩේටා යැවීම
      const response = await axios.post(`${API_URL}/bookings`, formData);
      
      // බුකින්ග් එක සාර්ථක වුණාම, Popup එකට අවශ්‍ය දත්ත ටික සෙට් කරනවා
      setBookingSuccess({
        id: response.data.bookingId || response.data._id || 'TP-2026-XXX', // Backend එකෙන් එන ID එක
        equipmentName: equipment.name,
        dates: `${new Date(formData.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${new Date(formData.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
        amount: totalFee
      });
      
      toast.success('Booking requested successfully!');
      
    } catch (error) {
      toast.error(error.response?.data?.message || 'Booking failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Modal Content Data (Terms and Damage)
  const modalData = {
    terms: {
      title: 'Terms & Conditions',
      subtitle: 'Please review and accept our terms to continue.',
      content: (
        <div className="space-y-6 text-gray-300 text-sm leading-relaxed">
          <div><h4 className="text-white font-semibold text-base mb-2">1. Equipment Use</h4><p>You agree to use any rented or accessed equipment strictly for its intended purpose and in accordance with our user guides. Any misuse or unauthorized modification is strictly prohibited.</p></div>
          <div><h4 className="text-white font-semibold text-base mb-2">2. Late Returns & Fees</h4><p>Items must be returned by the agreed-upon date and time specified in your contract. Late returns will incur an additional charge calculated based on the daily rental rate and will be deducted from the security deposit.</p></div>
          <div><h4 className="text-white font-semibold text-base mb-2">3. Limitation of Liability</h4><p>To the maximum extent permitted by law, T.P. Sound & Musical Gear Rentals is not liable for any indirect, incidental, special, or consequential damages arising out of the use or inability to use our equipment.</p></div>
        </div>
      ),
    },
    damage: {
      title: 'Damage Liability Policy',
      subtitle: 'Rules regarding equipment damage.',
      content: (
        <div className="space-y-6 text-gray-300 text-sm leading-relaxed">
          <div><h4 className="text-white font-semibold text-base mb-2">1. Inspection</h4><p>A physical inspection is conducted in the presence of the customer at the time of check-out and check-in to establish the condition of the equipment.</p></div>
          <div><h4 className="text-white font-semibold text-base mb-2">2. Liability</h4><p>The customer is fully liable for any damage, loss, or theft of the equipment during the rental period, regardless of fault.</p></div>
        </div>
      ),
    }
  };

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white font-sans flex flex-col relative overflow-hidden">
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-[#43B062] rounded-full blur-[150px] opacity-10 pointer-events-none"></div>
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-[#369a50] rounded-full blur-[150px] opacity-5 pointer-events-none"></div>

      <Navbar />

      <div className="flex-grow pt-32 pb-20 max-w-6xl mx-auto px-6 w-full relative z-10">
        
        <div className="mb-10 text-center md:text-left">
          <h1 className="text-3xl md:text-5xl font-serif text-white mb-3 tracking-tight">Complete Your Booking</h1>
          <p className="text-gray-400 text-sm md:text-base max-w-2xl">
            You're just one step away! Please review your rental period and confirm your request.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Side - Form */}
          <div className="lg:col-span-7 space-y-6">
            
            <div className="bg-gradient-to-r from-[#131313] to-[#1a1a1a] border border-white/5 rounded-2xl p-5 flex items-center gap-4 shadow-lg">
              <div className="w-12 h-12 rounded-full bg-[#43B062]/10 flex items-center justify-center border border-[#43B062]/30">
                <FiUser className="text-[#43B062]" size={22} />
              </div>
              <div>
                <p className="text-xs text-gray-400 font-medium mb-1">Booking as</p>
                <p className="text-sm text-white font-semibold">Sahan Fernando <span className="text-gray-500 font-normal ml-1">(NIC: 199812345678)</span></p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="bg-[#131313]/80 backdrop-blur-xl border border-white/5 rounded-3xl p-6 sm:p-8 space-y-8 shadow-2xl relative overflow-hidden" noValidate>
              
              <div className="flex items-center gap-3 mb-2">
                <div className="w-8 h-8 rounded-full bg-[#43B062] text-black flex items-center justify-center font-bold text-sm">1</div>
                <h3 className="text-xl font-medium text-white">Select Rental Period</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs text-gray-400 mb-2 font-medium">Start Date</label>
                  <div className="relative group">
                    <input
                      type="date"
                      name="startDate"
                      value={formData.startDate}
                      onChange={handleChange}
                      className={`w-full bg-[#0a0a0a] border rounded-xl pl-12 pr-4 py-4 text-sm text-white focus:outline-none transition-all duration-300 [color-scheme:dark] group-hover:border-[#43B062]/50 ${errors.startDate ? 'border-red-500 focus:border-red-500' : 'border-[#2a2a2a] focus:border-[#43B062] focus:shadow-[0_0_15px_rgba(67,176,98,0.2)]'}`}
                    />
                    <FiCalendar className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 group-hover:text-[#43B062] transition-colors" size={20} />
                  </div>
                  {errors.startDate && <p className="text-red-500 text-xs mt-2 flex items-center gap-1"><FiAlertCircle /> {errors.startDate}</p>}
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-2 font-medium">End Date</label>
                  <div className="relative group">
                    <input
                      type="date"
                      name="endDate"
                      value={formData.endDate}
                      onChange={handleChange}
                      className={`w-full bg-[#0a0a0a] border rounded-xl pl-12 pr-4 py-4 text-sm text-white focus:outline-none transition-all duration-300 [color-scheme:dark] group-hover:border-[#43B062]/50 ${errors.endDate ? 'border-red-500 focus:border-red-500' : 'border-[#2a2a2a] focus:border-[#43B062] focus:shadow-[0_0_15px_rgba(67,176,98,0.2)]'}`}
                    />
                    <FiCalendar className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 group-hover:text-[#43B062] transition-colors" size={20} />
                  </div>
                  {errors.endDate && <p className="text-red-500 text-xs mt-2 flex items-center gap-1"><FiAlertCircle /> {errors.endDate}</p>}
                </div>
              </div>

              <div className="flex items-center gap-3 mt-4 mb-2">
                <div className="w-8 h-8 rounded-full bg-[#43B062] text-black flex items-center justify-center font-bold text-sm">2</div>
                <h3 className="text-xl font-medium text-white">Additional Details</h3>
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-2 font-medium">Special Requests (Optional)</label>
                <textarea 
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-xl px-5 py-4 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#43B062] transition-all duration-300 resize-none hover:border-[#43B062]/50 focus:shadow-[0_0_15px_rgba(67,176,98,0.2)]"
                  rows="3"
                  placeholder="e.g., Please include a guitar strap, extra cables, or any specific instructions..."
                ></textarea>
              </div>

              <div className="bg-[#0a0a0a] p-5 rounded-xl border border-[#2a2a2a]">
                <label className="flex items-start gap-3 cursor-pointer group">
                  <div className="relative flex items-center justify-center mt-1">
                    <input 
                      type="checkbox" 
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                      className="appearance-none w-5 h-5 border-2 border-gray-600 rounded checked:bg-[#43B062] checked:border-[#43B062] transition-all cursor-pointer"
                    />
                    {agreeTerms && <FiCheckCircle className="absolute text-black" size={14} />}
                  </div>
                  <div className="text-sm text-gray-400 leading-relaxed group-hover:text-gray-300 transition-colors">
                    I agree to the{' '}
                    <button type="button" onClick={() => setActiveModal('terms')} className="text-[#43B062] hover:underline font-medium focus:outline-none">
                      Terms & Conditions
                    </button>{' '}
                    and{' '}
                    <button type="button" onClick={() => setActiveModal('damage')} className="text-[#43B062] hover:underline font-medium focus:outline-none">
                      Damage Liability Policy
                    </button>. 
                    I understand that payment will be collected offline.
                  </div>
                </label>
              </div>

              <button
                type="submit"
                disabled={loading || Object.keys(errors).length > 0 || !agreeTerms || !equipment}
                className="group w-full relative overflow-hidden bg-[#43B062] text-black font-bold text-lg py-4 rounded-xl transition-all duration-300 hover:bg-[#369a50] hover:-translate-y-1 hover:shadow-[0_15px_30px_-10px_rgba(67,176,98,0.6)] flex justify-center items-center gap-3 mt-6 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none"
              >
                <span className="relative z-10 flex items-center gap-2">
                  {loading ? 'Processing...' : 'Confirm Booking Request'}
                  {!loading && <FiArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />}
                </span>
                <div className="absolute inset-0 h-full w-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]"></div>
              </button>
            </form>
          </div>

          {/* Right Side - Premium Order Summary */}
          <div className="lg:col-span-5">
            <div className="bg-gradient-to-b from-[#1a1a1a] to-[#0f0f0f] border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl sticky top-28">
              
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-medium text-white">Order Summary</h3>
                <span className="text-xs font-semibold bg-[#43B062]/10 text-[#43B062] px-3 py-1 rounded-full border border-[#43B062]/20">Draft</span>
              </div>
              
              {equipment ? (
                <>
                  <div className="flex gap-5 mb-8 items-center bg-[#0a0a0a] p-4 rounded-2xl border border-white/5">
                    <img 
                      src={equipment.imageUrl || imageMap[equipment.name] || DEFAULT_IMAGE} 
                      alt={equipment.name} 
                      className="w-20 h-20 object-cover rounded-xl border border-[#2a2a2a]" 
                    />
                    <div>
                      <p className="text-xs text-[#43B062] font-medium mb-1">{equipment.category}</p>
                      <h4 className="text-white font-semibold text-lg leading-tight line-clamp-2">{equipment.name}</h4>
                      <p className="text-gray-500 text-xs mt-1">{equipment.equipmentCode}</p>
                    </div>
                  </div>
                  
                  <div className="space-y-4 text-sm mb-8">
                    <div className="flex justify-between items-center text-gray-400 pb-3 border-b border-dashed border-[#2a2a2a]">
                      <span>Daily Rate</span>
                      <span className="text-white font-medium">LKR {equipment.dailyRate?.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center text-gray-400 pb-3 border-b border-dashed border-[#2a2a2a]">
                      <span className="flex items-center gap-2">Duration</span>
                      <span className="text-white font-medium bg-[#2a2a2a] px-3 py-1 rounded-md">{days} {days === 1 ? 'Day' : 'Days'}</span>
                    </div>
                    <div className="flex justify-between items-center text-gray-400 pb-3 border-b border-dashed border-[#2a2a2a]">
                      <span className="flex items-center gap-2"><FiShield size={14}/> Security Deposit</span>
                      <span className="text-white font-medium">LKR {equipment.securityDeposit?.toLocaleString() || '5,000'}</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-10">
                  <FiAlertCircle className="text-4xl text-gray-500 mx-auto mb-3" />
                  <p className="text-gray-400 font-medium">No equipment selected</p>
                  <p className="text-gray-500 text-xs mt-1">Please go back to catalog and select an item.</p>
                </div>
              )}

              <div className="bg-[#131313] rounded-2xl p-6 border border-[#2a2a2a] mb-6">
                <div className="flex justify-between items-end">
                  <div>
                    <span className="text-gray-400 text-sm block mb-1">Total Payable</span>
                    <span className="text-3xl font-bold text-[#43B062] tracking-tight">
                      LKR {totalFee > 0 ? totalFee.toLocaleString() : '0'}
                    </span>
                  </div>
                  <span className="text-xs text-gray-500 mb-1">Incl. Deposit</span>
                </div>
              </div>
              
              <div className="flex items-start gap-3 bg-[#43B062]/5 border border-[#43B062]/20 p-4 rounded-xl">
                <FiInfo className="text-[#43B062] shrink-0 mt-0.5" size={18} />
                <p className="text-xs text-gray-300 leading-relaxed">
                  <strong className="text-[#43B062] block mb-1">No Online Payment Required.</strong>
                  Payment and security deposit will be collected securely at our store upon equipment pickup. Your booking will be pending until confirmed by our team.
                </p>
              </div>

            </div>
          </div>

        </div>
      </div>

      <Footer />

      {/* MODAL LOGIC (Terms & Conditions) */}
      {activeModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm transition-opacity duration-300">
          <div className="bg-[#0f0f0f]/90 backdrop-blur-2xl border border-white/10 rounded-2xl w-full max-w-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] relative flex flex-col max-h-[85vh] animate-fade-in-up">
            <div className="px-6 py-5 border-b border-white/10 flex justify-between items-start">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{modalData[activeModal].title}</h2>
                <p className="text-gray-400 text-sm mt-1">{modalData[activeModal].subtitle}</p>
              </div>
              <button onClick={() => setActiveModal(null)} className="bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 p-2 rounded-full transition-all duration-300">
                <FiX size={20} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto custom-scrollbar flex-grow">
              <div className="bg-white/5 border border-white/5 p-6 rounded-xl">
                {modalData[activeModal].content}
              </div>
            </div>
            <div className="px-6 py-5 border-t border-white/10 bg-[#0f0f0f]/50 rounded-b-2xl">
              <button onClick={() => setActiveModal(null)} className="w-full bg-[#43B062] text-black font-bold py-3.5 rounded-lg hover:bg-[#369a50] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_5px_15px_-5px_rgba(67,176,98,0.5)] flex justify-center items-center">
                I Understand & Accept
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- NEW: BOOKING SUCCESS POPUP (GLASSMORPHISM) --- */}
      {bookingSuccess && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-md transition-opacity duration-500">
          
          <div className="bg-[#131313]/90 backdrop-blur-3xl border border-[#43B062]/30 rounded-3xl w-full max-w-md shadow-[0_0_50px_rgba(67,176,98,0.15)] relative overflow-hidden flex flex-col items-center p-8 animate-fade-in-up">
            
            {/* උඩින් එන Glow Effect එක */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-32 bg-[#43B062] blur-[80px] opacity-20 pointer-events-none"></div>

            {/* Success Icon */}
            <div className="relative mb-6">
              <div className="absolute inset-0 bg-[#43B062] blur-xl opacity-30 rounded-full animate-pulse"></div>
              <FiCheckCircle className="text-[#43B062] relative z-10 drop-shadow-[0_0_15px_rgba(67,176,98,0.8)]" size={64} />
            </div>

            <h2 className="text-3xl font-bold text-white mb-2 text-center">Booking Confirmed!</h2>
            <p className="text-gray-400 text-sm text-center mb-8 leading-relaxed">
              Thank you! Your rental request has been successfully submitted. Please wait for the proprietor's approval.
            </p>

            {/* Booking ID Box */}
            <div className="w-full bg-[#0a0a0a]/80 border border-[#2a2a2a] rounded-xl py-4 mb-8 flex flex-col items-center justify-center text-center">
              <p className="text-xs text-gray-500 mb-1 uppercase tracking-widest font-semibold">Your Booking ID</p>
              <p className="text-xl font-bold text-[#43B062] font-mono tracking-wider">{bookingSuccess.id}</p>
            </div>

            {/* Order Summary Details */}
            <div className="w-full bg-[#1a1a1a]/50 border border-white/5 rounded-xl p-4 mb-8 space-y-3">
              <h4 className="text-white font-medium text-sm mb-3">Order Summary</h4>
              <div className="flex justify-between items-center text-xs text-gray-400">
                <span>Equipment:</span>
                <span className="text-white font-medium text-right line-clamp-1 max-w-[60%]">{bookingSuccess.equipmentName}</span>
              </div>
              <div className="flex justify-between items-center text-xs text-gray-400">
                <span>Rental Dates:</span>
                <span className="text-white font-medium text-right">{bookingSuccess.dates}</span>
              </div>
              <div className="pt-3 border-t border-white/5 flex justify-between items-center">
                <span className="text-sm text-gray-400">Total Amount:</span>
                <span className="text-base font-bold text-[#43B062]">LKR {bookingSuccess.amount.toLocaleString()}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="w-full flex flex-col sm:flex-row gap-3">
              <button 
                onClick={() => navigate('/track')}
                className="w-full bg-[#43B062] text-black font-bold py-3.5 rounded-xl hover:bg-[#369a50] transition-all duration-300 hover:shadow-[0_5px_15px_-5px_rgba(67,176,98,0.5)] flex items-center justify-center gap-2"
              >
                Track My Booking <FiArrowRight size={18} />
              </button>
              <button 
                onClick={() => navigate('/catalog')}
                className="w-full bg-transparent border border-white/20 text-white font-medium py-3.5 rounded-xl hover:bg-white/10 transition-all duration-300"
              >
                Back to Catalog
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default BookingForm;