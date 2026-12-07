/* =========================================================
   SERVICE NETWORK CONTACT VERIFICATION
   PHASE 1: EMAIL VERIFICATION
========================================================= */

BEGIN;


/* =========================================================
   1. EMAIL VERIFICATION TOKENS
========================================================= */

CREATE TABLE IF NOT EXISTS contact_verification_tokens (

    verification_id BIGSERIAL PRIMARY KEY,

    contact_method_id INTEGER NOT NULL,

    token_hash VARCHAR(64) NOT NULL UNIQUE,

    expires_at TIMESTAMPTZ NOT NULL,

    consumed_at TIMESTAMPTZ,

    revoked_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_contact_verification_method

        FOREIGN KEY (contact_method_id)

        REFERENCES user_contact_methods(contact_method_id)

        ON DELETE CASCADE,

    CONSTRAINT chk_contact_verification_token_hash

        CHECK (token_hash ~ '^[a-f0-9]{64}$'),

    CONSTRAINT chk_contact_verification_expiration

        CHECK (expires_at > created_at),

    CONSTRAINT chk_contact_verification_consumption

        CHECK (
            consumed_at IS NULL
            OR consumed_at >= created_at
        ),

    CONSTRAINT chk_contact_verification_revocation

        CHECK (
            revoked_at IS NULL
            OR revoked_at >= created_at
        ),

    CONSTRAINT chk_contact_verification_state

        CHECK (
            consumed_at IS NULL
            OR revoked_at IS NULL
        )

);


/* =========================================================
   2. PREVENT MULTIPLE ACTIVE TOKENS
========================================================= */

CREATE UNIQUE INDEX IF NOT EXISTS
idx_one_active_verification_per_contact

ON contact_verification_tokens (
    contact_method_id
)

WHERE consumed_at IS NULL
  AND revoked_at IS NULL;


/* =========================================================
   3. EXPIRATION LOOKUP INDEX
========================================================= */

CREATE INDEX IF NOT EXISTS
idx_contact_verification_expiration

ON contact_verification_tokens (
    expires_at
);


/* =========================================================
   4. CONTACT LOOKUP INDEX
========================================================= */

CREATE INDEX IF NOT EXISTS
idx_contact_verification_method

ON contact_verification_tokens (
    contact_method_id
);


/* =========================================================
   COMPLETE MIGRATION
========================================================= */

COMMIT;
