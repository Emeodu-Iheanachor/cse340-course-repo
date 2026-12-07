import db from '../../models/db.js'


/* =========================================================
LOCATION MATCHING
========================================================= */

/**
 * Normalize a location into comparable words.
 */
function normalizeLocation(location) {

    if (typeof location !== 'string') {
        return ''
    }

    return location
        .toLowerCase()
        .replace(/\blocal\s+government\s+area\b/g, ' ')
        .replace(/\blocal\s+govt\.?\s+area\b/g, ' ')
        .replace(/\blga\b/g, ' ')
        .replace(/\bstate\b/g, ' ')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .replace(/\s+/g, ' ')

}


/**
 * Extract the region/state from a location.
 */
function extractLocationRegion(location) {

    if (typeof location !== 'string') {
        return ''
    }

    const parts = location.split(',')

    if (parts.length < 2) {
        return ''
    }

    return normalizeLocation(parts[1])

}


/**
 * Check whether a locality is explicitly covered
 * by a provider's service area.
 */
function serviceAreaCoversLocality(
    serviceArea,
    locality
) {

    if (!serviceArea || !locality) {
        return false
    }

    const normalizedArea = normalizeLocation(serviceArea)

    const normalizedLocality = normalizeLocation(locality)

    if (!normalizedArea || !normalizedLocality) {
        return false
    }

    const areaWords = normalizedArea.split(' ')

    const localityWords = normalizedLocality.split(' ')

    if (localityWords.length === 0) {
        return false
    }

    for (
        let index = 0;
        index <= areaWords.length - localityWords.length;
        index++
    ) {

        const candidate = areaWords
            .slice(index, index + localityWords.length)
            .join(' ')

        if (candidate === normalizedLocality) {
            return true
        }

    }

    return false

}


/**
 * Check whether provider and customer locations match.
 *
 * Broad substring matching is deliberately avoided.
 */
function locationsMatch(
    requestLocation,
    providerLocation,
    providerServiceArea
) {

    if (
        typeof requestLocation !== 'string' ||
        !requestLocation.trim()
    ) {
        return true
    }

    const requestedParts = requestLocation.split(',')

    const providerParts =
        typeof providerLocation === 'string'
            ? providerLocation.split(',')
            : []

    const requestedLocality =
        normalizeLocation(requestedParts[0])

    const providerLocality =
        normalizeLocation(providerParts[0])

    const requestedRegion =
        extractLocationRegion(requestLocation)

    const providerRegion =
        extractLocationRegion(providerLocation)

    // Never allow service-area matching across conflicting regions.
    if (
        requestedRegion &&
        providerRegion &&
        requestedRegion !== providerRegion
    ) {
        return false
    }

    // Exact locality match.
    if (
        requestedLocality &&
        providerLocality &&
        requestedLocality === providerLocality
    ) {
        return true
    }

    // The declared service area must explicitly cover the locality.
    return serviceAreaCoversLocality(
        providerServiceArea,
        requestedParts[0]
    )

}


/* =========================================================
ADMINISTRATOR REQUESTS
========================================================= */

/**
 * Retrieve customer service requests for administrator review.
 */
export async function getAdminServiceRequests() {

    const sql = `
        SELECT
            sr.request_id,
            sr.customer_id,
            sr.service_category_id,
            sr.request_title,
            sr.request_description,
            sr.location,
            sr.request_status,
            sr.created_at,

            u.name AS customer_name,
            u.email AS customer_email,

            sc.category_name,

            COUNT(sm.match_id)::INTEGER AS match_count

        FROM service_requests sr

        INNER JOIN users u
            ON sr.customer_id = u.user_id

        INNER JOIN service_categories sc
            ON sr.service_category_id = sc.service_category_id

        LEFT JOIN service_matches sm
            ON sr.request_id = sm.request_id

        WHERE sr.request_status IN (
            'open',
            'matched'
        )

        GROUP BY
            sr.request_id,
            u.user_id,
            sc.service_category_id

        ORDER BY
            sr.created_at ASC
    `

    const result = await db.query(sql)

    return result.rows

}


/* =========================================================
ADMINISTRATOR PROVIDER MATCHING
========================================================= */

/**
 * Match eligible providers with a customer request.
 *
 * The administrator matching workflow is preserved.
 */
export async function matchProvidersToRequest({
    requestId,
    adminId,
    ip_address = null,
    user_agent = null
}) {

    const id = Number(requestId)

    const administratorId = Number(adminId)

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new Error('Invalid service request ID.')
    }

    if (
        !Number.isSafeInteger(administratorId) ||
        administratorId <= 0
    ) {
        throw new Error('Invalid administrator ID.')
    }

    const client = await db.connect()

    try {

        await client.query('BEGIN')

        const requestResult = await client.query(
            `
                SELECT
                    request_id,
                    customer_id,
                    service_category_id,
                    request_title,
                    request_description,
                    location,
                    request_status

                FROM service_requests

                WHERE request_id = $1

                FOR UPDATE
            `,
            [id]
        )

        const request = requestResult.rows[0]

        if (!request) {
            throw new Error('Service request not found.')
        }

        if (
            !['open', 'matched'].includes(
                request.request_status
            )
        ) {
            throw new Error(
                'Only open or matched requests can be matched.'
            )
        }

        const providersResult = await client.query(
            `
                SELECT
                    us.user_service_id,
                    us.user_id,
                    us.service_category_id,
                    us.service_name,
                    us.location,
                    us.service_area,

                    u.name AS provider_name

                FROM user_services us

                INNER JOIN users u
                    ON us.user_id = u.user_id

                WHERE us.service_category_id = $1

                  AND us.user_id <> $2

                  AND us.approval_status = 'approved'

                  AND us.availability_status = 'available'

                  AND us.is_active = TRUE

                ORDER BY us.created_at ASC

                FOR SHARE OF us
            `,
            [
                request.service_category_id,
                request.customer_id
            ]
        )

        const eligibleProviders =
            providersResult.rows.filter(provider =>
                locationsMatch(
                    request.location,
                    provider.location,
                    provider.service_area
                )
            )

        let newMatches = 0

        for (const provider of eligibleProviders) {

            const matchResult = await client.query(
                `
                    INSERT INTO service_matches (
                        request_id,
                        user_service_id,
                        match_status
                    )

                    VALUES ($1, $2, 'pending')

                    ON CONFLICT (
                        request_id,
                        user_service_id
                    )
                    DO NOTHING

                    RETURNING match_id
                `,
                [
                    id,
                    provider.user_service_id
                ]
            )

            if (matchResult.rowCount === 1) {
                newMatches++
            }

        }

        const countResult = await client.query(
            `
                SELECT COUNT(*)::INTEGER AS total_matches

                FROM service_matches

                WHERE request_id = $1
            `,
            [id]
        )

        const totalMatches =
            countResult.rows[0].total_matches

        if (totalMatches > 0) {

            await client.query(
                `
                    UPDATE service_requests

                    SET
                        request_status = 'matched',
                        updated_at = NOW()

                    WHERE request_id = $1
                      AND request_status = 'open'
                `,
                [id]
            )

        }

        const action =
            totalMatches > 0
                ? 'SERVICE_MATCHING_COMPLETED'
                : 'SERVICE_MATCHING_NO_RESULTS'

        const description =
            totalMatches > 0
                ? `Administrator ${administratorId} processed matching for request ${id} ("${request.request_title}"). ${newMatches} new match(es) created. Total matches: ${totalMatches}.`
                : `Administrator ${administratorId} attempted provider matching for request ${id} ("${request.request_title}"), but no eligible providers were found.`

        await client.query(
            `
                INSERT INTO activity_logs (
                    user_id,
                    action,
                    description,
                    ip_address,
                    user_agent
                )

                VALUES ($1, $2, $3, $4, $5)
            `,
            [
                administratorId,
                action,
                description,
                ip_address,
                user_agent
            ]
        )

        await client.query('COMMIT')

        return {
            requestId: id,
            requestTitle: request.request_title,
            newMatches,
            totalMatches,
            eligibleProviders: eligibleProviders.length
        }

    } catch (error) {

        try {
            await client.query('ROLLBACK')
        } catch (rollbackError) {
            console.error(
                'Service matching rollback failed:',
                rollbackError.message
            )
        }

        throw error

    } finally {

        client.release()

    }

}


/* =========================================================
PROVIDER MATCH DASHBOARD
========================================================= */

/**
 * Retrieve matches assigned to the authenticated provider.
 *
 * Ownership is enforced using user_services.user_id.
 */
export async function getProviderMatches(userId) {

    const id = Number(userId)

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new Error('Invalid provider account.')
    }

    const sql = `
        SELECT
            sm.match_id,
            sm.request_id,
            sm.match_status,
            sm.matched_at,
            sm.responded_at,

            us.user_service_id,
            us.service_name,

            sr.request_title,
            sr.request_description,
            sr.location AS customer_location,
            sr.created_at AS request_created_at,

            sc.category_name,

            customer.name AS customer_name

        FROM service_matches sm

        INNER JOIN user_services us
            ON sm.user_service_id = us.user_service_id

        INNER JOIN service_requests sr
            ON sm.request_id = sr.request_id

        INNER JOIN service_categories sc
            ON sr.service_category_id = sc.service_category_id

        INNER JOIN users customer
            ON sr.customer_id = customer.user_id

        WHERE us.user_id = $1

        ORDER BY sm.matched_at DESC
    `

    const result = await db.query(sql, [id])

    return result.rows

}


/* =========================================================
PROVIDER ACCEPT / DECLINE MATCH
========================================================= */

/**
 * Accept or decline a provider match.
 *
 * Database ownership checks prevent a provider from
 * responding to another provider's match.
 *
 * Only pending or notified matches can be changed.
 */
export async function respondToServiceMatch({
    userId,
    matchId,
    response,
    ip_address = null,
    user_agent = null
}) {

    const providerId = Number(userId)

    const id = Number(matchId)

    const actionResponse =
        typeof response === 'string'
            ? response.toLowerCase()
            : ''

    if (
        !Number.isSafeInteger(providerId) ||
        providerId <= 0
    ) {
        throw new Error('Invalid provider account.')
    }

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new Error('Invalid match ID.')
    }

    if (!['accepted', 'declined'].includes(actionResponse)) {
        throw new Error('Invalid match response.')
    }

    const client = await db.connect()

    try {

        await client.query('BEGIN')

        // Lock the match and verify provider ownership.
        const matchResult = await client.query(
            `
                SELECT
                    sm.match_id,
                    sm.request_id,
                    sm.match_status,

                    us.user_service_id,
                    us.user_id,

                    sr.request_title

                FROM service_matches sm

                INNER JOIN user_services us
                    ON sm.user_service_id = us.user_service_id

                INNER JOIN service_requests sr
                    ON sm.request_id = sr.request_id

                WHERE sm.match_id = $1
                  AND us.user_id = $2

                FOR UPDATE OF sm
            `,
            [
                id,
                providerId
            ]
        )

        const match = matchResult.rows[0]

        if (!match) {
            throw new Error('Service match not found.')
        }

        if (
            !['pending', 'notified'].includes(
                match.match_status
            )
        ) {
            throw new Error(
                'This service match has already been responded to.'
            )
        }

        // Update the match.
        const updateResult = await client.query(
            `
                UPDATE service_matches

                SET
                    match_status = $1,
                    responded_at = CURRENT_TIMESTAMP

                WHERE match_id = $2

                  AND match_status IN (
                      'pending',
                      'notified'
                  )

                RETURNING
                    match_id,
                    match_status,
                    responded_at
            `,
            [
                actionResponse,
                id
            ]
        )

        if (updateResult.rowCount !== 1) {
            throw new Error(
                'This service match has already been responded to.'
            )
        }

        const action =
            actionResponse === 'accepted'
                ? 'SERVICE_MATCH_ACCEPTED'
                : 'SERVICE_MATCH_DECLINED'

        const description =
            `Provider ${providerId} ${actionResponse} service match ${id} for request ${match.request_id} ("${match.request_title}").`

        await client.query(
            `
                INSERT INTO activity_logs (
                    user_id,
                    action,
                    description,
                    ip_address,
                    user_agent
                )

                VALUES ($1, $2, $3, $4, $5)
            `,
            [
                providerId,
                action,
                description,
                ip_address,
                user_agent
            ]
        )

        await client.query('COMMIT')

        return updateResult.rows[0]

    } catch (error) {

        try {
            await client.query('ROLLBACK')
        } catch (rollbackError) {
            console.error(
                'Match response rollback failed:',
                rollbackError.message
            )
        }

        throw error

    } finally {

        client.release()

    }

}


/* =========================================================
CUSTOMER MATCH DASHBOARD
========================================================= */

/**
 * Retrieve matches for one service request.
 *
 * The request must belong to the authenticated customer.
 *
 * Provider contact information is returned only when:
 * 1. The match is accepted.
 * 2. The contact method is verified.
 */
export async function getCustomerRequestMatches(
    customerId,
    requestId
) {

    const userId = Number(customerId)

    const id = Number(requestId)

    if (!Number.isSafeInteger(userId) || userId <= 0) {
        throw new Error('Invalid customer account.')
    }

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new Error('Invalid service request ID.')
    }

    // Verify ownership before retrieving matches.
    const requestResult = await db.query(
        `
            SELECT
                sr.request_id,
                sr.customer_id,
                sr.request_title,
                sr.request_description,
                sr.location,
                sr.request_status,
                sr.created_at,

                sc.category_name

            FROM service_requests sr

            INNER JOIN service_categories sc
                ON sr.service_category_id = sc.service_category_id

            WHERE sr.request_id = $1
              AND sr.customer_id = $2
        `,
        [
            id,
            userId
        ]
    )

    const request = requestResult.rows[0]

    if (!request) {
        throw new Error('Service request not found.')
    }

    const matchesResult = await db.query(
        `
            SELECT
                sm.match_id,
                sm.match_status,
                sm.matched_at,
                sm.responded_at,

                us.service_name,
                us.description AS service_description,
                us.location AS provider_location,
                us.service_area,

                provider.name AS provider_name,

                CASE
                    WHEN sm.match_status = 'accepted'
                    THEN COALESCE(
                        (
                            SELECT json_agg(
                                json_build_object(
                                    'contact_method_id',
                                    ucm.contact_method_id,
                                    'contact_type',
                                    ucm.contact_type,
                                    'contact_value',
                                    ucm.contact_value,
                                    'is_primary',
                                    ucm.is_primary
                                )
                                ORDER BY
                                    ucm.is_primary DESC,
                                    ucm.created_at ASC
                            )

                            FROM user_contact_methods ucm

                            WHERE ucm.user_id = provider.user_id
                              AND ucm.is_verified = TRUE
                        ),
                        '[]'::json
                    )

                    ELSE '[]'::json
                END AS verified_contacts

            FROM service_matches sm

            INNER JOIN user_services us
                ON sm.user_service_id = us.user_service_id

            INNER JOIN users provider
                ON us.user_id = provider.user_id

            WHERE sm.request_id = $1

            ORDER BY sm.matched_at DESC
        `,
        [id]
    )

    return {
        request,
        matches: matchesResult.rows
    }

}
