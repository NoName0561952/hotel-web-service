package com.hotel.controller;

import com.hotel.AccountService;
import com.hotel.BookingService;
import com.hotel.BookingService.Change;
import com.hotel.BookingService.Reservation;
import com.hotel.BookingService.Status;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {
    private final BookingService bookings;
    private final AccountService accounts;

    public BookingController(BookingService bookings, AccountService accounts) {
        this.bookings = bookings;
        this.accounts = accounts;
    }

    @GetMapping
    public List<Reservation> list(@RequestHeader(value = "Authorization", required = false) String token) {
        return bookings.list(accounts.require(token));
    }

    @PostMapping
    public Reservation create(@RequestHeader(value = "Authorization", required = false) String token,
                              @RequestBody Change request) {
        return bookings.create(accounts.require(token), request);
    }

    @PutMapping("/{id}")
    public Reservation change(@RequestHeader(value = "Authorization", required = false) String token,
                              @PathVariable long id, @RequestBody Change request) {
        accounts.staff(token);
        return bookings.change(id, request);
    }

    @PutMapping("/{id}/status")
    public Reservation status(@RequestHeader(value = "Authorization", required = false) String token,
                              @PathVariable long id, @RequestBody StatusChange request) {
        return bookings.transition(accounts.require(token), id, request.status());
    }

    @PutMapping("/{id}/payment")
    public Reservation payment(@RequestHeader(value = "Authorization", required = false) String token,
                               @PathVariable long id) {
        return bookings.confirmPayment(accounts.require(token), id);
    }

    public record StatusChange(Status status) {}
}
