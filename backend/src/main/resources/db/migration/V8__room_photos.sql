CREATE TABLE room_photos (
    id BIGSERIAL PRIMARY KEY,
    room_id BIGINT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    content_type VARCHAR(32),
    content BYTEA,
    demo_path VARCHAR(200),
    CHECK ((demo_path IS NOT NULL AND content IS NULL AND content_type IS NULL)
        OR (demo_path IS NULL AND content IS NOT NULL AND content_type IS NOT NULL))
);
CREATE INDEX room_photos_room_position ON room_photos (room_id, position, id);

INSERT INTO room_photos (room_id, position, demo_path)
SELECT r.id, p.position, p.path
FROM rooms r JOIN (VALUES
    ('Стандарт', 0, '/demo/classic-1.jpg'), ('Стандарт', 1, '/demo/classic-2.jpg'),
    ('Комфорт', 0, '/demo/classic-2.jpg'), ('Комфорт', 1, '/demo/classic-1.jpg'),
    ('Люкс', 0, '/demo/suite-1.jpg'), ('Люкс', 1, '/demo/suite-2.jpg'),
    ('Семейный', 0, '/demo/family-1.jpg'), ('Семейный', 1, '/demo/family-2.jpg')
) AS p(name, position, path) ON p.name = r.name
WHERE r.image_url LIKE 'data:image/svg+xml%';

UPDATE rooms SET image_url = NULL WHERE id IN (SELECT room_id FROM room_photos);
