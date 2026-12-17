package com.hotel.controller;

import com.hotel.AccountService;
import com.hotel.AccountService.Account;
import com.hotel.AccountService.Session;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/account")
public class AccountController {
    private final AccountService accounts;

    public AccountController(AccountService accounts) {
        this.accounts = accounts;
    }

    @PostMapping("/register")
    public Session register(@RequestBody Registration input) {
        return accounts.register(input.email(), input.name(), input.surname(), input.password());
    }

    @PostMapping("/login")
    public Session login(@RequestBody Credentials input) {
        return accounts.login(input.email(), input.password());
    }

    @PostMapping("/logout")
    public void logout(@RequestHeader(value = "Authorization", required = false) String token) {
        accounts.logout(token);
    }

    @GetMapping
    public Account profile(@RequestHeader(value = "Authorization", required = false) String token) {
        return accounts.require(token);
    }

    @PutMapping
    public Account update(@RequestHeader(value = "Authorization", required = false) String token,
                          @RequestBody Profile profile) {
        return accounts.update(accounts.require(token), profile.name(), profile.surname(), profile.phone());
    }

    @PutMapping("/password")
    public void changePassword(@RequestHeader(value = "Authorization", required = false) String token,
                               @RequestBody PasswordChange input) {
        accounts.changePassword(token, input.currentPassword(), input.newPassword());
    }

    public record PasswordChange(String currentPassword, String newPassword) {}
    public record Registration(String email, String name, String surname, String password) {}
    public record Credentials(String email, String password) {}
    public record Profile(String name, String surname, String phone) {}
}
