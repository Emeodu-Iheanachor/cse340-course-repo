import { randomBytes, createHash } from 'node:crypto'

import db from '../../models/db.js'


const TOKEN_EXPIRY_MINUTES = 30
const RESEND_COOLDOWN_SECONDS = 60


/**
 * Validate a positive database ID.
 */
function validateId(value, message) {
    const id = Number(value)

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new Error(message)
    }

    return id
}


/**
 * Hash a verification token before database storage.
 */
function hashToken(token) {
    return createHash('sha256')
        .update(token)
        .digest('hex')
}


/**
 * Roll back a failed transaction safely.
 */
async function rollbackTransaction(client) {
    try {
        await client.query('ROLLBACK')
    } catch (error) {
        console.error(
            'Contact verification rollback failed:',
            error.message
        )
    }
}


/* =========================================================
ISSUE EMAIL VERIFICATION TOKEN
========================================================= */

/**
 * Create a verification token for an email contact method.
 *
 * The raw token is returned once for email delivery.
 * Only its SHA-256 hash is stored in PostgreSQL.
 */
export async function createEmailVerificationToken(
    userId,
    contactMethodId
) {
    const id = validateId(
        userId,
        'Invalid user account.'
    )

    const contactId = validateId(
        contactMethodId,
        'Invalid contact method.'
    )

    const client = await db.connect()

    try {
        await client.query('BEGIN')

        // Lock the user record.
        const userResult = await client.query(
            `
                SELECT user_id

                FROM users

                WHERE user_id = $1

                FOR UPDATE
            `,
            [id]
        )

        if (userResult.rows.length === 0) {
            throw new Error('Invalid user account.')
        }

        // Retrieve and lock the contact method.
        const contactResult = await client.query(
            `
                SELECT
                    contact_method_id,
                    contact_type,
                    contact_value,
                    is_verified

                FROM user_contact_methods

                WHERE contact_method_id = $1
                  AND user_id = $2

                FOR UPDATE
            `,
            [
                contactId,
                id
            ]
        )

        const contact = contactResult.rows[0]

        if (!contact) {
            throw new Error('Contact method not found.')
        }

        if (contact.contact_type !== 'email') {
            throw new Error(
                'Email verification is only available for email addresses.'
            )
        }

        if (contact.is_verified) {
            throw new Error(
                'This email address has already been verified.'
            )
        }

        // Prevent repeated verification requests.
        const recentRequest = await client.query(
            `
                SELECT verification_id

                FROM contact_verification_tokens

                WHERE contact_method_id = $1
                  AND created_at >
                      CURRENT_TIMESTAMP
                      - ($2 * INTERVAL '1 second')

                LIMIT 1
            `,
            [
                contactId,
                RESEND_COOLDOWN_SECONDS
            ]
        )

        if (recentRequest.rows.length > 0) {
            throw new Error(
                'Please wait one minute before requesting another verification email.'
            )
        }

        /*
         * Revoke every outstanding token.
         *
         * This includes expired tokens because the partial
         * unique index still considers unconsumed,
         * unrevoked tokens active.
         */
        await client.query(
            `
                UPDATE contact_verification_tokens

                SET revoked_at = CURRENT_TIMESTAMP

                WHERE contact_method_id = $1
                  AND consumed_at IS NULL
                  AND revoked_at IS NULL
            `,
            [contactId]
        )

        // Generate a cryptographically secure token.
        const token = randomBytes(32).toString('base64url')

        const tokenHash = hashToken(token)

        // Store only the token hash.
        await client.query(
            `
                INSERT INTO contact_verification_tokens (
                    contact_method_id,
                    token_hash,
                    expires_at
                )

                VALUES (
                    $1,
                    $2,
                    CURRENT_TIMESTAMP
                    + ($3 * INTERVAL '1 minute')
                )
            `,
            [
                contactId,
                tokenHash,
                TOKEN_EXPIRY_MINUTES
            ]
        )

        await client.query('COMMIT')

        return {
            email: contact.contact_value,
            token
        }

    } catch (error) {

        await rollbackTransaction(client)

        throw error

    } finally {

        client.release()

    }
}


/* =========================================================
REVOKE VERIFICATION TOKEN
========================================================= */

/**
 * Revoke an outstanding verification token.
 *
 * Used when email delivery fails.
 */
export async function revokeEmailVerificationToken(token) {
    if (typeof token !== 'string' || !token) {
        return false
    }

    const tokenHash = hashToken(token)

    const result = await db.query(
        `
            UPDATE contact_verification_tokens

            SET revoked_at = CURRENT_TIMESTAMP

            WHERE token_hash = $1
              AND consumed_at IS NULL
              AND revoked_at IS NULL

            RETURNING verification_id
        `,
        [tokenHash]
    )

    return result.rowCount > 0
}


/* =========================================================
CHECK VERIFICATION TOKEN
========================================================= */

/**
 * Check whether a verification token is valid.
 *
 * This function does not consume the token.
 * GET requests must not automatically verify an email
 * because email security scanners may open links.
 */
export async function getEmailVerificationDetails(token) {
    if (
        typeof token !== 'string' ||
        !/^[A-Za-z0-9_-]{40,60}$/.test(token)
    ) {
        return null
    }

    const tokenHash = hashToken(token)

    const result = await db.query(
        `
            SELECT
                verification.verification_id,
                verification.contact_method_id,
                contact.contact_value

            FROM contact_verification_tokens verification

            INNER JOIN user_contact_methods contact
                ON contact.contact_method_id =
                   verification.contact_method_id

            WHERE verification.token_hash = $1
              AND verification.consumed_at IS NULL
              AND verification.revoked_at IS NULL
              AND verification.expires_at > CURRENT_TIMESTAMP
              AND contact.contact_type = 'email'
              AND contact.is_verified = FALSE

            LIMIT 1
        `,
        [tokenHash]
    )

    return result.rows[0] || null
}


/* =========================================================
CONFIRM EMAIL VERIFICATION
========================================================= */

/**
 * Verify an email address using its token.
 *
 * The operation is transactional and single-use.
 */
export async function confirmEmailVerification(token) {
    if (
        typeof token !== 'string' ||
        !/^[A-Za-z0-9_-]{40,60}$/.test(token)
    ) {
        throw new Error(
            'This verification link is invalid or has expired.'
        )
    }

    const tokenHash = hashToken(token)

    const client = await db.connect()

    try {
        await client.query('BEGIN')

        // Lock the verification token.
        const tokenResult = await client.query(
            `
                SELECT
                    verification_id,
                    contact_method_id

                FROM contact_verification_tokens

                WHERE token_hash = $1
                  AND consumed_at IS NULL
                  AND revoked_at IS NULL
                  AND expires_at > CURRENT_TIMESTAMP

                FOR UPDATE
            `,
            [tokenHash]
        )

        const verification = tokenResult.rows[0]

        if (!verification) {
            throw new Error(
                'This verification link is invalid, expired, or has already been used.'
            )
        }

        // Lock the associated contact method.
        const contactResult = await client.query(
            `
                SELECT
                    contact_method_id,
                    contact_type,
                    is_verified

                FROM user_contact_methods

                WHERE contact_method_id = $1

                FOR UPDATE
            `,
            [verification.contact_method_id]
        )

        const contact = contactResult.rows[0]

        if (
            !contact ||
            contact.contact_type !== 'email' ||
            contact.is_verified
        ) {
            throw new Error(
                'This email address cannot be verified using this link.'
            )
        }

        // Mark the email as verified.
        await client.query(
            `
                UPDATE user_contact_methods

                SET
                    is_verified = TRUE,
                    verified_at = CURRENT_TIMESTAMP

                WHERE contact_method_id = $1
            `,
            [contact.contact_method_id]
        )

        // Consume the token.
        await client.query(
            `
                UPDATE contact_verification_tokens

                SET consumed_at = CURRENT_TIMESTAMP

                WHERE verification_id = $1
            `,
            [verification.verification_id]
        )

        // Revoke any other outstanding tokens for this contact.
        await client.query(
            `
                UPDATE contact_verification_tokens

                SET revoked_at = CURRENT_TIMESTAMP

                WHERE contact_method_id = $1
                  AND verification_id <> $2
                  AND consumed_at IS NULL
                  AND revoked_at IS NULL
            `,
            [
                contact.contact_method_id,
                verification.verification_id
            ]
        )

        await client.query('COMMIT')

        return true

    } catch (error) {

        await rollbackTransaction(client)

        throw error

    } finally {

        client.release()

    }
}
