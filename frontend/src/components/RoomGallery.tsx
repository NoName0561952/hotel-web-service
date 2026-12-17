import { useState } from 'react';
import { Room, roomPictures } from '../api/hotel';

export default function RoomGallery({ room, detail = false }: { room: Room; detail?: boolean }) {
  const sources = roomPictures(room);
  const [selected, setSelected] = useState(0);
  const current = Math.min(selected, Math.max(0, sources.length - 1));
  const move = (offset: number) => setSelected((current + offset + sources.length) % sources.length);

  return (
    <div className={detail ? 'gallery gallery-detail' : 'gallery'}>
      <div className="gallery-frame" role="group" aria-label={'Фотографии номера «' + room.name + '»'}
        onKeyDown={(event) => {
          if (sources.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
          event.preventDefault();
          move(event.key === 'ArrowLeft' ? -1 : 1);
        }}>
        {sources.length
          ? <img src={sources[current]} alt={room.name + ' — фото ' + (current + 1)} loading={detail ? 'eager' : 'lazy'} />
          : <div className="gallery-placeholder">Фотографий пока нет</div>}
        {sources.length > 1 && <>
          <button className="gallery-arrow previous" type="button" aria-label="Предыдущая фотография" onClick={() => move(-1)}>‹</button>
          <button className="gallery-arrow next" type="button" aria-label="Следующая фотография" onClick={() => move(1)}>›</button>
          <span className="gallery-count" aria-live="polite">{current + 1} / {sources.length}</span>
        </>}
      </div>
      {detail && sources.length > 1 && (
        <div className="gallery-thumbs">
          {sources.map((src, index) => (
            <button type="button" key={index} aria-label={'Фотография ' + (index + 1)}
              aria-pressed={index === current} onClick={() => setSelected(index)}>
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
