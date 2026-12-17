package com.hotel.controller;

import com.hotel.AccountService;
import com.hotel.RoomPhotos;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.http.MediaType;
import com.hotel.entity.Room;
import com.hotel.repository.RoomRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import static com.hotel.AccountService.badRequest;
import static com.hotel.AccountService.requiredText;

@RestController
@RequestMapping("/api/staff")
public class StaffController {
    private final AccountService accounts;
    private final RoomRepository rooms;
    private final JdbcTemplate db;
    private final RoomPhotos photos;

    public StaffController(AccountService accounts, RoomRepository rooms, JdbcTemplate db, RoomPhotos photos) {
        this.accounts = accounts;
        this.rooms = rooms;
        this.db = db;
        this.photos = photos;
    }

    @GetMapping("/rooms")
    public List<Room> rooms(@RequestHeader(value = "Authorization", required = false) String token) {
        accounts.staff(token);
        return photos.attachAll(rooms.findByActiveTrueOrderById());
    }

    @PostMapping(value = "/rooms", consumes = MediaType.APPLICATION_JSON_VALUE)
    public Room create(@RequestHeader(value = "Authorization", required = false) String token,
                       @RequestBody RoomInput input) {
        accounts.staff(token);
        return save(new Room(), input);
    }

    @PutMapping(value = "/rooms/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Transactional
    public Room update(@RequestHeader(value = "Authorization", required = false) String token,
                       @PathVariable long id, @RequestBody RoomInput input) {
        accounts.staff(token);
        return save(activeRoom(id), input);
    }

    @PostMapping(value = "/rooms", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public Room createWithPhotos(@RequestHeader(value = "Authorization", required = false) String token,
                                 @RequestPart RoomInput room,
                                 @RequestPart(required = false) List<MultipartFile> files) {
        accounts.staff(token);
        return photos.replace(save(new Room(), room), List.of(), files == null ? List.of() : files);
    }

    @PutMapping(value = "/rooms/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public Room updateWithPhotos(@RequestHeader(value = "Authorization", required = false) String token,
                                 @PathVariable long id, @RequestPart RoomInput room,
                                 @RequestPart List<Long> retained,
                                 @RequestPart(required = false) List<MultipartFile> files) {
        accounts.staff(token);
        return photos.replace(save(activeRoom(id), room), retained, files == null ? List.of() : files);
    }

    @DeleteMapping("/rooms/{id}")
    @Transactional
    public void archive(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable long id) {
        accounts.staff(token);
        Room room = activeRoom(id);
        if (rooms.hasActiveBookings(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "У номера есть действующие бронирования");
        }
        room.setActive(false);
    }

    @GetMapping("/guests")
    public List<Map<String, Object>> guests(@RequestHeader(value = "Authorization", required = false) String token) {
        accounts.staff(token);
        return db.queryForList("""
                SELECT a.id, a.name, a.surname, a.email, a.phone, COUNT(b.id) AS bookings
                FROM accounts a LEFT JOIN bookings b ON b.account_id = a.id
                WHERE a.role = 'GUEST' GROUP BY a.id ORDER BY a.name, a.id
                """);
    }

    @GetMapping("/statistics")
    public Statistics statistics(@RequestHeader(value = "Authorization", required = false) String token) {
        accounts.staff(token);
        Map<String, Object> totals = db.queryForMap("""
                SELECT (SELECT COUNT(*) FROM rooms WHERE active) AS rooms,
                  COUNT(*) AS bookings, COUNT(*) FILTER (WHERE status = 'CANCELLED') AS cancelled,
                  COUNT(DISTINCT room_id) FILTER (WHERE status = 'CHECKED_IN'
                      AND room_id IN (SELECT id FROM rooms WHERE active)) AS occupied
                FROM bookings
                """);
        List<Map<String, Object>> popular = db.queryForList("""
                SELECT r.id, r.name, COUNT(*) AS bookings
                FROM bookings b JOIN rooms r ON r.id = b.room_id
                WHERE b.status <> 'CANCELLED'
                GROUP BY r.id ORDER BY bookings DESC, r.id LIMIT 10
                """);
        return new Statistics(totals, popular);
    }

    private Room activeRoom(long id) {
        return rooms.findLockedById(id).filter(Room::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Номер не найден"));
    }

    private Room save(Room room, RoomInput input) {
        if (input.price() == null || input.price().signum() <= 0 || input.price().scale() > 2
                || input.price().compareTo(new BigDecimal("99999999.99")) > 0) {
            throw badRequest("Укажите положительную цену с точностью до копеек");
        }
        if (input.capacity() == null || input.capacity() < 1) throw badRequest("Укажите вместимость");
        room.setName(requiredText(input.name(), 255, "Укажите название до 255 символов"));
        room.setType(requiredText(input.type(), 100, "Укажите категорию до 100 символов"));
        room.setPrice(input.price());
        room.setCapacity(input.capacity());
        room.setDescription(input.description());
        if (input.imageUrl() != null && input.imageUrl().length() > 500) throw badRequest("Ссылка слишком длинная");
        room.setImageUrl(input.imageUrl());
        room.setAmenities(input.amenities() == null ? "" : input.amenities());
        room.setPolicies(input.policies() == null ? "" : input.policies());
        return rooms.save(room);
    }

    public record RoomInput(String name, String type, BigDecimal price, Integer capacity, String description,
                            String imageUrl, String amenities, String policies) {}
    public record Statistics(Map<String, Object> totals, List<Map<String, Object>> popular) {}
}
