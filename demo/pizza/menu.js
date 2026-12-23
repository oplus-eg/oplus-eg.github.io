// ملف بيانات المطعم: ده الملف الوحيد اللي بيتغير من عميل للتاني.
// الأسعار بالجنيه. الأيام: 0 الأحد، 1 الاثنين، 2 الثلاثاء، 3 الأربعاء، 4 الخميس، 5 الجمعة، 6 السبت.
const SHOP = {
  name: 'بيتزا الريحان',
  slug: 'pizza-elrayhan',          // اسم المحل في قاعدة بيانات OPlus Orders
  whatsapp: '201055773040',        // رقم الواتساب اللي بيستقبل الطلبات، بكود الدولة ومن غير +
  phone: '010 5577 3040',
  demo: true,                      // true بتظهر سطر "موقع تجريبي" وبتحط كلمة تجربة في الرسالة
  open: '12:00', close: '02:00',   // بتوقيت القاهرة، والقفل ممكن يعدي نص الليل
  minDelivery: 100,
  zones: [
    { id: 'near', name: 'حوالين المطعم', fee: 15 },
    { id: 'mid', name: 'وسط المدينة', fee: 20 },
    { id: 'far', name: 'أطراف المدينة', fee: 30 }
  ],
  pay: ['كاش', 'فودافون كاش', 'إنستاباي']
};

const SIZES = ['صغير', 'وسط', 'كبير'];

const EXTRAS = [
  { id: 'cheese', name: 'جبنة إضافية', price: 20 },
  { id: 'ranch', name: 'صوص رانش', price: 10 },
  { id: 'jalapeno', name: 'هالبينو', price: 10 },
  { id: 'bread', name: 'عيش زيادة', price: 5 }
];

// price رقم واحد، أو 3 أسعار بترتيب الأحجام. off: true معناها الصنف خلصان النهارده.
const MENU = [
  { id: 'pizza', name: 'البيتزا', extras: ['cheese', 'ranch', 'jalapeno'], items: [
    { id: 'marg', name: 'بيتزا مارجريتا', about: 'صوص طماطم وموتزاريلا وريحان', price: [85, 120, 155], top: ['basil'] },
    { id: 'saus', name: 'بيتزا سجق شرقي', about: 'سجق شرقي وفلفل أخضر', price: [95, 135, 170], top: ['sausage', 'pepper'] },
    { id: 'bbq', name: 'بيتزا فراخ باربكيو', about: 'فراخ وصوص باربكيو وزيتون', price: [105, 145, 185], top: ['chicken', 'olive'] },
    { id: 'veg', name: 'بيتزا خضار', about: 'فلفل وزيتون وطماطم وريحان', price: [80, 110, 140], top: ['pepper', 'olive', 'basil'] },
    { id: 'sea', name: 'بيتزا سي فود', about: 'جمبري وزيتون وفلفل', price: [140, 190, 240], top: ['shrimp', 'olive'] },
    { id: 'pep', name: 'بيتزا بيبروني', about: 'بيبروني وموتزاريلا زيادة', price: [100, 140, 180], top: ['pepperoni'] }
  ] },
  { id: 'burger', name: 'البرجر والساندوتشات', extras: ['cheese', 'ranch', 'jalapeno', 'bread'], items: [
    { id: 'dbl', name: 'برجر دبل تشيز', about: 'قطعتين لحمة وجبنة شيدر', price: 175 },
    { id: 'crispy', name: 'تشيكن كرسبي', about: 'صدر فراخ مقرمش وخس وصوص', price: 130 },
    { id: 'classic', name: 'برجر كلاسيك', about: 'لحمة وخس وطماطم', price: 120 }
  ] },
  { id: 'pasta', name: 'المكرونة', extras: ['cheese'], items: [
    { id: 'alfredo', name: 'مكرونة ألفريدو فراخ', about: 'صوص أبيض ومشروم', price: 115 },
    { id: 'red', name: 'مكرونة بولونيز', about: 'صوص أحمر ولحمة مفرومة', price: 100 },
    { id: 'neg', name: 'نجرسكو', about: 'مكرونة في الفرن بالجبنة', price: 125 }
  ] },
  { id: 'sides', name: 'المقبلات', extras: ['ranch'], items: [
    { id: 'fries', name: 'بطاطس محمرة', about: 'طبق كبير', price: 45 },
    { id: 'garlic', name: 'عيش بالتوم والجبنة', about: '6 قطع', price: 55 },
    { id: 'salad', name: 'سلطة سيزر', about: 'خس وفراخ وجبنة', price: 80, off: true }
  ] },
  { id: 'drinks', name: 'المشروبات', extras: [], items: [
    { id: 'cola', name: 'كوكاكولا', about: 'علبة', price: 25 },
    { id: 'lemon', name: 'ليمون بالنعناع', about: 'كوباية كبيرة', price: 40 },
    { id: 'water', name: 'مياه', about: 'إزازة صغيرة', price: 10 }
  ] }
];

// العروض بتظهر وتختفي لوحدها حسب اليوم. ممكن تضيف from و to بصيغة '2026-12-31'.
//   size:    حجم pay بيتدفع فيه سعر حجم as (0 صغير، 1 وسط، 2 كبير)
//   percent: خصم نسبة على قسم كامل
//   combo:   مجموعة أصناف بسعر واحد
const OFFERS = [
  { id: 'mid4small', type: 'size', days: [0, 2], cat: 'pizza', pay: 1, as: 0,
    name: 'الوسط بسعر الصغير', about: 'أي بيتزا وسط تدفع فيها سعر الصغير.' },
  { id: 'pasta20', type: 'percent', days: [1, 3], cat: 'pasta', percent: 20,
    name: 'المكرونة بخصم 20%', about: 'على كل أصناف المكرونة.' },
  { id: 'family', type: 'combo', days: [4, 5, 6], price: 399,
    name: 'لمّة العيلة', about: 'مارجريتا كبيرة وبيبروني كبيرة وبطاطس و4 كوكاكولا.',
    parts: [['marg', 2, 1], ['pep', 2, 1], ['fries', null, 1], ['cola', null, 4]] }
];
