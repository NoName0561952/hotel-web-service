package com.hotel.controller;

import com.hotel.entity.Room;
import com.hotel.RoomPhotos;
import com.hotel.repository.RoomRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;


import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(RoomController.class)
class RoomControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private RoomRepository roomRepository;

    @MockBean
    private RoomPhotos photos;

    @Test
    void getAllReturnsRooms() throws Exception {
        Room room = new Room();
        room.setId(1L);
        room.setName("Стандарт");
        room.setType("Одноместный");
        room.setPrice(new BigDecimal("3500.00"));
        room.setCapacity(1);

        when(roomRepository.findByActiveTrueOrderById()).thenReturn(List.of(room));
        when(photos.attachAll(List.of(room))).thenReturn(List.of(room));

        mockMvc.perform(get("/api/rooms"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Стандарт"));
    }

    @Test
    void getByIdReturnsRoom() throws Exception {
        Room room = new Room();
        room.setId(1L);
        room.setName("Стандарт");
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));
        when(photos.attach(room)).thenReturn(room);

        mockMvc.perform(get("/api/rooms/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Стандарт"));
    }

    @Test
    void getByIdNotFoundReturns404() throws Exception {
        when(roomRepository.findById(99L)).thenReturn(Optional.empty());
        mockMvc.perform(get("/api/rooms/99")).andExpect(status().isNotFound());
    }
}