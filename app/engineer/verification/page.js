'use client';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { UserCircle, CreditCard, Smartphone, MapPin, Users, Wrench, Camera, CheckCircle, Lock, Lightbulb, Info } from 'lucide-react';

export default function VerificationPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    facePhoto: null,
    facePhotoPreview: null,
    identityCardType: '',
    ninFront: null,
    ninFrontPreview: null,
    ninBack: null,
    ninBackPreview: null,
    nin: '',
    pvcFront: null,
    pvcFrontPreview: null,
    pvcBack: null,
    pvcBackPreview: null,
    passportFront: null,
    passportFrontPreview: null,
    passportBack: null,
    passportBackPreview: null,
    passportNumber: '',
    driverLicenseFront: null,
    driverLicenseFrontPreview: null,
    driverLicenseBack: null,
    driverLicenseBackPreview: null,
    driverLicenseNumber: '',
    phone: '',
    otp: '',
    address: '',
    state: '',
    lga: '',
    nextOfKinName: '',
    nextOfKinPhone: '',
    nextOfKinRelationship: '',
    yearsExperience: '',
    specialization: [],
    certifications: []
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [stream, setStream] = useState(null);
  const videoRef = useRef(null);

  const steps = [
    { id: 1, title: 'Face Verification' },
    { id: 2, title: 'NIN Verification' },
    { id: 3, title: 'Phone Verification' },
    { id: 4, title: 'Address Verification' },
    { id: 5, title: 'Next of Kin' },
    { id: 6, title: 'Professional Details' }
  ];

  const statesAndLGAs = {
    'Abia': ['Aba North', 'Aba South', 'Arochukwu', 'Bende', 'Ikwuano', 'Isiala Ngwa North', 'Isiala Ngwa South', 'Isuikwuato', 'Obi Ngwa', 'Ohafia', 'Osisioma', 'Ugwunagbo', 'Ukwa East', 'Ukwa West', 'Umuahia North', 'Umuahia South', 'Umu Nneochi'],
    'Adamawa': ['Demsa', 'Fufure', 'Ganye', 'Gayuk', 'Gombi', 'Grie', 'Hong', 'Jada', 'Lamurde', 'Madagali', 'Maiha', 'Mayo Belwa', 'Michika', 'Mubi North', 'Mubi South', 'Numan', 'Shelleng', 'Song', 'Toungo', 'Yola North', 'Yola South'],
    'Akwa Ibom': ['Abak', 'Eastern Obolo', 'Eket', 'Esit Eket', 'Essien Udim', 'Etim Ekpo', 'Etinan', 'Ibeno', 'Ibesikpo Asutan', 'Ibiono-Ibom', 'Ika', 'Ikono', 'Ikot Abasi', 'Ikot Ekpene', 'Ini', 'Itu', 'Mbo', 'Mkpat-Enin', 'Nsit-Atai', 'Nsit-Ibom', 'Nsit-Ubium', 'Obot Akara', 'Okobo', 'Onna', 'Oron', 'Oruk Anam', 'Udung-Uko', 'Ukanafun', 'Uruan', 'Urue-Offong/Oruko', 'Uyo'],
    'Anambra': ['Aguata', 'Anambra East', 'Anambra West', 'Anaocha', 'Awka North', 'Awka South', 'Ayamelum', 'Dunukofia', 'Ekwusigo', 'Idemili North', 'Idemili South', 'Ihiala', 'Njikoka', 'Nnewi North', 'Nnewi South', 'Ogbaru', 'Onitsha North', 'Onitsha South', 'Orumba North', 'Orumba South', 'Oyi'],
    'Bauchi': ['Alkaleri', 'Bauchi', 'Bogoro', 'Damban', 'Darazo', 'Dass', 'Gamawa', 'Ganjuwa', 'Giade', 'Itas/Gadau', 'Jama\'are', 'Katagum', 'Kirfi', 'Misau', 'Ningi', 'Shira', 'Tafawa Balewa', 'Toro', 'Warji', 'Zaki'],
    'Bayelsa': ['Brass', 'Ekeremor', 'Kolokuma/Opokuma', 'Nembe', 'Ogbia', 'Sagbama', 'Southern Ijaw', 'Yenagoa'],
    'Benue': ['Ado', 'Agatu', 'Apa', 'Buruku', 'Gboko', 'Guma', 'Gwer East', 'Gwer West', 'Katsina-Ala', 'Konshisha', 'Kwande', 'Logo', 'Makurdi', 'Obi', 'Ogbadibo', 'Ohimini', 'Oju', 'Okpokwu', 'Oturkpo', 'Tarka', 'Ukum', 'Ushongo', 'Vandeikya'],
    'Borno': ['Abadam', 'Askira/Uba', 'Bama', 'Bayo', 'Biu', 'Chibok', 'Damboa', 'Dikwa', 'Gubio', 'Guzamala', 'Gwoza', 'Hawul', 'Jere', 'Kaga', 'Kala/Balge', 'Konduga', 'Kukawa', 'Kwaya Kusar', 'Mafa', 'Magumeri', 'Maiduguri', 'Marte', 'Mobbar', 'Monguno', 'Ngala', 'Nganzai', 'Shani'],
    'Cross River': ['Abi', 'Akamkpa', 'Akpabuyo', 'Bakassi', 'Bekwarra', 'Biase', 'Boki', 'Calabar Municipal', 'Calabar South', 'Etung', 'Ikom', 'Obanliku', 'Obubra', 'Obudu', 'Odukpani', 'Ogoja', 'Yakuur', 'Yala'],
    'Delta': ['Aniocha North', 'Aniocha South', 'Bomadi', 'Burutu', 'Ethiope East', 'Ethiope West', 'Ika North East', 'Ika South', 'Isoko North', 'Isoko South', 'Ndokwa East', 'Ndokwa West', 'Okpe', 'Oshimili North', 'Oshimili South', 'Patani', 'Sapele', 'Udu', 'Ughelli North', 'Ughelli South', 'Ukwuani', 'Uvwie', 'Warri North', 'Warri South', 'Warri South West'],
    'Ebonyi': ['Abakaliki', 'Afikpo North', 'Afikpo South', 'Ebonyi', 'Ezza North', 'Ezza South', 'Ikwo', 'Ishielu', 'Ivo', 'Izzi', 'Ohaozara', 'Ohaukwu', 'Onicha'],
    'Edo': ['Akoko-Edo', 'Egor', 'Esan Central', 'Esan North-East', 'Esan South-East', 'Esan West', 'Etsako Central', 'Etsako East', 'Etsako West', 'Igueben', 'Ikpoba Okha', 'Orhionmwon', 'Oredo', 'Ovia North-East', 'Ovia South-West', 'Owan East', 'Owan West', 'Uhunmwonde'],
    'Ekiti': ['Ado Ekiti', 'Efon', 'Ekiti East', 'Ekiti South-West', 'Ekiti West', 'Emure', 'Gbonyin', 'Ido Osi', 'Ijero', 'Ikere', 'Ikole', 'Ilejemeje', 'Irepodun/Ifelodun', 'Ise/Orun', 'Moba', 'Oye'],
    'Enugu': ['Aninri', 'Awgu', 'Enugu East', 'Enugu North', 'Enugu South', 'Ezeagu', 'Igbo Etiti', 'Igbo Eze North', 'Igbo Eze South', 'Isi Uzo', 'Nkanu East', 'Nkanu West', 'Nsukka', 'Oji River', 'Udenu', 'Udi', 'Uzo Uwani'],
    'FCT': ['Abaji', 'Bwari', 'Gwagwalada', 'Kuje', 'Kwali', 'Municipal Area Council'],
    'Gombe': ['Akko', 'Balanga', 'Billiri', 'Dukku', 'Funakaye', 'Gombe', 'Kaltungo', 'Kwami', 'Nafada', 'Shongom', 'Yamaltu/Deba'],
    'Imo': ['Aboh Mbaise', 'Ahiazu Mbaise', 'Ehime Mbano', 'Ezinihitte', 'Ideato North', 'Ideato South', 'Ihitte/Uboma', 'Ikeduru', 'Isiala Mbano', 'Isu', 'Mbaitoli', 'Ngor Okpala', 'Njaba', 'Nkwerre', 'Nwangele', 'Obowo', 'Oguta', 'Ohaji/Egbema', 'Okigwe', 'Orlu', 'Orsu', 'Oru East', 'Oru West', 'Owerri Municipal', 'Owerri North', 'Owerri West', 'Unuimo'],
    'Jigawa': ['Auyo', 'Babura', 'Biriniwa', 'Birnin Kudu', 'Buji', 'Dutse', 'Gagarawa', 'Garki', 'Gumel', 'Guri', 'Gwaram', 'Gwiwa', 'Hadejia', 'Jahun', 'Kafin Hausa', 'Kazaure', 'Kiri Kasama', 'Kiyawa', 'Kaugama', 'Maigatari', 'Malam Madori', 'Miga', 'Ringim', 'Roni', 'Sule Tankarkar', 'Taura', 'Yankwashi'],
    'Kaduna': ['Birnin Gwari', 'Chikun', 'Giwa', 'Igabi', 'Ikara', 'Jaba', 'Jema\'a', 'Kachia', 'Kaduna North', 'Kaduna South', 'Kagarko', 'Kajuru', 'Kaura', 'Kauru', 'Kubau', 'Kudan', 'Lere', 'Makarfi', 'Sabon Gari', 'Sanga', 'Soba', 'Zangon Kataf', 'Zaria'],
    'Kano': ['Ajingi', 'Albasu', 'Bagwai', 'Bebeji', 'Bichi', 'Bunkure', 'Dala', 'Dambatta', 'Dawakin Kudu', 'Dawakin Tofa', 'Doguwa', 'Fagge', 'Gabasawa', 'Garko', 'Garun Mallam', 'Gaya', 'Gezawa', 'Gwale', 'Gwarzo', 'Kabo', 'Kano Municipal', 'Karaye', 'Kibiya', 'Kiru', 'Kumbotso', 'Kunchi', 'Kura', 'Madobi', 'Makoda', 'Minjibir', 'Nasarawa', 'Rano', 'Rimin Gado', 'Rogo', 'Shanono', 'Sumaila', 'Takai', 'Tarauni', 'Tofa', 'Tsanyawa', 'Tudun Wada', 'Ungogo', 'Warawa', 'Wudil'],
    'Katsina': ['Bakori', 'Batagarawa', 'Batsari', 'Baure', 'Bindawa', 'Charanchi', 'Dandume', 'Danja', 'Dan Musa', 'Daura', 'Dutsi', 'Dutsin Ma', 'Faskari', 'Funtua', 'Ingawa', 'Jibia', 'Kafur', 'Kaita', 'Kankara', 'Kankia', 'Katsina', 'Kurfi', 'Kusada', 'Mai\'Adua', 'Malumfashi', 'Mani', 'Mashi', 'Matazu', 'Musawa', 'Rimi', 'Sabuwa', 'Safana', 'Sandamu', 'Zango'],
    'Kebbi': ['Aleiro', 'Arewa Dandi', 'Argungu', 'Augie', 'Bagudo', 'Birnin Kebbi', 'Bunza', 'Dandi', 'Fakai', 'Gwandu', 'Jega', 'Kalgo', 'Koko/Besse', 'Maiyama', 'Ngaski', 'Sakaba', 'Shanga', 'Suru', 'Wasagu/Danko', 'Yauri', 'Zuru'],
    'Kogi': ['Adavi', 'Ajaokuta', 'Ankpa', 'Bassa', 'Dekina', 'Ibaji', 'Idah', 'Igalamela Odolu', 'Ijumu', 'Kabba/Bunu', 'Kogi', 'Lokoja', 'Mopa Muro', 'Ofu', 'Ogori/Magongo', 'Okehi', 'Okene', 'Olamaboro', 'Omala', 'Yagba East', 'Yagba West'],
    'Kwara': ['Asa', 'Baruten', 'Edu', 'Ekiti', 'Ifelodun', 'Ilorin East', 'Ilorin South', 'Ilorin West', 'Irepodun', 'Isin', 'Kaiama', 'Moro', 'Offa', 'Oke Ero', 'Oyun', 'Pategi'],
    'Lagos': ['Agege', 'Ajeromi-Ifelodun', 'Alimosho', 'Amuwo-Odofin', 'Apapa', 'Badagry', 'Epe', 'Eti Osa', 'Ibeju-Lekki', 'Ifako-Ijaiye', 'Ikeja', 'Ikorodu', 'Kosofe', 'Lagos Island', 'Lagos Mainland', 'Mushin', 'Ojo', 'Oshodi-Isolo', 'Shomolu', 'Surulere'],
    'Nasarawa': ['Akwanga', 'Awe', 'Doma', 'Karu', 'Keana', 'Keffi', 'Kokona', 'Lafia', 'Nasarawa', 'Nasarawa Egon', 'Obi', 'Toto', 'Wamba'],
    'Niger': ['Agaie', 'Agwara', 'Bida', 'Borgu', 'Bosso', 'Chanchaga', 'Edati', 'Gbako', 'Gurara', 'Katcha', 'Kontagora', 'Lapai', 'Lavun', 'Magama', 'Mariga', 'Mashegu', 'Mokwa', 'Moya', 'Paikoro', 'Rafi', 'Rijau', 'Shiroro', 'Suleja', 'Tafa', 'Wushishi'],
    'Ogun': ['Abeokuta North', 'Abeokuta South', 'Ado-Odo/Ota', 'Egbado North', 'Egbado South', 'Ewekoro', 'Ifo', 'Ijebu East', 'Ijebu North', 'Ijebu North East', 'Ijebu Ode', 'Ikenne', 'Imeko Afon', 'Ipokia', 'Obafemi Owode', 'Odeda', 'Odogbolu', 'Ogun Waterside', 'Remo North', 'Shagamu'],
    'Ondo': ['Akoko North-East', 'Akoko North-West', 'Akoko South-West', 'Akoko South-East', 'Akure North', 'Akure South', 'Ese Odo', 'Idanre', 'Ifedore', 'Ilaje', 'Ile Oluji/Okeigbo', 'Irele', 'Odigbo', 'Okitipupa', 'Ondo East', 'Ondo West', 'Ose', 'Owo'],
    'Osun': ['Atakunmosa East', 'Atakunmosa West', 'Aiyedaade', 'Aiyedire', 'Boluwaduro', 'Boripe', 'Ede North', 'Ede South', 'Ife Central', 'Ife East', 'Ife North', 'Ife South', 'Egbedore', 'Ejigbo', 'Ifedayo', 'Ifelodun', 'Ila', 'Ilesa East', 'Ilesa West', 'Irepodun', 'Irewole', 'Isokan', 'Iwo', 'Obokun', 'Odo Otin', 'Ola Oluwa', 'Olorunda', 'Oriade', 'Orolu', 'Osogbo'],
    'Oyo': ['Afijio', 'Akinyele', 'Atiba', 'Atisbo', 'Egbeda', 'Ibadan North', 'Ibadan North-East', 'Ibadan North-West', 'Ibadan South-East', 'Ibadan South-West', 'Ibarapa Central', 'Ibarapa East', 'Ibarapa North', 'Ido', 'Irepo', 'Iseyin', 'Itesiwaju', 'Iwajowa', 'Kajola', 'Lagelu', 'Ogbomosho North', 'Ogbomosho South', 'Ogo Oluwa', 'Olorunsogo', 'Oluyole', 'Ona Ara', 'Orelope', 'Ori Ire', 'Oyo East', 'Oyo West', 'Saki East', 'Saki West', 'Surulere'],
    'Plateau': ['Barkin Ladi', 'Bassa', 'Jos East', 'Jos North', 'Jos South', 'Kanam', 'Kanke', 'Langtang North', 'Langtang South', 'Mangu', 'Mikang', 'Pankshin', 'Qua\'an Pan', 'Riyom', 'Shendam', 'Wase'],
    'Rivers': ['Abua/Odual', 'Ahoada East', 'Ahoada West', 'Akuku-Toru', 'Andoni', 'Asari-Toru', 'Bonny', 'Degema', 'Eleme', 'Emohua', 'Etche', 'Gokana', 'Ikwerre', 'Khana', 'Obio/Akpor', 'Ogba/Egbema/Ndoni', 'Ogu/Bolo', 'Okrika', 'Omuma', 'Opobo/Nkoro', 'Oyigbo', 'Port Harcourt', 'Tai'],
    'Sokoto': ['Binji', 'Bodinga', 'Dange Shuni', 'Gada', 'Goronyo', 'Gudu', 'Gwadabawa', 'Illela', 'Isa', 'Kebbe', 'Kware', 'Rabah', 'Sabon Birni', 'Shagari', 'Silame', 'Sokoto North', 'Sokoto South', 'Tambuwal', 'Tangaza', 'Tureta', 'Wamako', 'Wurno', 'Yabo'],
    'Taraba': ['Ardo Kola', 'Bali', 'Donga', 'Gashaka', 'Gassol', 'Ibi', 'Jalingo', 'Karim Lamido', 'Kumi', 'Lau', 'Sardauna', 'Takum', 'Ussa', 'Wukari', 'Yorro', 'Zing'],
    'Yobe': ['Bade', 'Bursari', 'Damaturu', 'Fika', 'Fune', 'Geidam', 'Gujba', 'Gulani', 'Jakusko', 'Karasuwa', 'Machina', 'Nangere', 'Nguru', 'Potiskum', 'Tarmuwa', 'Yunusari', 'Yusufari'],
    'Zamfara': ['Anka', 'Bakura', 'Birnin Magaji/Kiyaw', 'Bukkuyum', 'Bungudu', 'Gummi', 'Gusau', 'Kaura Namoda', 'Maradun', 'Maru', 'Shinkafi', 'Talata Mafara', 'Chafe', 'Zurmi']
  };
  const specializations = ['Screen Repair', 'Battery Replacement', 'Water Damage', 'Software Issues', 'Charging Port', 'Camera Repair'];

  const handleFileChange = (e, fieldName, previewName) => {
    const file = e.target.files[0];
    const maxSize = fieldName === 'certifications' ? 2097152 : 1048576;
    if (file && file.size > maxSize) {
      setErrors({ ...errors, [fieldName]: `File size must be less than ${maxSize === 2097152 ? '2MB' : '1MB'}` });
      return;
    }
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, [fieldName]: file, [previewName]: reader.result });
      };
      reader.readAsDataURL(file);
    }
    setErrors({ ...errors, [fieldName]: '' });
  };

  const validateNIN = (nin) => {
    if (!/^\d{11}$/.test(nin)) {
      setErrors({ ...errors, nin: 'NIN must be exactly 11 digits' });
      return false;
    }
    setErrors({ ...errors, nin: '' });
    return true;
  };

  const validatePhone = (phone) => {
    if (!/^0[789]\d{9}$/.test(phone)) {
      setErrors({ ...errors, phone: 'Enter valid Nigerian phone number (e.g., 08012345678)' });
      return false;
    }
    setErrors({ ...errors, phone: '' });
    return true;
  };

  const handleNext = () => {
    if (currentStep === 1 && !formData.facePhoto) {
      setErrors({ ...errors, facePhoto: 'Please upload your photo' });
      return;
    }
    if (currentStep === 2 && !validateNIN(formData.nin)) return;
    if (currentStep === 3 && !validatePhone(formData.phone)) return;
    if (currentStep === 4) {
      if (!formData.address || !formData.state || !formData.lga) {
        setErrors({ ...errors, address: 'Please complete all address fields' });
        return;
      }
    }
    if (currentStep === 5) {
      if (!formData.nextOfKinName || !formData.nextOfKinPhone || !formData.nextOfKinRelationship) {
        setErrors({ ...errors, nextOfKin: 'Please complete all next of kin details' });
        return;
      }
    }
    if (currentStep === 6) {
      if (!formData.yearsExperience || formData.specialization.length === 0) {
        setErrors({ ...errors, professional: 'Please select experience and at least one specialization' });
        return;
      }
    }
    
    if (currentStep < 6) {
      setCurrentStep(currentStep + 1);
    } else {
      handleSubmit();
    }
  };

  const handleSubmit = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      localStorage.setItem('engineerVerificationStatus', 'pending');
      router.push('/engineer/dashboard');
    }, 2000);
  };

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } 
      });
      setStream(mediaStream);
      setShowCamera(true);
    } catch (error) {
      console.error('Camera error:', error);
      setErrors({ ...errors, facePhoto: 'Camera access denied' });
    }
  };

  useEffect(() => {
    if (showCamera && stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [showCamera, stream]);

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      const file = new File([blob], 'live-photo.jpg', { type: 'image/jpeg' });
      setFormData({ ...formData, facePhoto: file, facePhotoPreview: canvas.toDataURL() });
      stopCamera();
    });
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setShowCamera(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 pt-20 pb-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">ENGINEER VERIFICATION</h1>
          <p className="text-gray-600">Complete all steps to start accepting repair jobs</p>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center flex-1">
                <div className={`flex flex-col items-center ${index < steps.length - 1 ? 'flex-1' : ''}`}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold mb-2 ${
                    currentStep > step.id ? 'bg-green-500 text-white' :
                    currentStep === step.id ? 'bg-blue-600 text-white' :
                    'bg-gray-300 text-gray-600'
                  }`}>
                    {currentStep > step.id ? <CheckCircle size={18} /> : step.id}
                  </div>
                  <span className="text-xs text-center hidden md:block">{step.title}</span>
                </div>
                {index < steps.length - 1 && (
                  <div className={`h-1 flex-1 mx-2 ${currentStep > step.id ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Form Card */}
        <div className="bg-white rounded-xl shadow-sm p-6 md:p-8">
          
          {/* Step 1: Face Verification */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div className="text-center mb-6">
                <UserCircle className="w-16 h-16 mx-auto mb-3 text-blue-600" />
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Face Verification</h2>
                <p className="text-gray-600">Take a live photo for identity verification</p>
                <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center gap-2">
                  <Lock size={16} className="text-blue-600 flex-shrink-0" />
                  <p className="text-sm text-blue-800">Your photo is encrypted and used only for verification purposes</p>
                </div>
              </div>

              {!showCamera ? (
                <div>
                  {formData.facePhotoPreview ? (
                    <div className="text-center">
                      <img src={formData.facePhotoPreview} alt="Preview" className="w-48 h-48 object-cover rounded-lg mx-auto mb-4" />
                      <button
                        onClick={startCamera}
                        className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition"
                      >
                        Retake Photo
                      </button>
                    </div>
                  ) : (
                    <div className="text-center">
                      <Camera className="w-24 h-24 mx-auto text-gray-400 mb-4" />
                      <button
                        onClick={startCamera}
                        className="bg-blue-600 text-white px-8 py-4 rounded-lg font-semibold hover:bg-blue-700 transition text-lg"
                      >
                        Open Camera
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="relative bg-black rounded-lg overflow-hidden">
                    <video ref={videoRef} autoPlay playsInline className="w-full" />
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={capturePhoto}
                      className="flex-1 bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition"
                    >
                      Capture Photo
                    </button>
                    <button
                      onClick={stopCamera}
                      className="flex-1 bg-gray-600 text-white py-3 rounded-lg font-semibold hover:bg-gray-700 transition"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              {errors.facePhoto && <p className="text-red-500 text-sm text-center">{errors.facePhoto}</p>}

              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-center gap-2">
                <Lightbulb size={16} className="text-yellow-600 flex-shrink-0" />
                <p className="text-sm text-yellow-800">Tips: Use good lighting, face the camera directly, remove sunglasses</p>
              </div>
            </div>
          )}

          {/* Step 2: NIN Verification */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div className="text-center mb-6">
                <CreditCard className="w-16 h-16 mx-auto mb-3 text-blue-600" />
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Identity Verification</h2>
                <p className="text-gray-600">Choose your preferred Identity type</p>
                <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center gap-2">
                  <Lock size={16} className="text-blue-600 flex-shrink-0" />
                  <p className="text-sm text-blue-800">Your Identity will be verified securely and never shared publicly</p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Identity Card Type</label>
                <select
                  value={formData.identityCardType}
                  onChange={(e) => setFormData({ ...formData, identityCardType: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4"
                >
                  <option value="">Select Identity Card Type</option>
                  <option value="NIN">NIN (National Identity Number)</option>
                  <option value="PVC">PVC (Voter's Card)</option>
                  <option value="PASSPORT">International Passport</option>
                  <option value="DRIVER_LICENSE">Driver's License</option>
                </select>

                {formData.identityCardType === 'NIN' && (
                  <div className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-2">NIN Front</label>
                        <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-500 transition">
                          <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'ninFront', 'ninFrontPreview')} className="hidden" id="ninFront" />
                          <label htmlFor="ninFront" className="cursor-pointer">
                            {formData.ninFrontPreview ? <img src={formData.ninFrontPreview} alt="NIN Front" className="w-full h-32 object-cover rounded mb-2" /> : <div><Camera className="w-8 h-8 mx-auto text-gray-400 mb-1" /><p className="text-xs text-gray-600">Upload Front (Max 1MB)</p></div>}
                          </label>
                        </div>
                        {errors.ninFront && <p className="text-red-500 text-xs mt-1">{errors.ninFront}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-2">NIN Back</label>
                        <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-500 transition">
                          <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'ninBack', 'ninBackPreview')} className="hidden" id="ninBack" />
                          <label htmlFor="ninBack" className="cursor-pointer">
                            {formData.ninBackPreview ? <img src={formData.ninBackPreview} alt="NIN Back" className="w-full h-32 object-cover rounded mb-2" /> : <div><Camera className="w-8 h-8 mx-auto text-gray-400 mb-1" /><p className="text-xs text-gray-600">Upload Back (Max 1MB)</p></div>}
                          </label>
                        </div>
                        {errors.ninBack && <p className="text-red-500 text-xs mt-1">{errors.ninBack}</p>}
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">NIN Number</label>
                      <input type="text" maxLength="11" value={formData.nin} onChange={(e) => setFormData({ ...formData, nin: e.target.value.replace(/\D/g, '') })} placeholder="12345678901" className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                )}

                {formData.identityCardType === 'PVC' && (
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-2">PVC Front</label>
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-500 transition">
                        <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'pvcFront', 'pvcFrontPreview')} className="hidden" id="pvcFront" />
                        <label htmlFor="pvcFront" className="cursor-pointer">
                          {formData.pvcFrontPreview ? <img src={formData.pvcFrontPreview} alt="PVC Front" className="w-full h-32 object-cover rounded mb-2" /> : <div><Camera className="w-8 h-8 mx-auto text-gray-400 mb-1" /><p className="text-xs text-gray-600">Upload Front (Max 1MB)</p></div>}
                        </label>
                      </div>
                      {errors.pvcFront && <p className="text-red-500 text-xs mt-1">{errors.pvcFront}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-2">PVC Back</label>
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-500 transition">
                        <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'pvcBack', 'pvcBackPreview')} className="hidden" id="pvcBack" />
                        <label htmlFor="pvcBack" className="cursor-pointer">
                          {formData.pvcBackPreview ? <img src={formData.pvcBackPreview} alt="PVC Back" className="w-full h-32 object-cover rounded mb-2" /> : <div><Camera className="w-8 h-8 mx-auto text-gray-400 mb-1" /><p className="text-xs text-gray-600">Upload Back (Max 1MB)</p></div>}
                        </label>
                      </div>
                      {errors.pvcBack && <p className="text-red-500 text-xs mt-1">{errors.pvcBack}</p>}
                    </div>
                  </div>
                )}

                {formData.identityCardType === 'PASSPORT' && (
                  <div className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-2">Passport Photo Page</label>
                        <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-500 transition">
                          <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'passportFront', 'passportFrontPreview')} className="hidden" id="passportFront" />
                          <label htmlFor="passportFront" className="cursor-pointer">
                            {formData.passportFrontPreview ? <img src={formData.passportFrontPreview} alt="Passport" className="w-full h-32 object-cover rounded mb-2" /> : <div><Camera className="w-8 h-8 mx-auto text-gray-400 mb-1" /><p className="text-xs text-gray-600">Upload Photo Page (Max 1MB)</p></div>}
                          </label>
                        </div>
                        {errors.passportFront && <p className="text-red-500 text-xs mt-1">{errors.passportFront}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-2">Passport Back Page</label>
                        <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-500 transition">
                          <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'passportBack', 'passportBackPreview')} className="hidden" id="passportBack" />
                          <label htmlFor="passportBack" className="cursor-pointer">
                            {formData.passportBackPreview ? <img src={formData.passportBackPreview} alt="Passport Back" className="w-full h-32 object-cover rounded mb-2" /> : <div><Camera className="w-8 h-8 mx-auto text-gray-400 mb-1" /><p className="text-xs text-gray-600">Upload Back Page (Max 1MB)</p></div>}
                          </label>
                        </div>
                        {errors.passportBack && <p className="text-red-500 text-xs mt-1">{errors.passportBack}</p>}
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Passport Number</label>
                      <input type="text" value={formData.passportNumber} onChange={(e) => setFormData({ ...formData, passportNumber: e.target.value.toUpperCase() })} placeholder="A12345678" className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                )}

                {formData.identityCardType === 'DRIVER_LICENSE' && (
                  <div className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-2">Driver's License Front</label>
                        <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-500 transition">
                          <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'driverLicenseFront', 'driverLicenseFrontPreview')} className="hidden" id="driverLicenseFront" />
                          <label htmlFor="driverLicenseFront" className="cursor-pointer">
                            {formData.driverLicenseFrontPreview ? <img src={formData.driverLicenseFrontPreview} alt="License Front" className="w-full h-32 object-cover rounded mb-2" /> : <div><Camera className="w-8 h-8 mx-auto text-gray-400 mb-1" /><p className="text-xs text-gray-600">Upload Front (Max 1MB)</p></div>}
                          </label>
                        </div>
                        {errors.driverLicenseFront && <p className="text-red-500 text-xs mt-1">{errors.driverLicenseFront}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-2">Driver's License Back</label>
                        <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-500 transition">
                          <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'driverLicenseBack', 'driverLicenseBackPreview')} className="hidden" id="driverLicenseBack" />
                          <label htmlFor="driverLicenseBack" className="cursor-pointer">
                            {formData.driverLicenseBackPreview ? <img src={formData.driverLicenseBackPreview} alt="License Back" className="w-full h-32 object-cover rounded mb-2" /> : <div><Camera className="w-8 h-8 mx-auto text-gray-400 mb-1" /><p className="text-xs text-gray-600">Upload Back (Max 1MB)</p></div>}
                          </label>
                        </div>
                        {errors.driverLicenseBack && <p className="text-red-500 text-xs mt-1">{errors.driverLicenseBack}</p>}
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Driver's License Number</label>
                      <input type="text" value={formData.driverLicenseNumber} onChange={(e) => setFormData({ ...formData, driverLicenseNumber: e.target.value.toUpperCase() })} placeholder="ABC123456789" className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 flex items-center gap-2">
                <Info size={16} className="text-gray-600 flex-shrink-0" />
                <p className="text-sm text-gray-700">Don't have your NIN? Visit <a href="https://nimc.gov.ng" target="_blank" className="text-blue-600 hover:underline">nimc.gov.ng</a> to retrieve it</p>
              </div>
            </div>
          )}

          {/* Step 3: Phone Verification */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div className="text-center mb-6">
                <Smartphone className="w-16 h-16 mx-auto mb-3 text-blue-600" />
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Phone Verification</h2>
                <p className="text-gray-600">Verify your phone number to receive job notifications</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number *</label>
                <input
                  type="tel"
                  maxLength="11"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '') })}
                  placeholder="08012345678"
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 ${
                    errors.phone ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'
                  }`}
                />
                {errors.phone && <p className="text-red-500 text-sm mt-1">{errors.phone}</p>}
              </div>
            </div>
          )}

          {/* Step 4: Address Verification */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div className="text-center mb-6">
                <MapPin className="w-16 h-16 mx-auto mb-3 text-blue-600" />
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Address Verification</h2>
                <p className="text-gray-600">Provide your business or residential address</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Street Address *</label>
                <textarea
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  rows="3"
                  placeholder="Enter your full home/business address"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">State *</label>
                  <select
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value, lga: '' })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select state</option>
                    {Object.keys(statesAndLGAs).map(state => (
                      <option key={state} value={state}>{state}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">LGA *</label>
                  <select
                    value={formData.lga}
                    onChange={(e) => setFormData({ ...formData, lga: e.target.value })}
                    disabled={!formData.state}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
                  >
                    <option value="">Select LGA</option>
                    {formData.state && statesAndLGAs[formData.state]?.map(lga => (
                      <option key={lga} value={lga}>{lga}</option>
                    ))}
                  </select>
                </div>
              </div>
              {errors.address && <p className="text-red-500 text-sm">{errors.address}</p>}

              <div className="w-full h-64 bg-gray-200 rounded-lg overflow-hidden">
                <iframe
                  width="100%"
                  height="100%"
                  frameBorder="0"
                  style={{ border: 0 }}
                  src={`https://www.google.com/maps/embed/v1/place?key=AIzaSyBFw0Qbyq9zTFTd-tUY6dZWTgaQzuU17R8&q=${encodeURIComponent(formData.address + ' ' + formData.lga + ' ' + formData.state + ' Nigeria')}`}
                  allowFullScreen
                />
              </div>
            </div>
          )}

          {/* Step 5: Next of Kin */}
          {currentStep === 5 && (
            <div className="space-y-6">
              <div className="text-center mb-6">
                <Users className="w-16 h-16 mx-auto mb-3 text-blue-600" />
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Next of Kin</h2>
                <p className="text-gray-600">Emergency contact for accountability and safety</p>
                <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center gap-2">
                  <Lock size={16} className="text-blue-600 flex-shrink-0" />
                  <p className="text-sm text-blue-800">This information is kept confidential and used only in emergencies</p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Full Name *</label>
                <input
                  type="text"
                  value={formData.nextOfKinName}
                  onChange={(e) => setFormData({ ...formData, nextOfKinName: e.target.value })}
                  placeholder="Enter next of kin name"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number *</label>
                <input
                  type="tel"
                  maxLength="11"
                  value={formData.nextOfKinPhone}
                  onChange={(e) => setFormData({ ...formData, nextOfKinPhone: e.target.value.replace(/\D/g, '') })}
                  placeholder="08012345678"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Relationship *</label>
                <select
                  value={formData.nextOfKinRelationship}
                  onChange={(e) => setFormData({ ...formData, nextOfKinRelationship: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select relationship</option>
                  <option value="Parent">Parent</option>
                  <option value="Sibling">Sibling</option>
                  <option value="Spouse">Spouse</option>
                  <option value="Friend">Friend</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              {errors.nextOfKin && <p className="text-red-500 text-sm">{errors.nextOfKin}</p>}
            </div>
          )}

          {/* Step 6: Professional Details */}
          {currentStep === 6 && (
            <div className="space-y-6">
              <div className="text-center mb-6">
                <Wrench className="w-16 h-16 mx-auto mb-3 text-blue-600" />
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Professional Details</h2>
                <p className="text-gray-600">Tell us about your repair expertise</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Years of Experience *</label>
                <select
                  value={formData.yearsExperience}
                  onChange={(e) => setFormData({ ...formData, yearsExperience: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select experience</option>
                  <option value="0-1">Less than 1 year</option>
                  <option value="1-3">1-3 years</option>
                  <option value="3-5">3-5 years</option>
                  <option value="5+">5+ years</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">Specializations * (Select at least one)</label>
                <div className="grid grid-cols-2 gap-3">
                  {specializations.map(spec => (
                    <label key={spec} className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.specialization.includes(spec)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({ ...formData, specialization: [...formData.specialization, spec] });
                          } else {
                            setFormData({ ...formData, specialization: formData.specialization.filter(s => s !== spec) });
                          }
                        }}
                        className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">{spec}</span>
                    </label>
                  ))}
                </div>
              </div>
              {errors.professional && <p className="text-red-500 text-sm">{errors.professional}</p>}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Certifications (Optional)</label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.png"
                  onChange={(e) => setFormData({ ...formData, certifications: Array.from(e.target.files) })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-sm text-gray-500 mt-1">Upload certificates, training documents (PDF, JPG, PNG - Max 2MB each)</p>
              </div>

              <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-2">
                <CheckCircle size={16} className="text-green-600 flex-shrink-0" />
                <p className="text-sm text-green-800">Almost done! Review and submit your verification</p>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex gap-4 mt-8">
            {currentStep > 1 && (
              <button
                onClick={() => setCurrentStep(currentStep - 1)}
                className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-lg font-semibold hover:bg-gray-300 transition"
              >
                Back
              </button>
            )}
            <button
              onClick={handleNext}
              disabled={isSubmitting}
              className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition disabled:opacity-50"
            >
              {isSubmitting ? 'Submitting...' : currentStep === 6 ? 'Submit Verification' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
