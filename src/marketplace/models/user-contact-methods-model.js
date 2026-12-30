import db from '../../models/db.js'


/* =========================================================
VALIDATION HELPERS
========================================================= */

/**
 * Validate a user ID.
 */
function validateUserId(userId) {
    const id = Number(userId)

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new Error('Invalid user account.')
    }

    return id
}


/**
 * Validate a contact method ID.
 */
function validateContactMethodId(contactMethodId) {
    const id = Number(contactMethodId)

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new Error('Invalid contact method.')
    }

    return id
}


/**
 * Validate contact type.
 */
function validateContactType(contactType) {
    if (
        typeof contactType !== 'string' ||
        !['email', 'mobile'].includes(
            contactType.trim().toLowerCase()
        )
    ) {
        throw new Error('Please select a valid contact type.')
    }

    return contactType.trim().toLowerCase()
}


/**
 * Validate and normalize contact value.
 */
function validateContactValue(contactValue, contactType) {
    if (typeof contactValue !== 'string') {
        throw new Error('Please provide a valid contact value.')
    }

    const value = contactValue.trim()

    if (!value) {
        throw new Error('Contact value cannot be empty.')
    }

    if (value.length > 255) {
        throw new Error(
            'Contact value cannot exceed 255 characters.'
        )
    }

    // Email validation.
    if (contactType === 'email') {
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

        if (!emailPattern.test(value)) {
            throw new Error('Please enter a valid email address.')
        }

        return value.toLowerCase()
    }

    // Mobile number validation.
    if (contactType === 'mobile') {
        const mobilePattern = /^\+?[0-9\s().-]{7,25}$/

        const digitCount = value.replace(/\D/g, '').length

        if (!mobilePattern.test(value) || digitCount < 7) {
            throw new Error('Please enter a valid mobile number.')
        }

        return value
    }

    throw new Error('Invalid contact type.')
}


/**
 * Convert the primary-contact form value into a boolean.
 */
function isPrimaryRequested(value) {
    return (
        value === true ||
        value === 'true' ||
        value === 'on'
    )
}


/**
 * Translate PostgreSQL duplicate-contact errors.
 */
function translateDatabaseError(error) {
    if (error.code === '23505') {
        return new Error(
            'This contact method already exists in your account.'
        )
    }

    return error
}


/**
 * Safely roll back a transaction.
 */
async function rollbackTransaction(client) {
    try {
        await client.query('ROLLBACK')
    } catch (error) {
        console.error(
            'Contact method transaction rollback failed:',
            error.message
        )
    }
}


/* =========================================================
RETRIEVE CONTACT METHODS
========================================================= */

/**
 * Retrieve all contact methods belonging to a user.
 */
export async function getContactMethodsByUser(userId) {
    const id = validateUserId(userId)

    const sql = `
        SELECT
            contact_method_id,
            user_id,
            contact_type,
            contact_value,
            is_primary,
            is_verified,
            verified_at,
            created_at

        FROM user_contact_methods

        WHERE user_id = $1

        ORDER BY
            contact_type ASC,
            is_primary DESC,
            created_at ASC,
            contact_method_id ASC
    `

    const result = await db.query(sql, [id])

    return result.rows
}


/**
 * Retrieve one contact method belonging to a specific user.
 *
 * Ownership is enforced through both user_id
 * and contact_method_id.
 */
export async function getContactMethodById(
    userId,
    contactMethodId
) {
    const id = validateUserId(userId)

    const contactId = validateContactMethodId(
        contactMethodId
    )

    const sql = `
        SELECT
            contact_method_id,
            user_id,
            contact_type,
            contact_value,
            is_primary,
            is_verified,
            verified_at,
            created_at

        FROM user_contact_methods

        WHERE contact_method_id = $1
          AND user_id = $2
    `

    const result = await db.query(
        sql,
        [contactId, id]
    )

    return result.rows[0] || null
}


/* =========================================================
CREATE CONTACT METHOD
========================================================= */

/**
 * Create a new contact method.
 *
 * If the user does not already have a primary contact
 * of the selected type, the new contact becomes primary.
 *
 * If the user explicitly selects the new contact as primary,
 * the previous primary contact of that type is demoted.
 *
 * The operation is transactional.
 */
export async function createContactMethod({
    user_id,
    contact_type,
    contact_value,
    is_primary = false
}) {
    const userId = validateUserId(user_id)

    const contactType = validateContactType(
        contact_type
    )

    const contactValue = validateContactValue(
        contact_value,
        contactType
    )

    const requestedPrimary = isPrimaryRequested(
        is_primary
    )

    const client = await db.connect()

    try {
        await client.query('BEGIN')

        // Lock the user record to serialize contact changes.
        const userResult = await client.query(
            `
                SELECT user_id

                FROM users

                WHERE user_id = $1

                FOR UPDATE
            `,
            [userId]
        )

        if (userResult.rows.length === 0) {
            throw new Error('Invalid user account.')
        }

        // Check whether this contact type already has a primary.
        const primaryResult = await client.query(
            `
                SELECT contact_method_id

                FROM user_contact_methods

                WHERE user_id = $1
                  AND contact_type = $2
                  AND is_primary = TRUE

                FOR UPDATE
            `,
            [
                userId,
                contactType
            ]
        )

        const shouldBePrimary =
            requestedPrimary ||
            primaryResult.rows.length === 0

        /*
         * If the new contact should be primary,
         * remove the existing primary designation first.
         *
         * This prevents violation of:
         * idx_one_primary_contact_per_type
         */
        if (
            shouldBePrimary &&
            primaryResult.rows.length > 0
        ) {
            await client.query(
                `
                    UPDATE user_contact_methods

                    SET is_primary = FALSE

                    WHERE user_id = $1
                      AND contact_type = $2
                      AND is_primary = TRUE
                `,
                [
                    userId,
                    contactType
                ]
            )
        }

        // Insert the new contact method.
        const insertResult = await client.query(
            `
                INSERT INTO user_contact_methods (
                    user_id,
                    contact_type,
                    contact_value,
                    is_primary
                )

                VALUES ($1, $2, $3, $4)

                RETURNING
                    contact_method_id,
                    user_id,
                    contact_type,
                    contact_value,
                    is_primary,
                    is_verified,
                    verified_at,
                    created_at
            `,
            [
                userId,
                contactType,
                contactValue,
                shouldBePrimary
            ]
        )

        await client.query('COMMIT')

        return insertResult.rows[0]

    } catch (error) {

        await rollbackTransaction(client)

        throw translateDatabaseError(error)

    } finally {

        client.release()

    }
}


/* =========================================================
UPDATE CONTACT METHOD
========================================================= */

/**
 * Update the value of an existing contact method.
 *
 * The contact type and primary status remain unchanged.
 *
 * If the contact value changes:
 * - Email verification is reset.
 * - The previous verified_at timestamp is cleared.
 * - Outstanding email verification tokens are revoked.
 *
 * If the normalized value remains unchanged:
 * - Existing verification is preserved.
 *
 * The operation is transactional.
 */
export async function updateContactMethod(
    userId,
    contactMethodId,
    contactValue
) {
    const id = validateUserId(userId)

    const contactId = validateContactMethodId(
        contactMethodId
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
        const existingResult = await client.query(
            `
                SELECT
                    contact_method_id,
                    contact_type,
                    contact_value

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

        const existingContact = existingResult.rows[0]

        if (!existingContact) {
            throw new Error('Contact method not found.')
        }

        // Validate and normalize the updated contact value.
        const value = validateContactValue(
            contactValue,
            existingContact.contact_type
        )

        /*
         * Normalize the existing value before comparison.
         *
         * Email addresses are stored and compared in lowercase.
         * This prevents a casing-only change from unnecessarily
         * resetting email verification.
         *
         * Mobile numbers retain their existing formatting rules.
         */
        const existingValue =
            existingContact.contact_type === 'email'
                ? existingContact.contact_value.trim().toLowerCase()
                : existingContact.contact_value.trim()

        const valueChanged = existingValue !== value

        /*
         * Explicitly cast the parameters to avoid PostgreSQL
         * inferring inconsistent types for repeated parameters.
         *
         * Primary status and contact type remain unchanged.
         *
         * Verification is reset only when the normalized
         * contact value actually changes.
         */
        const updateResult = await client.query(
            `
                UPDATE user_contact_methods

                SET
                    contact_value = $1::VARCHAR(255),

                    is_verified = CASE
                        WHEN $4::BOOLEAN
                        THEN FALSE
                        ELSE is_verified
                    END,

                    verified_at = CASE
                        WHEN $4::BOOLEAN
                        THEN NULL
                        ELSE verified_at
                    END

                WHERE contact_method_id = $2
                  AND user_id = $3

                RETURNING
                    contact_method_id,
                    user_id,
                    contact_type,
                    contact_value,
                    is_primary,
                    is_verified,
                    verified_at,
                    created_at
            `,
            [
                value,
                contactId,
                id,
                valueChanged
            ]
        )

        const updatedContact = updateResult.rows[0]

        if (!updatedContact) {
            throw new Error('Contact method update failed.')
        }

       /*
         * Revoke outstanding verification records whenever
         * the contact value changes.
         *
         * This prevents verification tokens or OTPs issued
         * for the previous contact value from verifying
         * the updated contact value.
         */

        if (valueChanged) {

            if (existingContact.contact_type === 'email') {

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

            } else if (
                existingContact.contact_type === 'mobile'
            ) {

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

            }

        }

        await client.query('COMMIT')

        return updatedContact

    } catch (error) {

        await rollbackTransaction(client)

        throw translateDatabaseError(error)

    } finally {

        client.release()

    }
}

/* =========================================================
SET PRIMARY CONTACT METHOD
========================================================= */

/**
 * Set a contact method as primary.
 *
 * Only one primary email and one primary mobile number
 * are allowed per user.
 */
export async function setPrimaryContactMethod(
    userId,
    contactMethodId
) {
    const id = validateUserId(userId)

    const contactId = validateContactMethodId(
        contactMethodId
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

        // Confirm ownership of the selected contact.
        const contactResult = await client.query(
            `
                SELECT
                    contact_method_id,
                    contact_type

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

        // Demote the existing primary contact of this type.
        await client.query(
            `
                UPDATE user_contact_methods

                SET is_primary = FALSE

                WHERE user_id = $1
                  AND contact_type = $2
                  AND is_primary = TRUE
            `,
            [
                id,
                contact.contact_type
            ]
        )

        // Promote the selected contact.
        const updateResult = await client.query(
            `
                UPDATE user_contact_methods

                SET is_primary = TRUE

                WHERE contact_method_id = $1
                  AND user_id = $2

                RETURNING
                    contact_method_id,
                    user_id,
                    contact_type,
                    contact_value,
                    is_primary
            `,
            [
                contactId,
                id
            ]
        )

        await client.query('COMMIT')

        return updateResult.rows[0]

    } catch (error) {

        await rollbackTransaction(client)

        throw error

    } finally {

        client.release()

    }
}


/* =========================================================
DELETE CONTACT METHOD
========================================================= */

/**
 * Delete a contact method.
 *
 * If the deleted contact was primary, the oldest remaining
 * contact of the same type becomes primary automatically.
 *
 * If no other contact exists, no primary is assigned.
 */
export async function deleteContactMethod(
    userId,
    contactMethodId
) {
    const id = validateUserId(userId)

    const contactId = validateContactMethodId(
        contactMethodId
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

        // Retrieve the contact method before deleting it.
        const contactResult = await client.query(
            `
                SELECT
                    contact_method_id,
                    contact_type,
                    is_primary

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

        // Delete only the authenticated user's contact method.
        await client.query(
            `
                DELETE FROM user_contact_methods

                WHERE contact_method_id = $1
                  AND user_id = $2
            `,
            [
                contactId,
                id
            ]
        )

        /*
         * If the deleted contact was primary,
         * promote the oldest remaining contact of the same type.
         */
        if (contact.is_primary) {

            const replacementResult = await client.query(
                `
                    SELECT contact_method_id

                    FROM user_contact_methods

                    WHERE user_id = $1
                      AND contact_type = $2

                    ORDER BY
                        created_at ASC,
                        contact_method_id ASC

                    LIMIT 1

                    FOR UPDATE
                `,
                [
                    id,
                    contact.contact_type
                ]
            )

            const replacement = replacementResult.rows[0]

            if (replacement) {
                await client.query(
                    `
                        UPDATE user_contact_methods

                        SET is_primary = TRUE

                        WHERE contact_method_id = $1
                          AND user_id = $2
                    `,
                    [
                        replacement.contact_method_id,
                        id
                    ]
                )
            }
        }

        await client.query('COMMIT')

        return true

    } catch (error) {

        await rollbackTransaction(client)

        throw error

    } finally {

        client.release()

    }
}
