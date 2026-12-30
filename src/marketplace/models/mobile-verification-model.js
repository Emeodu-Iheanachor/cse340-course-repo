import {
    randomInt,
    createHmac,
    timingSafeEqual
} from 'node:crypto'

import db from '../../models/db.js'


/* =========================================================
CONFIGURATION
========================================================= */

const OTP_EXPIRY_MINUTES = 5
const OTP_RESEND_COOLDOWN_SECONDS = 60
const OTP_MAX_ATTEMPTS = 5
const OTP_LENGTH = 6


/* =========================================================
VALIDATION HELPERS
========================================================= */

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
 * Validate the OTP secret.
 *
 * A dedicated secret is required to prevent attackers
 * from testing OTP guesses against a database dump.
 */
function getOtpSecret() {
    const secret = process.env.MOBILE_OTP_SECRET

    if (
        typeof secret !== 'string' ||
        secret.length < 32
    ) {
        throw new Error(
            'Mobile verification is not configured. Please configure MOBILE_OTP_SECRET.'
        )
    }

    return secret
}


/**
 * Validate a six-digit OTP.
 */
function validateOtp(otp) {
    if (
        typeof otp !== 'string' ||
        !new RegExp(`^\\d{${OTP_LENGTH}}$`).test(otp)
    ) {
        throw new Error(
            'Please enter a valid six-digit verification code.'
        )
    }

    return otp
}


/**
 * Generate a cryptographically secure six-digit OTP.
 */
function generateOtp() {
    return randomInt(100000, 1000000).toString()
}


/**
 * Generate an HMAC-SHA256 hash of an OTP.
 *
 * The raw OTP is never stored in PostgreSQL.
 */
function hashOtp(otp) {
    return createHmac(
        'sha256',
        getOtpSecret()
    )
        .update(otp)
        .digest('hex')
}


/**
 * Compare two hexadecimal hashes safely.
 *
 * Both hashes must contain exactly 64 valid
 * hexadecimal characters before comparison.
 */
function compareHashes(firstHash, secondHash) {
    if (
        typeof firstHash !== 'string' ||
        typeof secondHash !== 'string' ||
        !/^[a-f0-9]{64}$/i.test(firstHash) ||
        !/^[a-f0-9]{64}$/i.test(secondHash)
    ) {
        return false
    }

    const firstBuffer = Buffer.from(firstHash, 'hex')
    const secondBuffer = Buffer.from(secondHash, 'hex')

    if (
        firstBuffer.length !== 32 ||
        secondBuffer.length !== 32
    ) {
        return false
    }

    return timingSafeEqual(
        firstBuffer,
        secondBuffer
    )
}


/**
 * Safely roll back a transaction.
 */
async function rollbackTransaction(client) {
    try {
        await client.query('ROLLBACK')
    } catch (error) {
        console.error(
            'Mobile verification rollback failed:',
            error.message
        )
    }
}


/* =========================================================
CREATE MOBILE VERIFICATION OTP
========================================================= */

/**
 * Create a six-digit OTP for a user's mobile number.
 *
 * Requirements:
 * - The contact must belong to the user.
 * - The contact must be a mobile number.
 * - The mobile number must not already be verified.
 * - A resend cooldown must be respected.
 *
 * The raw OTP is returned once for SMS delivery.
 * Only its HMAC-SHA256 hash is stored in PostgreSQL.
 */
export async function createMobileVerificationOtp(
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

    // Check configuration before starting the transaction.
    const secret = getOtpSecret()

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

        if (contact.contact_type !== 'mobile') {
            throw new Error(
                'Mobile verification is only available for mobile numbers.'
            )
        }

        if (contact.is_verified) {
            throw new Error(
                'This mobile number has already been verified.'
            )
        }

        /*
         * Enforce the resend cooldown.
         *
         * This checks recent sends even if the previous OTP
         * was subsequently revoked after a delivery failure.
         */
        const recentRequest = await client.query(
            `
                SELECT otp_id

                FROM mobile_verification_otps

                WHERE contact_method_id = $1
                  AND last_sent_at >
                      CURRENT_TIMESTAMP
                      - ($2 * INTERVAL '1 second')

                LIMIT 1
            `,
            [
                contactId,
                OTP_RESEND_COOLDOWN_SECONDS
            ]
        )

        if (recentRequest.rows.length > 0) {
            throw new Error(
                'Please wait one minute before requesting another verification code.'
            )
        }

        /*
         * Revoke all previous active OTPs.
         *
         * This includes expired OTPs because the partial
         * unique index considers unconsumed and unrevoked
         * records active regardless of expiration.
         */
        await client.query(
            `
                UPDATE mobile_verification_otps

                SET revoked_at = CURRENT_TIMESTAMP

                WHERE contact_method_id = $1
                  AND consumed_at IS NULL
                  AND revoked_at IS NULL
            `,
            [contactId]
        )

        // Generate the OTP.
        const otp = generateOtp()

        // Hash the OTP using the dedicated secret.
        const otpHash = createHmac(
            'sha256',
            secret
        )
            .update(otp)
            .digest('hex')

        // Store only the hash.
        const insertResult = await client.query(
            `
                INSERT INTO mobile_verification_otps (
                    contact_method_id,
                    otp_hash,
                    expires_at,
                    max_attempts
                )

                VALUES (
                    $1,
                    $2,
                    CURRENT_TIMESTAMP
                    + ($3 * INTERVAL '1 minute'),
                    $4
                )

                RETURNING
                    otp_id,
                    expires_at
            `,
            [
                contactId,
                otpHash,
                OTP_EXPIRY_MINUTES,
                OTP_MAX_ATTEMPTS
            ]
        )

        await client.query('COMMIT')

        return {
            contactMethodId: contact.contact_method_id,
            mobile: contact.contact_value,
            otp,
            otpId: insertResult.rows[0].otp_id,
            expiresAt: insertResult.rows[0].expires_at
        }

    } catch (error) {

        await rollbackTransaction(client)

        throw error

    } finally {

        client.release()

    }
}


/* =========================================================
REVOKE MOBILE VERIFICATION OTP
========================================================= */

/**
 * Revoke an OTP after SMS delivery fails.
 *
 * Ownership is checked through the associated contact method.
 */
export async function revokeMobileVerificationOtp(
    userId,
    contactMethodId,
    otpId
) {
    const id = validateId(
        userId,
        'Invalid user account.'
    )

    const contactId = validateId(
        contactMethodId,
        'Invalid contact method.'
    )

    const verificationId = validateId(
        otpId,
        'Invalid verification request.'
    )

    const result = await db.query(
        `
            UPDATE mobile_verification_otps otp

            SET revoked_at = CURRENT_TIMESTAMP

            FROM user_contact_methods contact

            WHERE otp.otp_id = $1
              AND otp.contact_method_id = contact.contact_method_id
              AND contact.contact_method_id = $2
              AND contact.user_id = $3
              AND contact.contact_type = 'mobile'
              AND otp.consumed_at IS NULL
              AND otp.revoked_at IS NULL

            RETURNING otp.otp_id
        `,
        [
            verificationId,
            contactId,
            id
        ]
    )

    return result.rowCount > 0
}


/* =========================================================
CONFIRM MOBILE VERIFICATION OTP
========================================================= */

/**
 * Verify a mobile number using its six-digit OTP.
 *
 * Security features:
 * - User ownership validation.
 * - Transactional verification.
 * - Row locking.
 * - OTP expiration.
 * - Maximum verification attempts.
 * - Single-use OTPs.
 * - Secure hash comparison.
 *
 * A failed OTP attempt is committed before its error
 * is returned, ensuring attempts cannot be bypassed
 * through transaction rollback.
 */
export async function confirmMobileVerification(
    userId,
    contactMethodId,
    submittedOtp
) {
    const id = validateId(
        userId,
        'Invalid user account.'
    )

    const contactId = validateId(
        contactMethodId,
        'Invalid contact method.'
    )

    const otp = validateOtp(submittedOtp)

    // Validate configuration.
    getOtpSecret()

    const submittedHash = hashOtp(otp)

    const client = await db.connect()

    let invalidOtp = false
    let attemptsExhausted = false
    let transactionCommitted = false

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

        if (contact.contact_type !== 'mobile') {
            throw new Error(
                'Mobile verification is only available for mobile numbers.'
            )
        }

        if (contact.is_verified) {
            throw new Error(
                'This mobile number has already been verified.'
            )
        }

        // Retrieve and lock the active OTP.
        const otpResult = await client.query(
            `
                SELECT
                    otp_id,
                    otp_hash,
                    attempts,
                    max_attempts

                FROM mobile_verification_otps

                WHERE contact_method_id = $1
                  AND consumed_at IS NULL
                  AND revoked_at IS NULL
                  AND expires_at > CURRENT_TIMESTAMP
                  AND attempts < max_attempts

                ORDER BY created_at DESC, otp_id DESC

                LIMIT 1

                FOR UPDATE
            `,
            [contactId]
        )

        const verification = otpResult.rows[0]

        if (!verification) {
            throw new Error(
                'This verification code is invalid, expired, or has already been used. Please request a new code.'
            )
        }

        // Compare the submitted hash with the stored hash.
        const isValid = compareHashes(
            verification.otp_hash,
            submittedHash
        )

        if (!isValid) {

            const nextAttempts =
                Number(verification.attempts) + 1

            attemptsExhausted =
                nextAttempts >=
                Number(verification.max_attempts)

            /*
             * Increment the attempt count.
             *
             * Revoke the OTP once the maximum number
             * of attempts has been reached.
             */
            await client.query(
                `
                    UPDATE mobile_verification_otps

                    SET
                        attempts = attempts + 1,

                        revoked_at = CASE
                            WHEN attempts + 1 >= max_attempts
                            THEN CURRENT_TIMESTAMP
                            ELSE revoked_at
                        END

                    WHERE otp_id = $1
                `,
                [verification.otp_id]
            )

            invalidOtp = true

        } else {

            // Mark the mobile number as verified.
            await client.query(
                `
                    UPDATE user_contact_methods

                    SET
                        is_verified = TRUE,
                        verified_at = CURRENT_TIMESTAMP

                    WHERE contact_method_id = $1
                      AND user_id = $2
                `,
                [
                    contactId,
                    id
                ]
            )

            // Consume the OTP.
            await client.query(
                `
                    UPDATE mobile_verification_otps

                    SET consumed_at = CURRENT_TIMESTAMP

                    WHERE otp_id = $1
                `,
                [verification.otp_id]
            )

            // Revoke any other outstanding OTPs.
            await client.query(
                `
                    UPDATE mobile_verification_otps

                    SET revoked_at = CURRENT_TIMESTAMP

                    WHERE contact_method_id = $1
                      AND otp_id <> $2
                      AND consumed_at IS NULL
                      AND revoked_at IS NULL
                `,
                [
                    contactId,
                    verification.otp_id
                ]
            )

        }

        await client.query('COMMIT')

        // Record that the transaction has been committed.
        transactionCommitted = true

        /*
         * Throw verification errors only after committing.
         *
         * This preserves failed verification attempts
         * instead of allowing them to be rolled back.
         */
        if (invalidOtp) {

            if (attemptsExhausted) {
                throw new Error(
                    'You have exceeded the maximum verification attempts. Please request a new verification code.'
                )
            }

            throw new Error(
                'The verification code you entered is incorrect.'
            )
        }

        return true

    } catch (error) {

        // Roll back only if the transaction was not committed.
        if (!transactionCommitted) {
            await rollbackTransaction(client)
        }

        throw error

    } finally {

        client.release()

    }
}
