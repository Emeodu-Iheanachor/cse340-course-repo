import db from '../../models/db.js'


/**
 * Validate and normalize selected keyword IDs.
 *
 * Accepts either a single ID or an array of IDs.
 * Removes duplicates and rejects invalid values.
 */
function normalizeSelectedKeywordIds(values) {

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
      throw new Error(
        'One or more selected service options are invalid.'
      )
    }

    return parsedId
  })

  return [...new Set(parsedIds)]
}


/**
 * Retrieve all active marketplace service categories.
 */
export async function getActiveServiceCategories() {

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
 * Retrieve active selectable options for a category.
 */
export async function getActiveCategoryKeywords(
  serviceCategoryId
) {

  const parsedCategoryId = Number(serviceCategoryId)

  if (
    !Number.isSafeInteger(parsedCategoryId) ||
    parsedCategoryId <= 0
  ) {
    throw new Error(
      'A valid service category is required.'
    )
  }

  const sql = `
    SELECT
      keyword_id,
      service_category_id,
      keyword_name,
      display_order

    FROM service_category_keywords

    WHERE service_category_id = $1
      AND is_active = TRUE

    ORDER BY
      display_order ASC,
      keyword_name ASC
  `

  const result = await db.query(
    sql,
    [parsedCategoryId]
  )

  return result.rows
}


/**
 * Retrieve approved provider services for customer preview.
 *
 * Only services that are:
 * - In the selected category
 * - Approved
 * - Available
 * - Active
 * - Owned by someone other than the customer
 *
 * are displayed.
 *
 * Private contact information is deliberately excluded.
 */
export async function getApprovedServicesByCategory(
  serviceCategoryId,
  customerId
) {

  const parsedCategoryId = Number(serviceCategoryId)
  const parsedCustomerId = Number(customerId)

  if (
    !Number.isSafeInteger(parsedCategoryId) ||
    parsedCategoryId <= 0
  ) {
    throw new Error(
      'A valid service category is required.'
    )
  }

  if (
    !Number.isSafeInteger(parsedCustomerId) ||
    parsedCustomerId <= 0
  ) {
    throw new Error(
      'A valid customer user ID is required.'
    )
  }

  const sql = `
    SELECT
      us.user_service_id,
      us.service_category_id,
      sc.category_name,
      us.service_name,
      us.description,
      us.location,
      us.service_area,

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

          FROM user_service_keywords usk

          INNER JOIN service_category_keywords sck
            ON sck.keyword_id = usk.keyword_id

          WHERE usk.user_service_id = us.user_service_id
            AND sck.is_active = TRUE
        ),
        '[]'::json
      ) AS selected_options

    FROM user_services us

    INNER JOIN service_categories sc
      ON sc.service_category_id = us.service_category_id

    WHERE us.service_category_id = $1
      AND us.user_id <> $2
      AND us.approval_status = 'approved'
      AND us.availability_status = 'available'
      AND us.is_active = TRUE
      AND sc.is_active = TRUE

    ORDER BY
      us.service_name ASC,
      us.user_service_id ASC
  `

  const result = await db.query(
    sql,
    [
      parsedCategoryId,
      parsedCustomerId
    ]
  )

  return result.rows
}


/**
 * Register a service for the authenticated provider.
 *
 * New services are always submitted with:
 *
 * availability_status = 'available'
 * approval_status = 'pending'
 * is_active = TRUE
 *
 * Administrative approval and listing status are
 * deliberately not accepted from the caller.
 *
 * Selected category options are saved in the same
 * transaction as the provider's service registration.
 */
export async function createUserService({
  user_id,
  service_category_id,
  service_name,
  description,
  location = null,
  service_area = null,
  selected_keyword_ids = []
}) {

  // --------------------------------------------------
  // 1. Validate provider and category IDs
  // --------------------------------------------------

  const parsedUserId = Number(user_id)
  const parsedCategoryId = Number(service_category_id)

  if (
    !Number.isSafeInteger(parsedUserId) ||
    parsedUserId <= 0
  ) {
    throw new Error(
      'A valid provider user ID is required.'
    )
  }

  if (
    !Number.isSafeInteger(parsedCategoryId) ||
    parsedCategoryId <= 0
  ) {
    throw new Error(
      'A valid service category is required.'
    )
  }


  // --------------------------------------------------
  // 2. Validate selected category options
  // --------------------------------------------------

  const parsedKeywordIds =
    normalizeSelectedKeywordIds(selected_keyword_ids)


  // --------------------------------------------------
  // 3. Validate and sanitize service name
  // --------------------------------------------------

  const cleanServiceName =
    typeof service_name === 'string'
      ? service_name.trim()
      : ''

  if (
    cleanServiceName.length < 3 ||
    cleanServiceName.length > 150
  ) {
    throw new Error(
      'Service name must contain between 3 and 150 characters.'
    )
  }


  // --------------------------------------------------
  // 4. Validate and sanitize description
  // --------------------------------------------------

  const cleanDescription =
    typeof description === 'string'
      ? description.trim()
      : ''

  if (
    cleanDescription.length < 20 ||
    cleanDescription.length > 5000
  ) {
    throw new Error(
      'Service description must contain between 20 and 5000 characters.'
    )
  }


  // --------------------------------------------------
  // 5. Validate optional location
  // --------------------------------------------------

  if (
    location !== null &&
    location !== undefined &&
    typeof location !== 'string'
  ) {
    throw new Error(
      'Invalid service location.'
    )
  }

  const cleanLocation =
    typeof location === 'string' && location.trim()
      ? location.trim()
      : null

  if (
    cleanLocation !== null &&
    cleanLocation.length > 200
  ) {
    throw new Error(
      'Service location cannot exceed 200 characters.'
    )
  }


  // --------------------------------------------------
  // 6. Validate optional service area
  // --------------------------------------------------

  if (
    service_area !== null &&
    service_area !== undefined &&
    typeof service_area !== 'string'
  ) {
    throw new Error(
      'Invalid service area.'
    )
  }

  const cleanServiceArea =
    typeof service_area === 'string' && service_area.trim()
      ? service_area.trim()
      : null

  if (
    cleanServiceArea !== null &&
    cleanServiceArea.length > 250
  ) {
    throw new Error(
      'Service area cannot exceed 250 characters.'
    )
  }


  // --------------------------------------------------
  // 7. Start database transaction
  // --------------------------------------------------

  const client = await db.connect()

  try {

    await client.query('BEGIN')


    // ------------------------------------------------
    // 8. Confirm that the selected category is active
    // ------------------------------------------------

    const categoryCheck = await client.query(
      `
        SELECT service_category_id
        FROM service_categories
        WHERE service_category_id = $1
          AND is_active = TRUE
        FOR SHARE
      `,
      [parsedCategoryId]
    )

    if (categoryCheck.rows.length === 0) {
      throw new Error(
        'The selected service category is unavailable.'
      )
    }


    // ------------------------------------------------
    // 9. Validate that all selected options belong
    //    to the selected active category
    // ------------------------------------------------

    if (parsedKeywordIds.length > 0) {

      const keywordCheck = await client.query(
        `
          SELECT keyword_id

          FROM service_category_keywords

          WHERE service_category_id = $1
            AND is_active = TRUE
            AND keyword_id = ANY($2::bigint[])
        `,
        [
          parsedCategoryId,
          parsedKeywordIds
        ]
      )

      if (
        keywordCheck.rows.length !== parsedKeywordIds.length
      ) {
        throw new Error(
          'Selected service options must belong to the selected category.'
        )
      }
    }


    // ------------------------------------------------
    // 10. Register the provider's service
    // ------------------------------------------------

    // Providers cannot choose their own approval status
    // or listing status.

    const sql = `
      INSERT INTO user_services (
        user_id,
        service_category_id,
        service_name,
        description,
        location,
        service_area,
        availability_status,
        approval_status,
        is_active
      )

      VALUES (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        'available',
        'pending',
        TRUE
      )

      RETURNING
        user_service_id,
        user_id,
        service_category_id,
        service_name,
        description,
        location,
        service_area,
        availability_status,
        approval_status,
        is_active,
        created_at,
        updated_at
    `

    const values = [
      parsedUserId,
      parsedCategoryId,
      cleanServiceName,
      cleanDescription,
      cleanLocation,
      cleanServiceArea
    ]

    const result = await client.query(
      sql,
      values
    )

    if (result.rows.length === 0) {
      throw new Error(
        'The service could not be registered.'
      )
    }

    const registeredService = result.rows[0]


    // ------------------------------------------------
    // 11. Save the provider's selected options
    // ------------------------------------------------

    if (parsedKeywordIds.length > 0) {

      await client.query(
        `
          INSERT INTO user_service_keywords (
            user_service_id,
            keyword_id
          )

          SELECT
            $1,
            selected.keyword_id

          FROM unnest($2::bigint[]) AS selected(keyword_id)
        `,
        [
          registeredService.user_service_id,
          parsedKeywordIds
        ]
      )
    }


    // ------------------------------------------------
    // 12. Commit transaction
    // ------------------------------------------------

    await client.query('COMMIT')

    return registeredService

  } catch (error) {

    await client.query('ROLLBACK')

    throw error

  } finally {

    client.release()

  }

}


/**
 * Retrieve services submitted by one provider.
 *
 * The provider can only retrieve services associated
 * with their own authenticated user account.
 *
 * Each service includes its selected category options.
 */
export async function getServicesByProvider(userId) {

  const parsedUserId = Number(userId)

  if (
    !Number.isSafeInteger(parsedUserId) ||
    parsedUserId <= 0
  ) {
    throw new Error(
      'A valid provider user ID is required.'
    )
  }

  const sql = `
    SELECT
      us.user_service_id,
      us.service_category_id,
      sc.category_name,
      us.service_name,
      us.description,
      us.location,
      us.service_area,
      us.availability_status,
      us.approval_status,
      us.is_active,
      us.created_at,
      us.updated_at,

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

          FROM user_service_keywords usk

          INNER JOIN service_category_keywords sck
            ON sck.keyword_id = usk.keyword_id

          WHERE usk.user_service_id = us.user_service_id
        ),
        '[]'::json
      ) AS selected_options

    FROM user_services us

    INNER JOIN service_categories sc
      ON sc.service_category_id = us.service_category_id

    WHERE us.user_id = $1

    ORDER BY
      us.created_at DESC,
      us.user_service_id DESC
  `

  const result = await db.query(
    sql,
    [parsedUserId]
  )

  return result.rows

}
