CREATE TABLE accounts (
    id BIGSERIAL PRIMARY KEY,
    email VARCHAR(254) UNIQUE NOT NULL,
    name VARCHAR(120) NOT NULL,
    phone VARCHAR(40) NOT NULL DEFAULT '',
    password_hash VARCHAR(100) NOT NULL,
    role VARCHAR(16) NOT NULL CHECK (role IN ('GUEST', 'STAFF'))
);
CREATE TABLE login_sessions (
    token_hash CHAR(64) PRIMARY KEY,
    account_id BIGINT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
);
ALTER TABLE rooms ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE rooms ADD COLUMN amenities TEXT NOT NULL DEFAULT 'Wi-Fi';
ALTER TABLE rooms ADD COLUMN policies TEXT NOT NULL DEFAULT 'Заезд с 14:00, выезд до 12:00.';
ALTER TABLE bookings ADD COLUMN account_id BIGINT REFERENCES accounts(id);
ALTER TABLE bookings ADD COLUMN status VARCHAR(16) NOT NULL DEFAULT 'CONFIRMED'
    CHECK (status IN ('CONFIRMED', 'CANCELLED', 'CHECKED_IN', 'CHECKED_OUT'));
ALTER TABLE bookings ADD COLUMN arrived_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN departed_at TIMESTAMPTZ;
CREATE INDEX bookings_room_dates ON bookings (room_id, check_in, check_out);
CREATE INDEX bookings_account ON bookings (account_id);
