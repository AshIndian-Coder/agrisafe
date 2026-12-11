-- Add email column to users if not exists
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255) NULL;
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- Create email_otps table
CREATE TABLE IF NOT EXISTS email_otps (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    otp_code VARCHAR(10) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    attempt_count INT NOT NULL DEFAULT 0,
    purpose VARCHAR(32) NULL,
    INDEX idx_email_otp_lookup (email, purpose, verified)
);
