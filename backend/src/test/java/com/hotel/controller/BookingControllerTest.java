package com.hotel.controller;

import com.hotel.AccountService;
import com.hotel.BookingService;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(BookingController.class)
class BookingControllerTest {
    private static final String REQUEST = """
            {"roomId":1,"checkIn":"2026-12-20","checkOut":"2026-12-25"}
            """;
    private static final AccountService.Account GUEST = new AccountService.Account(
            4L, "guest@example.test", "Иван", "", "GUEST", "");

    @Autowired private MockMvc mvc;
    @MockBean private AccountService accounts;
    @MockBean private BookingService bookings;

    @Test
    void createsBookingForAuthenticatedGuest() throws Exception {
        LocalDate checkIn = LocalDate.of(2026, 12, 20);
        LocalDate checkOut = LocalDate.of(2026, 12, 25);
        when(accounts.require("Bearer session")).thenReturn(GUEST);
        when(bookings.create(GUEST, new BookingService.Change(1L, checkIn, checkOut, null)))
                .thenReturn(new BookingService.Reservation(1L, 1L, "Стандарт", 4L, "Иван",
                        GUEST.email(), checkIn, checkOut, BookingService.Status.CONFIRMED, null, null, null, BookingService.PaymentMethod.AT_CHECK_IN, null));

        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON)
                        .header("Authorization", "Bearer session").content(REQUEST))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.guestName").value("Иван"))
                .andExpect(jsonPath("$.status").value("CONFIRMED"));
    }

    @Test
    void rejectsAnonymousBooking() throws Exception {
        when(accounts.require(null)).thenThrow(new ResponseStatusException(HttpStatus.UNAUTHORIZED));

        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(REQUEST))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(bookings);
    }
}
