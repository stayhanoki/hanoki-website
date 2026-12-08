import React, { useState, useEffect } from 'react';

type BookingPackage = 'hourly' | 'overnight' | 'fullday';

interface RoomItem {
  id: string;
  nameVi: string;
  nameEn: string;
  hourlyPrices: { 2: number; 4: number; 6: number };
  extraHourPrice: number;
  overnightPrice: number;
  fulldayPrice: number;
}

interface HolidayRange {
  name: string;
  from: string;
  to: string;
}

interface bookingwidgetProps {
  lang?: 'vi' | 'en';
  availableCount?: number;
  hasPreviousNightBooking?: boolean;
  zaloWhatsappNumber?: string;
  messengerUsername?: string;
  instagramUsername?: string;
  googleScriptUrl?: string;
}

const DEFAULT_ROOMS: RoomItem[] = [
  {
    id: 'ha',
    nameVi: 'Phòng 101',
    nameEn: 'Room 101',
    hourlyPrices: { 2: 285000, 4: 380000, 6: 465000 },
    extraHourPrice: 80000,
    overnightPrice: 950000,
    fulldayPrice: 1400000,
  },
  {
    id: 'no',
    nameVi: 'Phòng 201',
    nameEn: 'Room 201',
    hourlyPrices: { 2: 240000, 4: 320000, 6: 400000 },
    extraHourPrice: 70000,
    overnightPrice: 750000,
    fulldayPrice: 1100000,
  },
  {
    id: 'ki',
    nameVi: 'Phòng 301',
    nameEn: 'Room 301',
    hourlyPrices: { 2: 220000, 4: 290000, 6: 360000 },
    extraHourPrice: 60000,
    overnightPrice: 680000,
    fulldayPrice: 980000,
  },
];

// 👇 HÀM CHÍNH BẮT ĐẦU TỪ ĐÂY
export default function bookingwidget({
  lang = 'vi',
  availableCount = 3,
  hasPreviousNightBooking = false,
  zaloWhatsappNumber = '84365205396',
  messengerUsername = 'hanoki.stay',
  instagramUsername = 'hanoki.stay',
  googleScriptUrl = '',
}: bookingwidgetProps) {
  const [currentLang, setCurrentLang] = useState<'vi' | 'en'>(lang);
  const [rooms, setRooms] = useState<RoomItem[]>(DEFAULT_ROOMS);
  const [holidays, setHolidays] = useState<HolidayRange[]>([]);

  const [bookingType, setBookingType] = useState<BookingPackage>('hourly');
  const [selectedRoom, setSelectedRoom] = useState<string>('ha');
  const [guests, setGuests] = useState<number>(2);
  const [checkIn, setCheckIn] = useState<string>('2026-12-08');
  const [checkInHour, setCheckInHour] = useState<string>(hasPreviousNightBooking ? '14:00' : '10:00');
  const [hourlyDuration, setHourlyDuration] = useState<number>(2);
  const [nights, setNights] = useState<number>(1);

  const [guestName, setGuestName] = useState<string>('');
  const [contactPhone, setContactPhone] = useState<string>('');
  const [guestIg, setGuestIg] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [showNote, setShowNote] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!googleScriptUrl) return;
    fetch(googleScriptUrl)
      .then((res) => res.json())
      .then((data) => {
        if (data.rooms && data.rooms.length > 0) setRooms(data.rooms);
        if (data.holidays) setHolidays(data.holidays);
      })
      .catch((err) => console.error('Lỗi tải bảng giá:', err));
  }, [googleScriptUrl]);

  const isVi = currentLang === 'vi';
  const currentRoom = rooms.find((r) => r.id === selectedRoom) || rooms[0];

  const isHolidayDate = (dateStr: string): boolean => {
    const [, month, day] = dateStr.split('-');
    const mmdd = `${month}-${day}`;
    const fixedHolidays = ['03-08', '09-02', '10-20', '12-24', '12-25'];
    if (fixedHolidays.includes(mmdd)) return true;

    const defaultLunarHolidays: HolidayRange[] = [
      { name: 'Tết Âm Lịch 2027', from: '2027-02-05', to: '2027-02-11' },
      { name: 'Tết Âm Lịch 2028', from: '2028-01-25', to: '2028-01-31' },
    ];
    const allLunarRanges = holidays.length > 0 ? holidays : defaultLunarHolidays;
    return allLunarRanges.some((h) => dateStr >= h.from && dateStr <= h.to);
  };

  const isWeekendDate = (dateStr: string): boolean => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dayOfWeek = new Date(y, m - 1, d).getDay();
    return dayOfWeek === 5 || dayOfWeek === 6 || dayOfWeek === 0;
  };

  const addDaysToDate = (dateStr: string, daysToAdd: number): string => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, m - 1, d + daysToAdd);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate()
    ).padStart(2, '0')}`;
  };

  const getHourlyPriceWithSurcharge = (hours: number): number => {
    let base = 0;
    if (hours === 2) base = currentRoom.hourlyPrices[2];
    else if (hours === 3) base = currentRoom.hourlyPrices[2] + currentRoom.extraHourPrice;
    else if (hours === 4) base = currentRoom.hourlyPrices[4];
    else if (hours === 5) base = currentRoom.hourlyPrices[4] + currentRoom.extraHourPrice;
    else if (hours === 6) base = currentRoom.hourlyPrices[6];
    else base = currentRoom.hourlyPrices[6] + (hours - 6) * currentRoom.extraHourPrice;

    if (isHolidayDate(checkIn)) return base + 100000;
    if (isWeekendDate(checkIn)) return hours >= 6 ? base + 100000 : base + 70000;
    return base;
  };

  let totalPrice = 0;
  let surchargeNote = '';

  if (bookingType === 'hourly') {
    totalPrice = getHourlyPriceWithSurcharge(hourlyDuration);
    if (isHolidayDate(checkIn)) surchargeNote = isVi ? '(Đã gồm phụ thu ngày lễ)' : '(Holiday rate applied)';
    else if (isWeekendDate(checkIn)) surchargeNote = isVi ? '(Đã gồm phụ thu cuối tuần)' : '(Weekend rate applied)';
  } else if (bookingType === 'overnight') {
    const base = currentRoom.overnightPrice;
    if (isHolidayDate(checkIn)) {
      totalPrice = base + 200000;
      surchargeNote = isVi ? '(Đã gồm phụ thu ngày lễ)' : '(Holiday rate applied)';
    } else if (isWeekendDate(checkIn)) {
      totalPrice = base + 100000;
      surchargeNote = isVi ? '(Đã gồm phụ thu cuối tuần)' : '(Weekend rate applied)';
    } else {
      totalPrice = base;
    }
  } else {
    let hasSurcharge = false;
    for (let i = 0; i < nights; i++) {
      const currentDate = addDaysToDate(checkIn, i);
      const base = currentRoom.fulldayPrice;
      if (isHolidayDate(currentDate)) {
        totalPrice += base + 200000;
        hasSurcharge = true;
      } else if (isWeekendDate(currentDate)) {
        totalPrice += base + 100000;
        hasSurcharge = true;
      } else {
        totalPrice += base;
      }
    }
    if (hasSurcharge) {
      surchargeNote = isVi ? '(Đã tính phụ thu cuối tuần/lễ)' : '(Weekend/holiday rate applied)';
    }
  }

  const depositAmount = totalPrice < 1000000 ? totalPrice : Math.round(totalPrice * 0.5);

  const calculateCheckOutTime = (startTime: string, hoursToAdd: number): string => {
    const [h, m] = startTime.split(':').map(Number);
    const endHour = (h + hoursToAdd) % 24;
    return `${String(endHour).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };
  const checkOutHour = calculateCheckOutTime(checkInHour, hourlyDuration);

  const allTimeSlots = [
    '10:00', '11:00', '12:00', '13:00',
    '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'
  ];
  const availableTimeSlots = hasPreviousNightBooking
    ? allTimeSlots.filter((slot) => Number(slot.split(':')[0]) >= 14)
    : allTimeSlots;

  const buildMessage = (): string => {
    const roomName = isVi ? currentRoom.nameVi : currentRoom.nameEn;

    if (isVi) {
      let timeDetail = '';
      if (bookingType === 'hourly') {
        timeDetail = `Theo giờ (${hourlyDuration} giờ: ${checkInHour} → ${checkOutHour})`;
      } else if (bookingType === 'overnight') {
        timeDetail = 'Qua đêm (20:00 - 09:00)';
      } else {
        timeDetail = `Cả ngày (${nights} ngày: 14:00 - 12:00)`;
      }

      return `Chào HANOKI, mình muốn đặt phòng:\n- Gói thuê: ${timeDetail}\n- Phòng: ${roomName} (${guests} khách)\n- Ngày nhận: ${checkIn}\n- Giá tạm tính: ${totalPrice.toLocaleString('vi-VN')}đ ${surchargeNote} (${
        totalPrice < 1000000
          ? 'Thanh toán 100%'
          : `Cọc 50%: ${depositAmount.toLocaleString('vi-VN')}đ`
      })\n- Zalo: ${contactPhone}${guestName ? ` | Tên: ${guestName}` : ''}${
        guestIg ? ` | IG: @${guestIg.replace('@', '')}` : ''
      }${note ? `\n- Ghi chú: ${note}` : ''}`;
    }

    let timeDetailEn = '';
    if (bookingType === 'hourly') {
      timeDetailEn = `Hourly (${hourlyDuration} hours: ${checkInHour} → ${checkOutHour})`;
    } else if (bookingType === 'overnight') {
      timeDetailEn = 'Overnight (20:00 - 09:00)';
    } else {
      timeDetailEn = `Full Day (${nights} night(s): 14:00 - 12:00)`;
    }

    return `Hi HANOKI, I would like to book a room:\n- Package: ${timeDetailEn}\n- Room: ${roomName} (${guests} guests)\n- Check-in Date: ${checkIn}\n- Estimated Total: ${totalPrice.toLocaleString('en-US')} VND ${surchargeNote} (${
      totalPrice < 1000000
        ? '100% payment'
        : `50% deposit: ${depositAmount.toLocaleString('en-US')} VND`
    })\n- WhatsApp: ${contactPhone}${guestName ? ` | Name: ${guestName}` : ''}${
      guestIg ? ` | IG: @${guestIg.replace('@', '')}` : ''
    }${note ? `\n- Note: ${note}` : ''}`;
  };

  const handleBookingClick = async (channel: 'zalo' | 'whatsapp' | 'messenger' | 'instagram') => {
    if (!contactPhone.trim() || contactPhone.trim().length < 8) {
      setError(
        isVi
          ? 'Vui lòng nhập số Zalo để HANOKI giữ phòng cho bạn.'
          : 'Please enter your WhatsApp number to hold the room.'
      );
      return;
    }
    setError('');

    const messageText = buildMessage();

    if (googleScriptUrl) {
      try {
        await fetch(googleScriptUrl, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            channel,
            room: isVi ? currentRoom.nameVi : currentRoom.nameEn,
            bookingType,
            guests,
            checkIn,
            nights: bookingType === 'fullday' ? nights : 1,
            totalPrice,
            depositAmount,
            contactPhone,
            guestName,
            guestIg,
            note,
            messageText,
}),
});
} catch (e) {
console.error('Lỗi gửi đơn:', e);
}
}
const win = window as unknown as { gtag?: (...args: unknown[]) => void };
if (typeof window !== 'undefined' && win.gtag) {
win.gtag('event', 'conversion', {
send_to: 'AW-XXXXXXXXX/YYYYYYYYYYY',
value: totalPrice,
currency: 'VND',
});
}
const encodedMsg = encodeURIComponent(messageText);
if (channel === 'zalo') {
window.open(https://zalo.me{zaloWhatsappNumber}?text=${encodedMsg}, '_blank');
} else if (channel === 'whatsapp') {
window.open(https://wa.me{zaloWhatsappNumber}?text=${encodedMsg}, '_blank');
} else if (channel === 'messenger') {
window.open(https://m.me{messengerUsername}?text=${encodedMsg}, '_blank');
} else if (channel === 'instagram') {
navigator.clipboard?.writeText(messageText);
alert(
isVi
? 'Đã copy thông tin phòng! Bạn chỉ cần Dán (Paste) vào khung chat Instagram của HANOKI.'
: 'Booking details copied! Just Paste into HANOKI Instagram DM.'
);
window.open(https://ig.me{instagramUsername}, '_blank');
}
};
return (



{isVi ? Đặt ${currentRoom.nameVi} : Book ${currentRoom.nameEn}}

<button
type="button"
onClick={() => setCurrentLang(isVi ? 'en' : 'vi')}
className="text-xs px-2.5 py-1 rounded-full border border-[#D4CCC0] text-[#5C554B] hover:bg-[#EFECE6]"
>
{isVi ? 'VIE ⇄ ENG' : 'ENG ⇄ VIE'}

<button
type="button"
onClick={() => setBookingType('hourly')}
className={py-2 px-1 rounded-xl text-xs font-medium transition text-center ${ bookingType === 'hourly' ? 'bg-[#2C3E35] text-[#FAF8F5]' : 'text-[#4A4640]' }}
>
{isVi ? 'Theo giờ' : 'Hourly'}
2h / 4h / 6h
<button
type="button"
onClick={() => setBookingType('overnight')}
className={py-2 px-1 rounded-xl text-xs font-medium transition text-center ${ bookingType === 'overnight' ? 'bg-[#2C3E35] text-[#FAF8F5]' : 'text-[#4A4640]' }}
>
{isVi ? 'Qua đêm' : 'Overnight'}
20h - 9h
<button
type="button"
onClick={() => setBookingType('fullday')}
className={py-2 px-1 rounded-xl text-xs font-medium transition text-center ${ bookingType === 'fullday' ? 'bg-[#2C3E35] text-[#FAF8F5]' : 'text-[#4A4640]' }}
>
{isVi ? 'Cả ngày' : 'Full Day'}
14h - 12h

{isVi ? 'Phòng' : 'Room'}
<select
value={selectedRoom}
onChange={(e) => setSelectedRoom(e.target.value)}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
>
{rooms.map((r) => (

{isVi ? r.nameVi : r.nameEn}

))}


{isVi ? 'Số khách' : 'Guests'}
<select
value={guests}
onChange={(e) => setGuests(Number(e.target.value))}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
>
{[1, 2, 3, 4].map((num) => (

{num} {isVi ? 'khách' : 'guests'}

))}


{isVi ? 'Ngày' : 'Date'}
<input
type="date"
value={checkIn}
onChange={(e) => setCheckIn(e.target.value)}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
/>
{bookingType === 'hourly' ? (
{isVi ? 'Giờ nhận' : 'Check-in Time'}
<select
value={checkInHour}
onChange={(e) => setCheckInHour(e.target.value)}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
>
{availableTimeSlots.map((slot) => (

{slot}

))}


) : (
{isVi ? 'Số ngày' : 'Nights'}
<select
value={nights}
onChange={(e) => setNights(Number(e.target.value))}
disabled={bookingType === 'overnight'}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2.5 text-sm bg-white disabled:bg-[#F2EFE9] disabled:text-[#8C8479] focus:outline-none focus:border-[#2C3E35]"
>
{[1, 2, 3, 4, 5, 6, 7].map((n) => (

{n} {isVi ? 'ngày' : 'night(s)'}

))}


)}
{bookingType === 'hourly' && (

{isVi ? 'Số giờ' : 'Duration'}
{isVi
? Giờ tiếp theo: +${currentRoom.extraHourPrice.toLocaleString('vi-VN')}đ/giờ
: Extra hour: +${currentRoom.extraHourPrice.toLocaleString('en-US')} VND/h}


<select
value={hourlyDuration}
onChange={(e) => setHourlyDuration(Number(e.target.value))}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
>
{[2, 3, 4, 5, 6].map((h) => {
const price = getHourlyPriceWithSurcharge(h);
const extraLabel =
h === 3
? isVi
? ' (2h + 1h tiếp theo)'
: ' (2h + 1 extra h)'
: h === 5
? isVi
? ' (4h + 1h tiếp theo)'
: ' (4h + 1 extra h)'
: '';
return (

{isVi
? ${h} giờ${extraLabel} – ${price.toLocaleString('vi-VN')}đ
: ${h} hours${extraLabel} – ${price.toLocaleString('en-US')} VND}

);
})}


)}
{isVi ? 'Số điện thoại Zalo' : 'WhatsApp Number'} *
<input
type="tel"
placeholder={isVi ? 'Nhập số Zalo của bạn (bắt buộc)' : 'e.g. +84 912 345 678 (required)'}
value={contactPhone}
onChange={(e) => setContactPhone(e.target.value)}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
/>
{isVi ? 'Tên của bạn' : 'Your Name'}
<input
type="text"
placeholder={isVi ? 'Tùy chọn' : 'Optional'}
value={guestName}
onChange={(e) => setGuestName(e.target.value)}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
/>

Instagram
<input
type="text"
placeholder={isVi ? 'Nếu có (@...)' : 'If any (@...)'}
value={guestIg}
onChange={(e) => setGuestIg(e.target.value)}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
/>

<button
type="button"
onClick={() => setShowNote(!showNote)}
className="text-xs font-medium text-[#4A4640] hover:underline"
>
{isVi ? '+ Thêm mã ưu đãi, ghi chú' : '+ Add promo code or note'}

{showNote && (
<input
type="text"
placeholder={isVi ? 'Nhập mã ưu đãi hoặc ghi chú...' : 'Promo code or special request...'}
value={note}
onChange={(e) => setNote(e.target.value)}
className="mt-2 w-full border border-[#DCD5C9] rounded-xl px-3 py-2 text-sm bg-white"
/>
)}
{bookingType === 'hourly' &&
(isVi
? ${checkIn} · Nhận ${checkInHour} → Trả ${checkOutHour} · ${hourlyDuration} giờ
: ${checkIn} · In ${checkInHour} → Out ${checkOutHour} · ${hourlyDuration}h)}
{bookingType === 'overnight' &&
(isVi
? Nhận 20:00 ngày ${checkIn} → Trả 09:00 hôm sau
: Check-in 20:00 on ${checkIn} → Out 09:00)}
{bookingType === 'fullday' &&
(isVi
? Nhận 14:00 ngày ${checkIn} · ${nights} ngày (Trả 12:00)
: Check-in 14:00 on ${checkIn} · ${nights} night(s) (Out 12:00))}
{isVi
? ✓ Còn ${availableCount}/3 phòng trống
: ✓ ${availableCount}/3 rooms available}
{isVi ? 'Giá tạm tính' : 'Estimated Total'}


{isVi
? totalPrice < 1000000
? 'Thanh toán 100% để xác nhận'
: Đặt cọc 50% (${depositAmount.toLocaleString('vi-VN')}đ)
: totalPrice < 1000000
? '100% payment to confirm'
: 50% deposit (${depositAmount.toLocaleString('en-US')} VND)}

{surchargeNote && (

{surchargeNote}

)}


{totalPrice.toLocaleString('vi-VN')}đ


{error && {error}}
{isVi ? (
<button
type="button"
onClick={() => handleBookingClick('zalo')}
className="w-full py-3 rounded-xl bg-[#2C3E35] hover:bg-[#223029] text-[#FAF8F5] font-medium text-sm transition"
>
Đặt qua Zalo

) : (
<button
type="button"
onClick={() => handleBookingClick('whatsapp')}
className="w-full py-3 rounded-xl bg-[#2C3E35] hover:bg-[#223029] text-[#FAF8F5] font-medium text-sm transition"
>
Book via WhatsApp

)}
<button
type="button"
onClick={() => handleBookingClick('messenger')}
className="w-full py-3 rounded-xl bg-[#6B5B4E] hover:bg-[#57493E] text-[#FAF8F5] font-medium text-sm transition"
>
{isVi ? 'Đặt qua Messenger' : 'Book via Messenger'}
<button
type="button"
onClick={() => handleBookingClick('instagram')}
className="w-full py-3 rounded-xl bg-transparent border border-[#2C3E35] text-[#2C3E35] hover:bg-[#EFECE6] font-medium text-sm transition"
>
{isVi ? 'Đặt qua Instagram' : 'Book via Instagram'}



);
}
