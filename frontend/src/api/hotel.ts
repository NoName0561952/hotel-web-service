const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8080/api';

export interface RoomPhoto {
  id: number;
  demoPath: string | null;
}

export interface Room {
  photos?: RoomPhoto[];
  id: number;
  name: string;
  type: string;
  price: number;
  capacity: number;
  description: string;
  imageUrl: string | null;
  amenities?: string;
  policies?: string;
}
export interface Account {
  id: number;
  name: string;
  email: string;
  phone: string;
  surname?: string;
  role: 'GUEST' | 'STAFF';
}
export interface Session {
  token: string;
  account: Account;
}
export type PaymentMethod = 'AT_CHECK_IN' | 'DEMO_PREPAY';

export interface BookingRequest {
  roomId: number;
  checkIn: string;
  checkOut: string;
  paymentMethod?: PaymentMethod;
}
export type BookingStatus = 'CONFIRMED' | 'CANCELLED' | 'CHECKED_IN' | 'CHECKED_OUT';
export interface Booking extends BookingRequest {
  id: number;
  roomName: string;
  accountId: number | null;
  guestName: string;
  email: string | null;
  status: BookingStatus;
  arrivedAt: string | null;
  departedAt: string | null;
  totalPrice: number | null;
  paidAt: string | null;
}
export interface Guest extends Omit<Account, 'role'> {
  bookings: number;
}
export interface Statistics {
  totals: { rooms: number; bookings: number; cancelled: number; occupied: number };
  popular: { id: number; name: string; bookings: number }[];
}

export async function api<T>(path: string, method = 'GET', body?: unknown, token?: string): Promise<T> {
  const headers = new Headers();
  const multipart = body instanceof FormData;
  if (body !== undefined && !multipart) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', 'Bearer ' + token);
  const response = await fetch(API_BASE + path, { method, headers, body: multipart ? body : JSON.stringify(body) });
  const result = await response.text();
  if (!response.ok) {
    let message = 'Ошибка запроса (' + response.status + ')';
    try {
      message = JSON.parse(result)?.message || message;
    } catch {
      // The server can return an empty body or a plain-text error.
    }
    throw new Error(message);
  }
  return JSON.parse(result || 'null') as T;
}

export function fetchRooms(checkIn = '', checkOut = '') {
  const query = new URLSearchParams({ checkIn, checkOut });
  return api<Room[]>('/rooms' + (checkIn || checkOut ? '?' + query : ''));
}

export function fetchRoom(id: number) {
  return api<Room>('/rooms/' + id);
}

export async function createBooking(data: BookingRequest, token: string): Promise<void> {
  await api<Booking>('/bookings', 'POST', data, token);
}

export const statusLabels: Record<BookingStatus, string> = {
  CONFIRMED: 'Подтверждена',
  CANCELLED: 'Отменена',
  CHECKED_IN: 'Гость заселён',
  CHECKED_OUT: 'Выезд оформлен',
};

export function photoUrl(roomId: number, photo: RoomPhoto) {
  return photo.demoPath || API_BASE + '/rooms/' + roomId + '/photos/' + photo.id;
}

export function roomPictures(room: Room) {
  if (room.photos?.length) return room.photos.map((entry) => photoUrl(room.id, entry));
  return room.imageUrl ? [room.imageUrl] : [];
}
