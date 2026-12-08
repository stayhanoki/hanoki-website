import React, { useState, useEffect, useMemo } from 'react';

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

interface BusySlot {
  roomId: string;
  start: number;
  end: number;
}

interface HanokiBookingWidgetProps {
  lang?: 'vi' | 'en';
  zaloWhatsappNumber?: string;
  messengerUsername?: string;
  instagramUsername?: string;
  priceScriptUrl?: string;   // Link Sheet 1: Bảng giá & Ngày lễ
  bookingScriptUrl?: string; // Link Sheet 2: Quản lý Booking & Lịch trống
}

const DEFAULT_ROOMS: RoomItem[] = [
  {
    id: 'ha',
    nameVi: 'Phòng Ha',
    nameEn: 'Ha Room',
    hourlyPrices: { 2: 285000, 4: 380000, 6: 465000 },
    extraHourPrice: 80000,
    overnightPrice: 950000,
    fulldayPrice: 1400000,
  },
  {
    id: 'no',
    nameVi: 'Phòng No',
    nameEn: 'No Room',
    hourlyPrices: { 2: 240000, 4: 320000, 6: 400000 },
    extraHourPrice: 70000,
    overnightPrice: 750000,
    fulldayPrice: 1100000,
  },
  {
    id: 'ki',
    nameVi: 'Phòng Ki',
    nameEn: 'Ki Room',
    hourlyPrices: { 2: 220000, 4: 290000, 6: 360000 },
    extraHourPrice: 60000,
    overnightPrice: 680000,
    fulldayPrice: 980000,
  },
];

// 👇 DÁN 2 LINK WEB APP CỦA BẠN VÀO ĐÂY
const DEFAULT_PRICE_SCRIPT_URL = '';
const DEFAULT_BOOKING_SCRIPT_URL = '';

export default function HanokiBookingWidget({
  lang = 'vi',
  zaloWhatsappNumber = '84365205396',
  messengerUsername = 'hanoki.stay',
  instagramUsername = 'hanoki.stay',
  priceScriptUrl = DEFAULT_PRICE_SCRIPT_URL,
  bookingScriptUrl = DEFAULT_BOOKING_SCRIPT_URL,
}: HanokiBookingWidgetProps) {
  const [currentLang, setCurrentLang] = useState<'vi' | 'en'>(lang);
  const [rooms, setRooms] = useState<RoomItem[]>(DEFAULT_ROOMS);
  const [holidays, setHolidays] = useState<HolidayRange[]>([]);
  const [busySlots, setBusySlots] = useState<BusySlot[]>([]);

  const [bookingType, setBookingType] = useState<BookingPackage>('hourly');
  const [selectedRoom, setSelectedRoom] = useState<string>('ha');
  const [guests, setGuests] = useState<number>(2);
  const [checkIn, setCheckIn] = useState<string>(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
      today.getDate()
    ).padStart(2, '0')}`;
  });
  const [checkInHour, setCheckInHour] = useState<string>('10:00');
  const [hourlyDuration, setHourlyDuration] = useState<number>(2);
  const [nights, setNights] = useState<number>(1);

  const [guestName, setGuestName] = useState<string>('');
  const [contactPhone, setContactPhone] = useState<string>('');
  const [guestIg, setGuestIg] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [showNote, setShowNote] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    setCurrentLang(lang);
  }, [lang]);

  // 1. Tải bảng giá & ngày lễ từ Sheet 1
  useEffect(() => {
    if (!priceScriptUrl) return;
    fetch(priceScriptUrl)
      .then((res) => res.json())
      .then((data) => {
        if (data.rooms && data.rooms.length > 0) setRooms(data.rooms);
        if (data.holidays) setHolidays(data.holidays);
      })
      .catch((err) => console.error('Lỗi tải bảng giá:', err));
  }, [priceScriptUrl]);

  // 2. Tải lịch bận (checkin_time_detail -> available_time) từ Sheet 2
  useEffect(() => {
    if (!bookingScriptUrl) return;
    fetch(bookingScriptUrl)
      .then((res) => res.json())
      .then((data) => {
        if (data.busySlots) setBusySlots(data.busySlots);
      })
      .catch((err) => console.error('Lỗi tải lịch trống:', err));
  }, [bookingScriptUrl]);

  const isVi = currentLang === 'vi';
  const currentRoom = rooms.find((r) => r.id === selectedRoom) || rooms[0];

  // Hàm kiểm tra khoảng thời gian [reqStart, reqEndWithClean] có trùng lịch của roomId không
  const isRangeOverlapping = (roomId: string, reqStart: number, reqEndWithClean: number): boolean => {
    return busySlots.some(
      (slot) => slot.roomId === roomId && reqStart < slot.end && reqEndWithClean > slot.start
    );
  };

  // Tính mốc thời gian bắt đầu & kết thúc (gồm +1h dọn phòng) cho một lựa chọn bất kỳ
  const getRequestedTimestamps = (
    pkg: BookingPackage,
    dateStr: string,
    hourStr: string,
    dur: number,
    numNights: number
  ) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (pkg === 'hourly') {
      const [hh, mm] = hourStr.split(':').map(Number);
      const start = new Date(y, m - 1, d, hh, mm, 0).getTime();
      // Cộng thêm dur giờ thuê + 1 giờ dọn phòng
      const endWithClean = start + (dur + 1) * 60 * 60 * 1000;
      return { start, endWithClean };
    }
    if (pkg === 'overnight') {
      const start = new Date(y, m - 1, d, 20, 0, 0).getTime();
      // Hôm sau 09:00 + 1h dọn phòng = 10:00
      const endWithClean = new Date(y, m - 1, d + 1, 10, 0, 0).getTime();
      return { start, endWithClean };
    }
    const start = new Date(y, m - 1, d, 14, 0, 0).getTime();
    // Sau numNights ngày lúc 12:00 + 1h dọn phòng = 13:00
    const endWithClean = new Date(y, m - 1, d + numNights, 13, 0, 0).getTime();
    return { start, endWithClean };
  };

  const allTimeSlots = [
    '10:00', '11:00', '12:00', '13:00',
    '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00',
  ];

  // Kiểm tra từng khung giờ trong ngày xem có bị khóa không
  const slotAvailability = useMemo(() => {
    return allTimeSlots.map((slot) => {
      const { start, endWithClean } = getRequestedTimestamps(
        'hourly',
        checkIn,
        slot,
        hourlyDuration,
        1
      );
      const isBusy = isRangeOverlapping(selectedRoom, start, endWithClean);
      return { slot, isBusy };
    });
  }, [checkIn, hourlyDuration, selectedRoom, busySlots]);

  // Tự động nhảy sang khung giờ trống đầu tiên nếu khung giờ đang chọn bị khóa
  useEffect(() => {
    if (bookingType !== 'hourly') return;
    const currentSlotObj = slotAvailability.find((s) => s.slot === checkInHour);
    if (currentSlotObj?.isBusy) {
      const firstAvailable = slotAvailability.find((s) => !s.isBusy);
      if (firstAvailable) {
        setCheckInHour(firstAvailable.slot);
      }
    }
  }, [slotAvailability, bookingType, checkInHour]);

  // Kiểm tra lựa chọn hiện tại có đang bị trùng lịch không
  const currentReq = getRequestedTimestamps(
    bookingType,
    checkIn,
    checkInHour,
    hourlyDuration,
    nights
  );
  const isCurrentSelectionBusy = isRangeOverlapping(
    selectedRoom,
    currentReq.start,
    currentReq.endWithClean
  );

  // Đếm số phòng trống thực tế (trong 3 phòng Ha, No, Ki) tại khung giờ/ngày khách đang chọn
  const availableRoomCount = rooms.filter((r) => {
    const req = getRequestedTimestamps(bookingType, checkIn, checkInHour, hourlyDuration, nights);
    return !isRangeOverlapping(r.id, req.start, req.endWithClean);
  }).length;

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
return ${String(endHour).padStart(2, '0')}:${String(m).padStart(2, '0')};
};
const checkOutHour = calculateCheckOutTime(checkInHour, hourlyDuration);
const buildMessage = (): string => {
const roomName = isVi ? currentRoom.nameVi : currentRoom.nameEn;
if (isVi) {
let timeDetail = '';
if (bookingType === 'hourly') {
timeDetail = Theo giờ (${hourlyDuration} giờ: ${checkInHour} → ${checkOutHour});
} else if (bookingType === 'overnight') {
timeDetail = 'Qua đêm (20:00 - 09:00)';
} else {
timeDetail = Cả ngày (${nights} ngày: 14:00 - 12:00);
}
return Chào HANOKI, mình muốn đặt phòng:\n- Gói thuê: ${timeDetail}\n- Phòng: ${roomName} (${guests} khách)\n- Ngày nhận: ${checkIn}\n- Giá tạm tính: ${totalPrice.toLocaleString('vi-VN')}đ ${surchargeNote} (${ totalPrice < 1000000 ? 'Thanh toán 100%' : Cọc 50%: ${depositAmount.toLocaleString('vi-VN')}đ})\n- Zalo: ${contactPhone}${guestName ? | Tên: ${guestName}: ''}${ guestIg ? | IG: @${guestIg.replace('@', '')}: '' }${note ?\n- Ghi chú: ${note} : ''};
}
let timeDetailEn = '';
if (bookingType === 'hourly') {
timeDetailEn = Hourly (${hourlyDuration} hours: ${checkInHour} → ${checkOutHour});
} else if (bookingType === 'overnight') {
timeDetailEn = 'Overnight (20:00 - 09:00)';
} else {
timeDetailEn = Full Day (${nights} night(s): 14:00 - 12:00);
}
return Hi HANOKI, I would like to book a room:\n- Package: ${timeDetailEn}\n- Room: ${roomName} (${guests} guests)\n- Check-in Date: ${checkIn}\n- Estimated Total: ${totalPrice.toLocaleString('en-US')} VND ${surchargeNote} (${ totalPrice < 1000000 ? '100% payment' : 50% deposit: ${depositAmount.toLocaleString('en-US')} VND})\n- WhatsApp: ${contactPhone}${guestName ? | Name: ${guestName}: ''}${ guestIg ? | IG: @${guestIg.replace('@', '')}: '' }${note ?\n- Note: ${note} : ''};
};
const handleBookingClick = async (channel: 'zalo' | 'whatsapp' | 'messenger' | 'instagram') => {
if (isCurrentSelectionBusy) {
setError(
isVi
? 'Khung giờ/ngày này phòng đã có khách hoặc đang dọn phòng. Vui lòng chọn giờ hoặc phòng khác.'
: 'This room is unavailable or being cleaned during this time. Please select another time or room.'
);
return;
}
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
// 1. Ghi nhận chuyển đổi thực tế sang GA4 & Google Ads
const win = window as unknown as { gtag?: (...args: unknown[]) => void };
if (typeof window !== 'undefined' && win.gtag) {
win.gtag('event', 'booking_channel_click', {
channel: channel,
room_name: isVi ? currentRoom.nameVi : currentRoom.nameEn,
booking_type: bookingType,
value: totalPrice,
currency: 'VND',
});
}
// 2. Đẩy đơn hàng vào File Google Sheet Quản Lý Booking
if (bookingScriptUrl) {
try {
await fetch(bookingScriptUrl, {
method: 'POST',
mode: 'no-cors',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({
lang: currentLang,
channel,
room: isVi ? currentRoom.nameVi : currentRoom.nameEn,
bookingType,
hourlyDuration,
checkInHour,
checkOutHour,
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
// 3. Mở kênh chat kèm tin nhắn soạn sẵn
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

{/* Thanh chọn 3 gói */}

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

{/* Chọn Phòng & Số khách */}

{isVi ? 'Phòng' : 'Room'}
<select
value={selectedRoom}
onChange={(e) => setSelectedRoom(e.target.value)}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
>
{rooms.map((r) => (

{isVi ? r.nameVi : r.nameEn}

))}


{isVi ? 'Số khách' : 'Guests'}
<select
value={guests}
onChange={(e) => setGuests(Number(e.target.value))}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
>
{[1, 2, 3, 4].map((num) => (

{num} {isVi ? 'khách' : 'guests'}

))}


{/* Ngày & Giờ nhận / Số ngày */}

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
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
>
{slotAvailability.map(({ slot, isBusy }) => (

{slot} {isBusy ? (isVi ? '(Đã kín / Đang dọn)' : '(Unavailable)') : ''}

))}


) : (
{isVi ? 'Số ngày' : 'Nights'}
<select
value={nights}
onChange={(e) => setNights(Number(e.target.value))}
disabled={bookingType === 'overnight'}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2 text-sm bg-white disabled:bg-[#F2EFE9] disabled:text-[#8C8479] focus:outline-none focus:border-[#2C3E35]"
>
{[1, 2, 3, 4, 5, 6, 7].map((n) => (

{n} {isVi ? 'ngày' : 'night(s)'}

))}


)}
{/* Số giờ & Giá giờ tiếp theo */}
{bookingType === 'hourly' && (

{isVi ? 'Số giờ' : 'Duration'}
{isVi
? Giờ tiếp theo: +${currentRoom.extraHourPrice.toLocaleString('vi-VN')}đ/giờ
: Extra hour: +${currentRoom.extraHourPrice.toLocaleString('en-US')} VND/h}


<select
value={hourlyDuration}
onChange={(e) => setHourlyDuration(Number(e.target.value))}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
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
{/* Zalo / WhatsApp (Bắt buộc) */}
{isVi ? 'Số điện thoại Zalo' : 'WhatsApp Number'} *
<input
type="tel"
placeholder={isVi ? 'Nhập số Zalo của bạn (bắt buộc)' : 'e.g. +84 912 345 678 (required)'}
value={contactPhone}
onChange={(e) => setContactPhone(e.target.value)}
className="w-full border border-[#DCD5C9] rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#2C3E35]"
/>
{/* Tên & Instagram */}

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

{/* Mã ưu đãi / Ghi chú */}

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
{/* Khung tóm tắt & Trạng thái trống */}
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
{isCurrentSelectionBusy ? (
{isVi
? ✕ ${currentRoom.nameVi} đã kín lịch khung giờ này (Còn ${availableRoomCount}/3 phòng khác trống)
: ✕ ${currentRoom.nameEn} is booked for this time (${availableRoomCount}/3 other rooms available)}
) : (
{isVi
? ✓ ${currentRoom.nameVi} còn trống · Còn ${availableRoomCount}/3 phòng
: ✓ ${currentRoom.nameEn} is available · ${availableRoomCount}/3 rooms left}
)}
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
{/* 3 Nút điều hướng chat */}

{isVi ? (
<button
type="button"
disabled={isCurrentSelectionBusy}
onClick={() => handleBookingClick('zalo')}
className="w-full py-2.5 rounded-xl bg-[#2C3E35] hover:bg-[#223029] disabled:bg-[#A39E95] text-[#FAF8F5] font-medium text-sm transition"
>
Đặt qua Zalo

) : (
<button
type="button"
disabled={isCurrentSelectionBusy}
onClick={() => handleBookingClick('whatsapp')}
className="w-full py-2.5 rounded-xl bg-[#2C3E35] hover:bg-[#223029] disabled:bg-[#A39E95] text-[#FAF8F5] font-medium text-sm transition"
>
Book via WhatsApp

)}
<button
type="button"
disabled={isCurrentSelectionBusy}
onClick={() => handleBookingClick('messenger')}
className="w-full py-2.5 rounded-xl bg-[#6B5B4E] hover:bg-[#57493E] disabled:bg-[#B8B2A8] text-[#FAF8F5] font-medium text-sm transition"
>
{isVi ? 'Đặt qua Messenger' : 'Book via Messenger'}
<button
type="button"
disabled={isCurrentSelectionBusy}
onClick={() => handleBookingClick('instagram')}
className="w-full py-2.5 rounded-xl bg-transparent border border-[#2C3E35] text-[#2C3E35] hover:bg-[#EFECE6] disabled:border-[#B8B2A8] disabled:text-[#A39E95] font-medium text-sm transition"
>
{isVi ? 'Đặt qua Instagram' : 'Book via Instagram'}



);
}
