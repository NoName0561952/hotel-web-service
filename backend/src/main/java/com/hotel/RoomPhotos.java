package com.hotel;

import com.hotel.entity.Room;
import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import static com.hotel.AccountService.badRequest;

@Service
public class RoomPhotos {
    private static final int MAX_PHOTOS = 8;
    private static final long MAX_BYTES = 5 * 1024 * 1024;
    private static final byte[] PNG = {(byte) 137, 80, 78, 71, 13, 10, 26, 10};
    private final JdbcTemplate db;

    public RoomPhotos(JdbcTemplate db) {
        this.db = db;
    }

    public Room attach(Room room) {
        attachAll(List.of(room));
        return room;
    }

    public List<Room> attachAll(List<Room> rooms) {
        if (rooms.isEmpty()) return rooms;
        Long[] ids = rooms.stream().map(Room::getId).toArray(Long[]::new);
        var photos = db.query("""
                SELECT id, room_id, demo_path FROM room_photos
                WHERE room_id = ANY (?) ORDER BY position, id
                """, statement -> statement.setArray(1, statement.getConnection().createArrayOf("bigint", ids)),
                (row, index) -> new Entry(row.getLong("room_id"),
                        new Photo(row.getLong("id"), row.getString("demo_path"))));
        var grouped = photos.stream().collect(Collectors.groupingBy(Entry::roomId,
                Collectors.mapping(Entry::photo, Collectors.toList())));
        rooms.forEach(room -> room.setPhotos(grouped.getOrDefault(room.getId(), List.of())));
        return rooms;
    }

    public Room replace(Room room, List<Long> retained, List<MultipartFile> files) {
        if (retained.size() + files.size() > MAX_PHOTOS) throw badRequest("Добавьте не более 8 фотографий");
        if (retained.stream().anyMatch(java.util.Objects::isNull)) throw badRequest("Некорректный список фотографий");
        Set<Long> keep = Set.copyOf(retained);
        List<Long> existing = db.queryForList("SELECT id FROM room_photos WHERE room_id = ?", Long.class, room.getId());
        if (keep.size() != retained.size() || !existing.containsAll(keep)) {
            throw badRequest("Список фотографий изменился. Откройте карточку заново.");
        }
        List<Content> uploads = files.stream().map(this::read).toList();
        for (long id : existing) {
            if (!keep.contains(id)) db.update("DELETE FROM room_photos WHERE id = ?", id);
        }
        int position = 0;
        for (long id : retained) {
            db.update("UPDATE room_photos SET position = ? WHERE id = ?", position++, id);
        }
        for (Content upload : uploads) {
            db.update("INSERT INTO room_photos (room_id, position, content_type, content) VALUES (?, ?, ?, ?)",
                    room.getId(), position++, upload.type(), upload.bytes());
        }
        return attach(room);
    }

    public Content get(long roomId, long photoId) {
        return db.query("""
                SELECT p.content_type, p.content FROM room_photos p JOIN rooms r ON r.id = p.room_id
                WHERE r.active AND r.id = ? AND p.id = ? AND p.content IS NOT NULL
                """, (row, index) -> new Content(row.getString(1), row.getBytes(2)), roomId, photoId)
                .stream().findFirst().orElseThrow(() ->
                        new ResponseStatusException(HttpStatus.NOT_FOUND, "Фотография не найдена"));
    }

    private Content read(MultipartFile file) {
        if (file.isEmpty() || file.getSize() > MAX_BYTES) throw badRequest("Размер фотографии должен быть от 1 байта до 5 МБ");
        try {
            byte[] data = file.getBytes();
            if (data.length >= 8 && Arrays.equals(data, 0, 8, PNG, 0, 8)) return new Content("image/png", data);
            if (data.length >= 4 && data[0] == (byte) 255 && data[1] == (byte) 216 && data[2] == (byte) 255) {
                return new Content("image/jpeg", data);
            }
            throw badRequest("Выберите фотографию в формате JPEG или PNG");
        } catch (IOException exception) {
            throw badRequest("Не удалось прочитать фотографию");
        }
    }

    public record Photo(long id, String demoPath) {}
    public record Content(String type, byte[] bytes) {}
    private record Entry(long roomId, Photo photo) {}
}
