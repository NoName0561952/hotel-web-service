import { ChangeEvent, useEffect, useState } from 'react';
import { photoUrl, RoomPhoto } from '../api/hotel';

function Preview({ file }: { file: File }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return src ? <img src={src} alt="" /> : null;
}

interface Props {
  roomId?: number;
  retained: RoomPhoto[];
  files: File[];
  setRetained: (photos: RoomPhoto[]) => void;
  setFiles: (files: File[]) => void;
}

export default function PhotoEditor({ roomId, retained, files, setRetained, setFiles }: Props) {
  const [error, setError] = useState('');

  function select(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (retained.length + files.length + selected.length > 8) {
      setError('Можно добавить не более 8 фотографий.');
      return;
    }
    if (selected.some((file) => !['image/jpeg', 'image/png'].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024)) {
      setError('Выберите JPEG или PNG размером до 5 МБ.');
      return;
    }
    setError('');
    setFiles([...files, ...selected]);
  }

  return (
    <fieldset className="photo-editor">
      <legend>Фотографии номера</legend>
      <label className="upload-button">Добавить фотографии
        <input type="file" accept="image/jpeg,image/png" multiple onChange={select} />
      </label>
      <p className="field-note">JPEG или PNG, до 5 МБ. Первая фотография будет обложкой.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="photo-editor-list">
        {retained.map((photo, index) => (
          <div className="photo-preview" key={photo.id}>
            <img src={photoUrl(roomId!, photo)} alt={'Фотография ' + (index + 1)} />
            <div className="photo-actions">
              {index > 0 && <button type="button" className="secondary"
                onClick={() => setRetained([photo, ...retained.filter((item) => item.id !== photo.id)])}>
                На обложку
              </button>}
              <button type="button" className="secondary" aria-label={'Удалить фотографию ' + (index + 1)}
                onClick={() => { setError(''); setRetained(retained.filter((item) => item.id !== photo.id)); }}>Удалить</button>
            </div>
          </div>
        ))}
        {files.map((file, index) => (
          <div className="photo-preview" key={file.name + '-' + index}>
            <Preview file={file} />
            <div className="photo-actions">
              {!retained.length && index > 0 && <button type="button" className="secondary"
                onClick={() => setFiles([file, ...files.filter((_, n) => n !== index)])}>На обложку</button>}
              <button type="button" className="secondary" aria-label={'Убрать ' + file.name}
                onClick={() => { setError(''); setFiles(files.filter((_, n) => n !== index)); }}>Убрать</button>
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
