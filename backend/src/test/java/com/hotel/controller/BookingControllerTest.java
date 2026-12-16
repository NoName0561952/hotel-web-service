package com.hotel.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hotel.entity.Booking;
import com.hotel.entity.Room;
import com.hotel.repository.BookingRepository;
import com.hotel.repository.RoomRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(BookingController.class)
class BookingControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private BookingRepository bookingRepository;

    @MockBean
    private RoomRepository roomRepository;

    private String requestJson(String checkIn, String checkOut, String guestName) throws Exception {
        BookingController.BookingRequest req = new BookingController.BookingRequest();
        req.setRoomId(1L);
        req.setCheckIn(LocalDate.parse(checkIn));
        req.setCheckOut(LocalDate.parse(checkOut));
        req.setGuestName(guestName);
        return objectMapper.writeValueAsString(req);
    }

    @Test
    void createBookingSuccess() throws Exception {
        Room room = new Room();
        room.setId(1L);
        room.setName("Стандарт");
        room.setPrice(new BigDecimal("3500.00"));
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(i -> i.getArgument(0));

        mockMvc.perform(post("/api/bookings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson("2026-12-20", "2026-12-25", "Иван")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.guestName").value("Иван"));
    }

    @Test
    void createBookingInvalidDatesReturns400() throws Exception {
        mockMvc.perform(post("/api/bookings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson("2026-12-25", "2026-12-20", "Иван")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createBookingEmptyGuestNameReturns400() throws Exception {
        mockMvc.perform(post("/api/bookings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson("2026-12-20", "2026-12-25", "  ")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createBookingUnknownRoomReturns404() throws Exception {
        when(roomRepository.findById(1L)).thenReturn(Optional.empty());

        mockMvc.perform(post("/api/bookings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson("2026-12-20", "2026-12-25", "Иван")))
                .andExpect(status().isNotFound());
    }
}