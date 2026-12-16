const brands = ["Honda", "Yamaha", "Suzuki", "Kawasaki", "BMW Motorrad", "KTM", "Ducati", "Triumph", "Aprilia", "Benelli", "Bajaj", "TVS", "Royal Enfield", "Harley-Davidson", "CFMOTO", "Keeway", "Kymco", "Zontes", "QJMOTOR", "Moto Guzzi"];

const brand = document.getElementById('brand');
brand.innerHTML = '<option value="">اختار الماركة</option>' + brands.map(x => `<option>${x}</option>`).join('');

document.getElementById('brandList').innerHTML = brands.map(x => `<span class="brand">${x}</span>`).join('');

const time = document.getElementById('time');
const date = document.getElementById('date');
const status = document.getElementById('status');

// تعبئة الساعات من 12 ظهراً إلى 12 ليلاً
function buildTimeOptions(bookedTimes = [], isDayFull = false) {
    const previousValue = time.value;
    time.innerHTML = '<option value="">اختار الميعاد</option>';

    for (let h = 12; h <= 24; h++) {
        let t = document.createElement('option');
        const val = (h === 24 ? '00' : String(h).padStart(2, '0')) + ':00';
        const label = h === 12 ? '12:00 ظهراً' : h === 24 ? '12:00 ليلاً' : (h - 12) + ':00 مساءً';

        t.value = val;
        if (isDayFull || bookedTimes.includes(val)) {
            t.disabled = true;
            t.textContent = `${label} (محجوز)`;
        } else {
            t.textContent = label;
        }
        time.appendChild(t);
    }

    if (!isDayFull && previousValue && !bookedTimes.includes(previousValue)) {
        time.value = previousValue;
    }
}

buildTimeOptions();

const now = new Date();
date.min = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

// تحديث المواعيد المتاحة من قاعدة البيانات عند تغيير التاريخ
async function refreshAvailability() {
    if (!date.value) {
        buildTimeOptions();
        return;
    }

    try {
        const res = await fetch(`/api/availability?date=${encodeURIComponent(date.value)}`);
        const info = await res.json();

        buildTimeOptions(info.bookedTimes || [], info.isFull);

        if (info.isFull) {
            status.style.display = 'block';
            status.textContent = 'عذراً، مواعيد هذا اليوم مكتملة (الحد الأقصى 3 حجوزات). اختر يوماً آخر.';
        } else {
            status.style.display = 'none';
            status.textContent = '';
        }
    } catch (err) {
        console.error('خطأ في جلب المواعيد المتاحة:', err);
    }
}

date.addEventListener('change', refreshAvailability);

document.getElementById('bookingForm').addEventListener('submit', async e => {
    e.preventDefault();

    const selectedTimeText = time.options[time.selectedIndex]?.text || time.value;

    const data = {
        name: document.getElementById('customer').value,
        phone: document.getElementById('phone').value,
        brand: brand.value,
        model: document.getElementById('model').value,
        service: document.getElementById('service').value,
        date: date.value,
        time: time.value,
        details: document.getElementById('details').value
    };

    try {
        const response = await fetch('/api/book', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (!response.ok) {
            status.style.display = 'block';
            status.textContent = result.error || 'تعذر إتمام الحجز، حاول مرة أخرى.';
            await refreshAvailability();
            return;
        }

        const prettyDate = new Date(data.date + 'T12:00:00').toLocaleDateString('ar-EG', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });

        const message = `
🏍️ طلب حجز جديد - 58CUSTOMS

👤 اسم العميل: ${data.name}
📞 رقم التليفون: ${data.phone}

🏍️ الماركة: ${data.brand}
🔧 الموديل: ${data.model}

🛠️ الخدمة المطلوبة: ${data.service}

📅 تاريخ الحجز: ${prettyDate}
⏰ ميعاد الحجز: ${selectedTimeText}

📝 تفاصيل إضافية: ${data.details || 'لا يوجد'}
`;

        const whatsappNumber = '201288464527';
        const whatsappURL = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

        status.style.display = 'block';
        status.textContent = 'تم تسجيل الحجز بنجاح، جاري فتح واتساب لإرسال البيانات.';

        window.open(whatsappURL, '_blank');

        e.target.reset();
        buildTimeOptions();
    } catch (err) {
        status.style.display = 'block';
        status.textContent = 'حدث خطأ في الاتصال بالسيرفر.';
    }
});