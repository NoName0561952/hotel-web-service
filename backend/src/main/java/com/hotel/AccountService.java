package com.hotel;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountService implements ApplicationRunner {
    private static final RowMapper<Account> ACCOUNT = (row, index) ->
            new Account(row.getLong("id"), row.getString("email"), row.getString("name"),
                    row.getString("phone"), row.getString("role"), row.getString("surname"));
    private final JdbcTemplate db;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder();
    private final SecureRandom random = new SecureRandom();
    private final String staffEmail;
    private final String staffPassword;

    public AccountService(JdbcTemplate db,
                          @Value("${HOTEL_STAFF_EMAIL:}") String staffEmail,
                          @Value("${HOTEL_STAFF_PASSWORD:}") String staffPassword) {
        this.db = db;
        this.staffEmail = staffEmail;
        this.staffPassword = staffPassword;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (staffEmail.isBlank() && staffPassword.isBlank()) return;
        validatePassword(staffPassword);
        int updated = db.update("""
                INSERT INTO accounts (email, name, password_hash, role)
                VALUES (?, 'Сотрудник', ?, 'STAFF')
                ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
                WHERE accounts.role = 'STAFF'
                """, normalizeEmail(staffEmail), passwords.encode(staffPassword));
        if (updated == 0) throw new IllegalStateException("Email сотрудника уже занят гостем");
    }

    public Session register(String email, String name, String surname, String password) {
        validatePassword(password);
        try {
            Account account = db.queryForObject("""
                    INSERT INTO accounts (email, name, surname, password_hash, role)
                    VALUES (?, ?, ?, ?, 'GUEST') RETURNING id, email, name, phone, role, surname
                    """, ACCOUNT, normalizeEmail(email), requiredText(name, 120, "Укажите имя"),
                    surname(surname), passwords.encode(password));
            return createSession(account);
        } catch (DuplicateKeyException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Этот email уже зарегистрирован");
        }
    }

    @Transactional
    public Session login(String email, String password) {
        validatePassword(password);
        return db.query("SELECT * FROM accounts WHERE email = ? FOR UPDATE", (row, index) ->
                        new Credentials(ACCOUNT.mapRow(row, index), row.getString("password_hash")), normalizeEmail(email))
                .stream().filter(entry -> passwords.matches(password, entry.hash()))
                .findFirst().map(entry -> createSession(entry.account()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Неверный email или пароль"));
    }

    public Account require(String authorization) {
        return db.query("""
                SELECT a.* FROM accounts a JOIN login_sessions s ON a.id = s.account_id
                WHERE s.token_hash = ? AND s.expires_at > CURRENT_TIMESTAMP
                """, ACCOUNT, tokenHash(authorization)).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Войдите в систему"));
    }

    public void logout(String authorization) {
        db.update("DELETE FROM login_sessions WHERE token_hash = ?", tokenHash(authorization));
    }

    public Account update(Account account, String name, String surname, String phone) {
        String contact = phone == null ? "" : phone.strip();
        if (contact.length() > 40) throw badRequest("Телефон должен содержать до 40 символов");
        return db.queryForObject("""
                UPDATE accounts SET name = ?, phone = ?, surname = ? WHERE id = ?
                RETURNING id, email, name, phone, role, surname
                """, ACCOUNT, requiredText(name, 120, "Укажите имя"), contact, surname == null ? account.surname() : surname(surname), account.id());
    }

    @Transactional
    public void changePassword(String authorization, String current, String replacement) {
        Account account = require(authorization);
        validatePassword(current);
        validatePassword(replacement);
        String hash = db.queryForObject("SELECT password_hash FROM accounts WHERE id = ? FOR UPDATE",
                String.class, account.id());
        require(authorization);
        if (!passwords.matches(current, hash)) throw badRequest("Текущий пароль неверен");
        if (current.equals(replacement)) throw badRequest("Новый пароль должен отличаться от текущего");
        db.update("UPDATE accounts SET password_hash = ? WHERE id = ?", passwords.encode(replacement), account.id());
        db.update("DELETE FROM login_sessions WHERE account_id = ? AND token_hash <> ?",
                account.id(), tokenHash(authorization));
    }

    private String surname(String value) {
        if (value == null || value.isBlank()) return "";
        return requiredText(value, 120, "Фамилия должна содержать до 120 символов");
    }

    public Account staff(String authorization) {
        Account account = require(authorization);
        if (!account.role().equals("STAFF")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Требуется роль сотрудника");
        }
        return account;
    }

    private Session createSession(Account account) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        db.update("DELETE FROM login_sessions WHERE expires_at <= CURRENT_TIMESTAMP");
        db.update("INSERT INTO login_sessions VALUES (?, ?, CURRENT_TIMESTAMP + INTERVAL '12 hours')",
                tokenHash("Bearer " + token), account.id());
        return new Session(token, account);
    }

    private String tokenHash(String authorization) {
        if (authorization == null || !authorization.matches("Bearer [A-Za-z0-9_-]{43}")) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Войдите в систему");
        }
        try {
            byte[] token = authorization.substring(7).getBytes(StandardCharsets.US_ASCII);
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    private String normalizeEmail(String value) {
        String email = requiredText(value, 254, "Введите корректный email").toLowerCase(Locale.ROOT);
        if (!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) throw badRequest("Введите корректный email");
        return email;
    }

    private void validatePassword(String value) {
        if (value == null || value.length() < 8 || value.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw badRequest("Пароль должен содержать от 8 символов и занимать до 72 байт");
        }
    }

    public static String requiredText(String value, int maxLength, String message) {
        if (value == null || value.isBlank() || value.strip().length() > maxLength) throw badRequest(message);
        return value.strip();
    }

    public static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    public record Account(long id, String email, String name, String phone, String role, String surname) {
        public String fullName() {
            return surname.isBlank() ? name : name + " " + surname;
        }
    }
    public record Session(String token, Account account) {}
    private record Credentials(Account account, String hash) {}
}
