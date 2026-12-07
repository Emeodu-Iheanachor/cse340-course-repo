import db from '../../models/db.js'


/**
 * Normalize selected IDs.
 *
 * Accepts a single ID or an array of IDs.
 * Removes duplicates and rejects invalid values.
 */
function normalizeSelectedIds(values, errorMessage) {

    if (
        values === null ||
        values === undefined ||
        values === ''
    ) {
        return []
    }

    const submittedValues = Array.isArray(values)
        ? values
        : [values]

    const parsedIds = submittedValues.map(value => {

        const parsedId = Number(value)

        if (
            !Number.isSafeInteger(parsedId) ||
            parsedId <= 0
        ) {
            throw new Error(errorMessage)
        }

        return parsedId
    })

    return [...new Set(parsedIds)]
}


/**
 * Retrieve all active service categories.
 *
 * Customers can only submit requests under active categories.
 */
export async function getActiveRequestCategories() {

    const sql = `
        SELECT
            service_category_id,
            category_name,
            description,
            slug

        FROM service_categories

        WHERE is_active = TRUE

        ORDER BY category_name ASC
    `

    const result = await db.query(sql)

    return result.rows
}


/**
 * Create a customer service request.
 *
 * The request, selected options, preferred provider
 * services, and activity log are saved together in
 * one PostgreSQL transaction.
 */
export async function createServiceRequest({
    customer_id,
    service_category_id,
    request_title,
    request_description,
    location = null,
    selected_keyword_ids = [],
    preferred_service_ids = [],
    ip_address = null,
    user_agent = null
}) {

    // --------------------------------------------------
    // 1. Validate customer and category IDs
    // --------------------------------------------------

    const customerId = Number(customer_id)
    const categoryId = Number(service_category_id)

    if (
        !Number.isSafeInteger(customerId) ||
        customerId <= 0
    ) {
        throw new Error('Invalid customer account.')
    }

    if (
        !Number.isSafeInteger(categoryId) ||
        categoryId <= 0
    ) {
        throw new Error('Invalid service category.')
    }


    // --------------------------------------------------
    // 2. Normalize selected category options
    // --------------------------------------------------

    const selectedKeywordIds = normalizeSelectedIds(
        selected_keyword_ids,
        'One or more selected service options are invalid.'
    )


    // --------------------------------------------------
    // 3. Normalize preferred provider service IDs
    // --------------------------------------------------

    const preferredServiceIds = normalizeSelectedIds(
        preferred_service_ids,
        'One or more preferred provider services are invalid.'
    )


    // --------------------------------------------------
    // 4. Validate request title
    // --------------------------------------------------

    const title =
        typeof request_title === 'string'
            ? request_title.trim()
            : ''

    if (
        title.length < 5 ||
        title.length > 150
    ) {
        throw new Error(
            'Request title must contain between 5 and 150 characters.'
        )
    }


    // --------------------------------------------------
    // 5. Validate request description
    // --------------------------------------------------

    const description =
        typeof request_description === 'string'
            ? request_description.trim()
            : ''

    if (
        description.length < 20 ||
        description.length > 5000
    ) {
        throw new Error(
            'Request description must contain between 20 and 5000 characters.'
        )
    }


    // --------------------------------------------------
    // 6. Validate optional location
    // --------------------------------------------------

    if (
        location !== null &&
        location !== undefined &&
        typeof location !== 'string'
    ) {
        throw new Error('Invalid service location.')
    }

    const serviceLocation =
        typeof location === 'string'
            ? location.trim() || null
            : null

    if (
        serviceLocation !== null &&
        serviceLocation.length > 200
    ) {
        throw new Error(
            'Location cannot exceed 200 characters.'
        )
    }


    // --------------------------------------------------
    // 7. Start database transaction
    // --------------------------------------------------

    const client = await db.connect()

    try {

        await client.query('BEGIN')


        // ------------------------------------------------
        // 8. Verify that the selected category is active
        // ------------------------------------------------

        const categoryResult = await client.query(
            `
                SELECT
                    service_category_id,
                    category_name

                FROM service_categories

                WHERE service_category_id = $1
                  AND is_active = TRUE

                FOR SHARE
            `,
            [categoryId]
        )

        const category = categoryResult.rows[0]

        if (!category) {
            throw new Error(
                'The selected service category is unavailable.'
            )
        }


        // ------------------------------------------------
        // 9. Validate selected category options
        // ------------------------------------------------

        if (selectedKeywordIds.length > 0) {

            const keywordResult = await client.query(
                `
                    SELECT keyword_id

                    FROM service_category_keywords

                    WHERE service_category_id = $1
                      AND is_active = TRUE
                      AND keyword_id = ANY($2::bigint[])
                `,
                [
                    categoryId,
                    selectedKeywordIds
                ]
            )

            if (
                keywordResult.rows.length !== selectedKeywordIds.length
            ) {
                throw new Error(
                    'Selected service options must belong to the selected category.'
                )
            }
        }


        // ------------------------------------------------
        // 10. Validate preferred provider services
        // ------------------------------------------------

        if (preferredServiceIds.length > 0) {

            const preferredServicesResult = await client.query(
                `
                    SELECT
                        us.user_service_id

                    FROM user_services us

                    WHERE us.user_service_id = ANY($1::bigint[])
                      AND us.service_category_id = $2
                      AND us.user_id <> $3
                      AND us.approval_status = 'approved'
                      AND us.availability_status = 'available'
                      AND us.is_active = TRUE

                    FOR SHARE OF us
                `,
                [
                    preferredServiceIds,
                    categoryId,
                    customerId
                ]
            )

            if (
                preferredServicesResult.rows.length !==
                preferredServiceIds.length
            ) {
                throw new Error(
                    'Selected preferred services must be approved, available services in the selected category.'
                )
            }
        }


        // ------------------------------------------------
        // 11. Create the customer service request
        // ------------------------------------------------

        // request_status defaults to 'open'.

        const requestResult = await client.query(
            `
                INSERT INTO service_requests (
                    customer_id,
                    service_category_id,
                    request_title,
                    request_description,
                    location
                )

                VALUES ($1, $2, $3, $4, $5)

                RETURNING
                    request_id,
                    customer_id,
                    service_category_id,
                    request_title,
                    request_description,
                    location,
                    request_status,
                    created_at
            `,
            [
                customerId,
                categoryId,
                title,
                description,
                serviceLocation
            ]
        )

        const serviceRequest = requestResult.rows[0]


        // ------------------------------------------------
        // 12. Save the customer's selected options
        // ------------------------------------------------

        if (selectedKeywordIds.length > 0) {

            await client.query(
                `
                    INSERT INTO service_request_keywords (
                        request_id,
                        keyword_id
                    )

                    SELECT
                        $1,
                        selected.keyword_id

                    FROM unnest($2::bigint[])
                        AS selected(keyword_id)
                `,
                [
                    serviceRequest.request_id,
                    selectedKeywordIds
                ]
            )
        }


        // ------------------------------------------------
        // 13. Save preferred provider services
        // ------------------------------------------------

        if (preferredServiceIds.length > 0) {

            await client.query(
                `
                    INSERT INTO service_request_preferred_services (
                        request_id,
                        user_service_id
                    )

                    SELECT
                        $1,
                        selected.user_service_id

                    FROM unnest($2::bigint[])
                        AS selected(user_service_id)
                `,
                [
                    serviceRequest.request_id,
                    preferredServiceIds
                ]
            )
        }


        // ------------------------------------------------
        // 14. Record the successful customer submission
        // ------------------------------------------------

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
                customerId,
                'SERVICE_REQUEST_SUBMITTED',
                `Customer submitted service request "${title}" (Request ID: ${serviceRequest.request_id}) under category "${category.category_name}".`,
                ip_address,
                user_agent
            ]
        )


        // ------------------------------------------------
        // 15. Commit transaction
        // ------------------------------------------------

        await client.query('COMMIT')

        return serviceRequest

    } catch (error) {

        try {
            await client.query('ROLLBACK')
        } catch (rollbackError) {
            console.error(
                'Service request rollback failed:',
                rollbackError.message
            )
        }

        throw error

    } finally {

        client.release()

    }

}


/**
 * Retrieve service requests belonging to one customer.
 *
 * Customers can only retrieve their own requests.
 *
 * Each request includes:
 * - Selected category options.
 * - Preferred provider services.
 */
export async function getServiceRequestsByCustomer(customerId) {

    const id = Number(customerId)

    if (
        !Number.isSafeInteger(id) ||
        id <= 0
    ) {
        throw new Error('Invalid customer ID.')
    }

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
            sr.updated_at,

            sc.category_name,

            COALESCE(
                (
                    SELECT json_agg(
                        json_build_object(
                            'keyword_id', sck.keyword_id,
                            'keyword_name', sck.keyword_name
                        )
                        ORDER BY
                            sck.display_order ASC,
                            sck.keyword_name ASC
                    )

                    FROM service_request_keywords srk

                    INNER JOIN service_category_keywords sck
                        ON sck.keyword_id = srk.keyword_id

                    WHERE srk.request_id = sr.request_id
                ),
                '[]'::json
            ) AS selected_options,

            COALESCE(
                (
                    SELECT json_agg(
                        json_build_object(
                            'user_service_id', us.user_service_id,
                            'service_name', us.service_name,
                            'description', us.description,
                            'location', us.location,
                            'service_area', us.service_area
                        )
                        ORDER BY
                            us.service_name ASC,
                            us.user_service_id ASC
                    )

                    FROM service_request_preferred_services srps

                    INNER JOIN user_services us
                        ON us.user_service_id = srps.user_service_id

                    WHERE srps.request_id = sr.request_id
                ),
                '[]'::json
            ) AS preferred_services

        FROM service_requests sr

        INNER JOIN service_categories sc
            ON sr.service_category_id = sc.service_category_id

        WHERE sr.customer_id = $1

        ORDER BY
            sr.created_at DESC,
            sr.request_id DESC
    `

    const result = await db.query(
        sql,
        [id]
    )

    return result.rows
}
