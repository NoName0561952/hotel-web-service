import { FormEvent, useEffect, useState } from 'react';
import { api, Booking, BookingStatus, Guest, Room, RoomPhoto, Statistics, statusLabels } from '../api/hotel';
import BookingPayment from '../components/BookingPayment';
import PhotoEditor from '../components/PhotoEditor';
import { useSession } from '../sessionContext';


const roomCategories = ['Одноместный', 'Двухместный', 'Трёхместный', 'Четырёхместный', 'Семейный', 'Люкс'];

type Section = 'rooms' | 'bookings' | 'guests' | 'statistics';
const sections: Record<Section, string> = {
  rooms: 'Номерной фонд', bookings: 'Бронирования', guests: 'Гости', statistics: 'Статистика',
};

export default function StaffPage() {
  const token = useSession().session?.token;
  const [section, setSection] = useState<Section>('rooms');
  const [roomSearch, setRoomSearch] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [bookingDate, setBookingDate] = useState('');
  const [bookingRoom, setBookingRoom] = useState('');
  const [bookingError, setBookingError] = useState<{ id: number; message: string } | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [statistics, setStatistics] = useState<Statistics | null>(null);
  const [roomEditor, setRoomEditor] = useState<Room | 'new' | null>(null);
  const [retained, setRetained] = useState<RoomPhoto[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  function editRoom(room: Room | 'new' | null) {
    setRoomEditor(room);
    setRetained(room && room !== 'new' ? room.photos ?? [] : []);
    setFiles([]);
  }
  const [bookingEditor, setBookingEditor] = useState<Booking | null>(null);
  const [guest, setGuest] = useState<Guest | null>(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    async function load() {
      if (section === 'rooms' || section === 'bookings') {
        const data = await api<Room[]>('/staff/rooms', 'GET', undefined, token);
        if (active) setRooms(data);
      }
      if (section === 'bookings' || section === 'guests') {
        const data = await api<Booking[]>('/bookings', 'GET', undefined, token);
        if (active) setBookings(data);
      }
      if (section === 'guests') {
        const data = await api<Guest[]>('/staff/guests', 'GET', undefined, token);
        if (active) setGuests(data);
      }
      if (section === 'statistics') {
        const data = await api<Statistics>('/staff/statistics', 'GET', undefined, token);
        if (active) setStatistics(data);
      }
    }
    load().catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [section, refresh, token]);

  async function mutate(path: string, method: string, body?: unknown) {
    setError('');
    try {
      await api(path, method, body, token);
      setRoomEditor(null);
      setBookingEditor(null);
      setRefresh((value) => value + 1);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function saveRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const id = roomEditor && roomEditor !== 'new' ? '/' + roomEditor.id : '';
    const form = new FormData();
    const roomData = { ...data, imageUrl: files.length || retained.length ? null : room?.imageUrl,
      price: Number(data.price), capacity: Number(data.capacity) };
    form.set('room', new Blob([JSON.stringify(roomData)], { type: 'application/json' }));
    form.set('retained', new Blob([JSON.stringify(retained.map((photo) => photo.id))], { type: 'application/json' }));
    files.forEach((file) => form.append('files', file));
    setSaving(true);
    try {
      await mutate('/staff/rooms' + id, id ? 'PUT' : 'POST', form);
    } finally {
      setSaving(false);
    }
  }

  function changeBooking(event: FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    void updateBooking(id, '', { ...data, roomId: Number(data.roomId) });
  }

  function updateStatus(id: number, status: BookingStatus) {
    void updateBooking(id, '/status', { status });
  }

  async function updateBooking(id: number, suffix: string, body?: unknown) {
    setBookingError(null);
    try {
      const updated = await api<Booking>('/bookings/' + id + suffix, 'PUT', body, token);
      setBookings((previous) => previous.map((entry) => entry.id === id ? updated : entry));
      setBookingEditor((current) => current?.id === id ? null : current);
    } catch (error) {
      setBookingError({ id, message: (error as Error).message });
    }
  }

  const visibleRooms = rooms.filter((item) => item.name.toLocaleLowerCase('ru-RU')
    .includes(roomSearch.trim().toLocaleLowerCase('ru-RU')));
  const client = clientSearch.trim().toLocaleLowerCase('ru-RU');
  const visibleBookings = bookings.filter((item) =>
    (item.guestName + ' ' + (item.email ?? '')).toLocaleLowerCase('ru-RU').includes(client)
    && (!bookingDate || (item.checkIn <= bookingDate && bookingDate < item.checkOut))
    && (!bookingRoom || String(item.roomId) === bookingRoom));
  const bookingRooms = new Map(bookings.map((item) => [item.roomId, item.roomName]));
  rooms.forEach((item) => bookingRooms.set(item.id, item.name));

  const room = roomEditor === 'new' ? null : roomEditor;

  return (
    <main className="page">
      <h1>Раздел сотрудника</h1>
      <div className="actions">
        {(Object.keys(sections) as Section[]).map((key) => (
          <button key={key} type="button" aria-pressed={section === key} onClick={() => {
            setSection(key);
            setRoomEditor(null);
            setBookingEditor(null);
            setGuest(null);
          }}>{sections[key]}</button>
        ))}
      </div>
      <h2>{sections[section]}</h2>
      {error && <p role="alert" className="error">{error}</p>}
      {loading && <p>Загрузка…</p>}
      {!loading && section === 'rooms' && (
        <>
          <div className="staff-filters">
            <label>Поиск по названию<input type="search" value={roomSearch} placeholder="Например, Стандарт"
              onChange={(event) => setRoomSearch(event.target.value)} /></label>
            <button type="button" onClick={() => editRoom('new')}>Добавить номер</button>
          </div>
          {roomEditor && (
            <form key={room?.id ?? 'new'} className="form form-card narrow" onSubmit={saveRoom}>
              <label>Название<input name="name" defaultValue={room?.name} maxLength={255} required /></label>
              <label>Категория<select name="type" defaultValue={room?.type ?? ''} required>
                <option value="" disabled>Выберите категорию</option>
                {room?.type && !roomCategories.includes(room.type) && <option>{room.type}</option>}
                {roomCategories.map((category) => <option key={category}>{category}</option>)}
              </select></label>
              <label>Цена за ночь<input type="number" step="0.01" min="0.01" name="price" defaultValue={room?.price} required /></label>
              <label>Вместимость<input type="number" min="1" name="capacity" defaultValue={room?.capacity} required /></label>
              <label>Описание<textarea name="description" defaultValue={room?.description} /></label>
              <PhotoEditor roomId={room?.id} retained={retained} files={files} setRetained={setRetained} setFiles={setFiles} />
              <label>Удобства<textarea name="amenities" defaultValue={room?.amenities ?? 'Wi-Fi'} /></label>
              <label>Условия проживания<textarea name="policies" defaultValue={room?.policies ?? 'Заезд с 14:00, выезд до 12:00.'} /></label>
              <button disabled={saving}>{saving ? 'Сохранение…' : 'Сохранить номер'}</button>
              <button type="button" className="secondary" onClick={() => editRoom(null)}>Закрыть форму</button>
            </form>
          )}
          {!visibleRooms.length && <p>Номера не найдены.</p>}
          {visibleRooms.map((item) => (
            <article key={item.id} className="form-card record">
              <strong>{item.name}</strong> · {item.type} · {item.price} ₽ · до {item.capacity} чел.
              <div className="actions">
                <button type="button" onClick={() => editRoom(item)}>Редактировать</button>
                <button type="button" className="secondary" onClick={() => {
                  if (window.confirm('Снять номер с продажи?')) void mutate('/staff/rooms/' + item.id, 'DELETE');
                }}>Снять с продажи</button>
              </div>
            </article>
          ))}
        </>
      )}
      {!loading && section === 'bookings' && (
        <>
          <div className="staff-filters">
            <label>Гость или email<input type="search" value={clientSearch} onChange={(event) => setClientSearch(event.target.value)} /></label>
            <label>Дата проживания<input type="date" value={bookingDate} onChange={(event) => setBookingDate(event.target.value)} /></label>
            <label>Номер<select value={bookingRoom} onChange={(event) => setBookingRoom(event.target.value)}>
              <option value="">Все номера</option>
              {Array.from(bookingRooms, ([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select></label>
            {(clientSearch || bookingDate || bookingRoom) && <button type="button" className="secondary" onClick={() => {
              setClientSearch('');
              setBookingDate('');
              setBookingRoom('');
            }}>Сбросить</button>}
          </div>
          {!visibleBookings.length && <p>{bookings.length ? 'По этим параметрам ничего не найдено.' : 'Бронирований пока нет.'}</p>}
          {visibleBookings.map((item) => (
            <article key={item.id} className="form-card record">
              <h3>№ {item.id} · {item.roomName}</h3>
              <p>{item.guestName}{item.email && ' · ' + item.email}</p>
              <p>{item.checkIn} — {item.checkOut} · {statusLabels[item.status]}</p>
              <BookingPayment booking={item} />
              {bookingError?.id === item.id && <p role="alert" className="error">{bookingError.message}</p>}
              {item.arrivedAt && <p>Фактический заезд {new Date(item.arrivedAt).toLocaleString('ru-RU')}</p>}
              {item.departedAt && <p>Фактический выезд {new Date(item.departedAt).toLocaleString('ru-RU')}</p>}
              <div className="actions">
                {item.status === 'CONFIRMED' && <>
                  <button type="button" onClick={() => setBookingEditor(item)}>Изменить бронь</button>
                  <button type="button" onClick={() => updateStatus(item.id, 'CHECKED_IN')}>Отметить заезд</button>
                  <button type="button" className="secondary" onClick={() => updateStatus(item.id, 'CANCELLED')}>Отменить бронь</button>
                </>}
                {item.paymentMethod === 'AT_CHECK_IN' && item.status !== 'CANCELLED' && !item.paidAt && item.totalPrice != null &&
                  <button type="button" className="secondary" onClick={() => void updateBooking(item.id, '/payment')}>Отметить оплату</button>}
                {item.status === 'CHECKED_IN' && <button type="button" onClick={() => updateStatus(item.id, 'CHECKED_OUT')}>Отметить выезд</button>}
              </div>
              {bookingEditor?.id === item.id && (
                <form className="form narrow" onSubmit={(event) => changeBooking(event, item.id)}>
                  <label>Номер<select name="roomId" defaultValue={item.roomId} required>
                    {rooms.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
                  </select></label>
                  <label>Заезд<input name="checkIn" type="date" defaultValue={item.checkIn} required /></label>
                  <label>Выезд<input name="checkOut" type="date" defaultValue={item.checkOut} required /></label>
                  <button>Сохранить бронь</button>
                  <button type="button" className="secondary" onClick={() => setBookingEditor(null)}>Закрыть форму</button>
                </form>
              )}
            </article>
          ))}
        </>
      )}
      {!loading && section === 'guests' && (
        <>
          {!guests.length && <p>Зарегистрированных гостей пока нет.</p>}
          {guests.map((item) => (
            <article key={item.id} className="form-card record">
              <h3>{item.name}{item.surname && ' ' + item.surname}</h3>
              <p>{item.email}{item.phone && ' · ' + item.phone}</p>
              <button type="button" onClick={() => setGuest(guest?.id === item.id ? null : item)}>
                Бронирования гостя ({item.bookings})
              </button>
              {guest?.id === item.id && <ul>
                {bookings.filter((entry) => entry.accountId === item.id).map((entry) => (
                  <li key={entry.id}>{entry.roomName} · {entry.checkIn} — {entry.checkOut} · {statusLabels[entry.status]}</li>
                ))}
              </ul>}
            </article>
          ))}
        </>
      )}
      {!loading && section === 'statistics' && statistics && (
        <div className="form-card record">
          <p>Заселено номеров: {statistics.totals.occupied} из {statistics.totals.rooms}</p>
          <meter aria-label="Текущая загрузка" min={0} max={Math.max(statistics.totals.rooms, 1)} value={statistics.totals.occupied} />
          <p>Всего броней: {statistics.totals.bookings}. Отменено: {statistics.totals.cancelled}.</p>
          <h3>Самые востребованные номера</h3>
          {!statistics.popular.length && <p>Данных пока нет.</p>}
          <ol>{statistics.popular.map((item) => <li key={item.id}>{item.name} · {item.bookings} броней</li>)}</ol>
        </div>
      )}
    </main>
  );
}
