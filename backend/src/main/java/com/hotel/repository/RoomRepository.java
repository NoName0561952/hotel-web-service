package com.hotel.repository;

import com.hotel.entity.Room;
import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface RoomRepository extends JpaRepository<Room, Long> {
    List<Room> findByActiveTrueOrderById();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Room> findLockedById(Long id);

    @Query(value = """
            SELECT r.* FROM rooms r WHERE r.active AND NOT EXISTS (
                SELECT 1 FROM bookings b WHERE b.room_id = r.id
                AND b.status IN ('CONFIRMED', 'CHECKED_IN')
                AND b.check_in < :checkOut AND b.check_out > :checkIn)
            ORDER BY r.id
            """, nativeQuery = true)
    List<Room> available(LocalDate checkIn, LocalDate checkOut);

    @Query(value = """
            SELECT EXISTS (SELECT 1 FROM bookings WHERE room_id = :roomId
                AND (status = 'CHECKED_IN' OR (status = 'CONFIRMED' AND check_out > CURRENT_DATE)))
            """, nativeQuery = true)
    boolean hasActiveBookings(long roomId);
}
