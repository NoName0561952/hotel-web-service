package com.hotel;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static com.hotel.AccountService.badRequest;

@Service
public class BookingService {
    private static final String SELECT = """
            SELECT b.*, r.name AS room_name, a.email
            FROM bookings b JOIN rooms r ON r.id = b.room_id
            LEFT JOIN accounts a ON a.id = b.account_id
            """;
    private static final RowMapper<Reservation> RESERVATION = (row, index) ->
            new Reservation(row.getLong("id"), row.getLong("room_id"), row.getString("room_name"),
                    row.getObject("account_id", Long.class), row.getString("guest_name"), row.getString("email"),
                    row.getObject("check_in", LocalDate.class), row.getObject("check_out", LocalDate.class),
                    Status.valueOf(row.getString("status")), row.getObject("arrived_at", OffsetDateTime.class),
                    row.getObject("departed_at", OffsetDateTime.class), row.getBigDecimal("nightly_price"),
                    PaymentMethod.valueOf(row.getString("payment_method")), row.getObject("paid_at", OffsetDateTime.class));
    private final JdbcTemplate db;

    public BookingService(JdbcTemplate db) {
        this.db = db;
    }

    public List<Reservation> list(AccountService.Account account) {
        if (account.role().equals("STAFF")) return db.query(SELECT + " ORDER BY b.check_in DESC, b.id DESC", RESERVATION);
        return db.query(SELECT + " WHERE b.account_id = ? ORDER BY b.check_in DESC, b.id DESC", RESERVATION, account.id());
    }

    @Transactional
    public Reservation create(AccountService.Account account, Change request) {
        if (!account.role().equals("GUEST")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Бронирование доступно гостям");
        }
        BigDecimal price = checkSlot(request, 0L);
        PaymentMethod method = request.paymentMethod() == null ? PaymentMethod.AT_CHECK_IN : request.paymentMethod();
        long id = db.queryForObject("""
                INSERT INTO bookings (account_id, room_id, guest_name, check_in, check_out, nightly_price, payment_method)
                VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id
                """, Long.class, account.id(), request.roomId(), account.fullName(), request.checkIn(),
                request.checkOut(), price, method.name());
        return find(id, false);
    }

    @Transactional
    public Reservation change(long id, Change request) {
        Reservation booking = find(id, true);
        if (booking.status() != Status.CONFIRMED) throw conflict("Можно менять только подтверждённую бронь");
        BigDecimal currentPrice = checkSlot(request, id);
        BigDecimal price = booking.roomId() == request.roomId() && booking.nightlyPrice() != null
                ? booking.nightlyPrice() : currentPrice;
        BigDecimal total = price.multiply(BigDecimal.valueOf(ChronoUnit.DAYS.between(request.checkIn(), request.checkOut())));
        if (booking.paidAt() != null && total.compareTo(booking.totalPrice()) != 0) {
            throw conflict("Изменение оплаченной брони не должно менять итоговую сумму");
        }
        db.update("UPDATE bookings SET room_id = ?, check_in = ?, check_out = ?, nightly_price = ? WHERE id = ?",
                request.roomId(), request.checkIn(), request.checkOut(), price, id);
        return find(id, false);
    }

    @Transactional
    public Reservation transition(AccountService.Account account, long id, Status target) {
        Reservation booking = find(id, true);
        boolean staff = account.role().equals("STAFF");
        if (!staff && !Long.valueOf(account.id()).equals(booking.accountId())) throw missing();
        if (!staff && target != Status.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Требуется роль сотрудника");
        }
        LocalDate today = LocalDate.now();
        if (target == null) throw badRequest("Укажите статус");
        switch (target) {
            case CANCELLED -> {
                if (booking.status() != Status.CONFIRMED || (!staff && !today.isBefore(booking.checkOut()))) {
                    throw conflict("Эту бронь уже нельзя отменить");
                }
                db.update("UPDATE bookings SET status = 'CANCELLED' WHERE id = ?", id);
            }
            case CHECKED_IN -> {
                if (booking.status() != Status.CONFIRMED
                        || today.isBefore(booking.checkIn()) || !today.isBefore(booking.checkOut())) {
                    throw conflict("Заезд можно отметить в период подтверждённой брони");
                }
                lockRoom(booking.roomId());
                boolean alreadyOccupied = db.queryForObject("""
                        SELECT EXISTS (SELECT 1 FROM bookings WHERE room_id = ? AND status = 'CHECKED_IN')
                        """, Boolean.class, booking.roomId());
                if (alreadyOccupied) throw conflict("Сначала оформите выезд предыдущего гостя");
                db.update("UPDATE bookings SET status = 'CHECKED_IN', arrived_at = CURRENT_TIMESTAMP WHERE id = ?", id);
            }
            case CHECKED_OUT -> {
                if (booking.status() != Status.CHECKED_IN) throw conflict("Сначала отметьте заезд");
                db.update("UPDATE bookings SET status = 'CHECKED_OUT', departed_at = CURRENT_TIMESTAMP WHERE id = ?", id);
            }
            default -> throw conflict("Недопустимый переход статуса");
        }
        return find(id, false);
    }

    @Transactional
    public Reservation confirmPayment(AccountService.Account account, long id) {
        Reservation booking = find(id, true);
        boolean staff = account.role().equals("STAFF");
        if (!staff && !Long.valueOf(account.id()).equals(booking.accountId())) throw missing();
        PaymentMethod permitted = staff ? PaymentMethod.AT_CHECK_IN : PaymentMethod.DEMO_PREPAY;
        if (booking.paymentMethod() != permitted) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Этот способ оплаты подтверждается другой стороной");
        }
        if (booking.status() == Status.CANCELLED || booking.totalPrice() == null) {
            throw conflict("Для этой брони оплата недоступна");
        }
        if (booking.paidAt() == null) {
            db.update("UPDATE bookings SET paid_at = CURRENT_TIMESTAMP WHERE id = ?", id);
        }
        return find(id, false);
    }

    private BigDecimal checkSlot(Change request, long excludedId) {
        validateDates(request.checkIn(), request.checkOut());
        if (request.checkIn().isBefore(LocalDate.now())) throw badRequest("Дата заезда уже прошла");
        if (request.roomId() == null) throw badRequest("Выберите номер");
        if (!lockRoom(request.roomId())) throw conflict("Номер снят с продажи");
        boolean occupied = db.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM bookings WHERE room_id = ? AND id <> ?
                  AND status IN ('CONFIRMED', 'CHECKED_IN') AND check_in < ? AND check_out > ?)
                """, Boolean.class, request.roomId(), excludedId, request.checkOut(), request.checkIn());
        if (occupied) throw conflict("Номер уже забронирован на эти даты");
        return db.queryForObject("SELECT price FROM rooms WHERE id = ?", BigDecimal.class, request.roomId());
    }

    public static void validateDates(LocalDate checkIn, LocalDate checkOut) {
        if (checkIn == null || checkOut == null || !checkOut.isAfter(checkIn)) {
            throw badRequest("Дата выезда должна быть позже даты заезда");
        }
    }

    private boolean lockRoom(long id) {
        return db.query("SELECT active FROM rooms WHERE id = ? FOR UPDATE",
                        (row, index) -> row.getBoolean(1), id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Номер не найден"));
    }

    private Reservation find(long id, boolean lock) {
        return db.query(SELECT + " WHERE b.id = ?" + (lock ? " FOR UPDATE OF b" : ""), RESERVATION, id)
                .stream().findFirst().orElseThrow(BookingService::missing);
    }

    private static ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Бронирование не найдено");
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    public record Change(Long roomId, LocalDate checkIn, LocalDate checkOut, PaymentMethod paymentMethod) {}
    public record Reservation(long id, long roomId, String roomName, Long accountId, String guestName, String email,
                              LocalDate checkIn, LocalDate checkOut, Status status, OffsetDateTime arrivedAt,
                              OffsetDateTime departedAt, BigDecimal nightlyPrice, PaymentMethod paymentMethod, OffsetDateTime paidAt) {
        @JsonProperty
        public BigDecimal totalPrice() {
            if (nightlyPrice == null) return null;
            return nightlyPrice.multiply(BigDecimal.valueOf(ChronoUnit.DAYS.between(checkIn, checkOut)));
        }
    }

    public enum PaymentMethod { AT_CHECK_IN, DEMO_PREPAY }
    public enum Status { CONFIRMED, CANCELLED, CHECKED_IN, CHECKED_OUT }
}
