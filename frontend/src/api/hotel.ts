const API_BASE = 'http://localhost:8080/api';

export interface Room {
  id: number;
  name: string;
  type: string;
  price: number;
  capacity: number;
  description: string;
  imageUrl: string;
}

export interface BookingRequest {
  roomId: number;
  checkIn: string;
  checkOut: string;
  guestName: string;
}

export async function fetchRooms(): Promise<Room[]> {
  const res = await fetch(`${API_BASE}/rooms`);
  if (!res.ok) throw new Error('Не удалось загрузить номера');
  return res.json();
}

export async function fetchRoom(id: number): Promise<Room> {
  const res = await fetch(`${API_BASE}/rooms/${id}`);
  if (!res.ok) throw new Error('Номер не найден');
  return res.json();
}

export async function createBooking(data: BookingRequest): Promise<void> {
  const res = await fetch(`${API_BASE}/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Ошибка бронирования');
  }
}