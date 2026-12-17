package com.hotel.controller;

import com.hotel.BookingService;
import com.hotel.RoomPhotos;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import com.hotel.entity.Room;
import com.hotel.repository.RoomRepository;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {
    private final RoomRepository rooms;

    private final RoomPhotos photos;

    public RoomController(RoomRepository rooms, RoomPhotos photos) {
        this.photos = photos;
        this.rooms = rooms;
    }

    @GetMapping
    public List<Room> list(@RequestParam(required = false) LocalDate checkIn,
                           @RequestParam(required = false) LocalDate checkOut) {
        if (checkIn == null && checkOut == null) return photos.attachAll(rooms.findByActiveTrueOrderById());
        BookingService.validateDates(checkIn, checkOut);
        return photos.attachAll(rooms.available(checkIn, checkOut));
    }

    @GetMapping("/{id}/photos/{photoId}")
    public ResponseEntity<byte[]> photo(@PathVariable long id, @PathVariable long photoId) {
        RoomPhotos.Content content = photos.get(id, photoId);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(content.type()))
                .header("X-Content-Type-Options", "nosniff")
                .body(content.bytes());
    }

    @GetMapping("/{id}")
    public Room getById(@PathVariable Long id) {
        return rooms.findById(id).filter(Room::isActive).map(photos::attach)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Номер не найден"));
    }
}
