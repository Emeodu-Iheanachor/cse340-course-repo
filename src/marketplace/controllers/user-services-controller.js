import {
  getActiveServiceCategories,
  getActiveCategoryKeywords,
  createUserService,
  getServicesByProvider
} from '../models/user-services-model.js'

import {
  createActivityLog
} from '../../models/activity-model.js'


/**
 * Display the provider service registration form.
 */
export async function showServiceRegistrationForm(req, res, next) {

  try {

    const categories = await getActiveServiceCategories()

    return res.render('marketplace/service-registration', {
      title: 'Register a Service',
      categories
    })

  } catch (error) {

    next(error)

  }

}


/**
 * Return active service options for a selected category.
 *
 * This endpoint supports the category-specific searchable
 * multi-select field on the provider registration form.
 */
export async function getCategoryOptions(req, res, next) {

  try {

    const categoryId = Number(req.params.categoryId)

    if (
      !Number.isSafeInteger(categoryId) ||
      categoryId <= 0
    ) {

      return res.status(400).json({
        success: false,
        message: 'Please select a valid service category.'
      })

    }

    const options = await getActiveCategoryKeywords(categoryId)

    return res.status(200).json({

      success: true,

      options

    })

  } catch (error) {

    console.error(
      'Error retrieving category service options:',
      error
    )

    return next(error)

  }

}


/**
 * Process a provider's service registration.
 *
 * The authenticated session determines the service owner.
 *
 * New services are always registered with:
 * - availability_status = available
 * - approval_status = pending
 * - is_active = TRUE
 *
 * Providers cannot assign their own approval status.
 */
export async function processServiceRegistration(req, res, next) {

  try {

    const {
      service_category_id,
      service_name,
      description,
      location,
      service_area,
      selected_keyword_ids
    } = req.body


    // --------------------------------------------------
    // 1. Validate required input types
    // --------------------------------------------------

    if (
      typeof service_category_id !== 'string' ||
      typeof service_name !== 'string' ||
      typeof description !== 'string'
    ) {

      req.flash(
        'error',
        'Please complete all required fields.'
      )

      return res.redirect('/marketplace/register-service')

    }


    // --------------------------------------------------
    // 2. Validate required values
    // --------------------------------------------------

    if (
      !service_category_id.trim() ||
      !service_name.trim() ||
      !description.trim()
    ) {

      req.flash(
        'error',
        'Please complete all required fields.'
      )

      return res.redirect('/marketplace/register-service')

    }


    // --------------------------------------------------
    // 3. Validate optional input types
    // --------------------------------------------------

    if (
      (location !== undefined && typeof location !== 'string') ||
      (service_area !== undefined && typeof service_area !== 'string')
    ) {

      req.flash(
        'error',
        'Please provide valid service information.'
      )

      return res.redirect('/marketplace/register-service')

    }


    // --------------------------------------------------
    // 4. Validate service category ID
    // --------------------------------------------------

    const parsedCategoryId = Number(service_category_id)

    if (
      !Number.isSafeInteger(parsedCategoryId) ||
      parsedCategoryId <= 0
    ) {

      req.flash(
        'error',
        'Please select a valid service category.'
      )

      return res.redirect('/marketplace/register-service')

    }


    // --------------------------------------------------
    // 5. Validate service name
    // --------------------------------------------------

    const cleanServiceName = service_name.trim()

    if (
      cleanServiceName.length < 3 ||
      cleanServiceName.length > 150
    ) {

      req.flash(
        'error',
        'Service name must contain between 3 and 150 characters.'
      )

      return res.redirect('/marketplace/register-service')

    }


    // --------------------------------------------------
    // 6. Validate service description
    // --------------------------------------------------

    const cleanDescription = description.trim()

    if (
      cleanDescription.length < 20 ||
      cleanDescription.length > 5000
    ) {

      req.flash(
        'error',
        'Service description must contain between 20 and 5000 characters.'
      )

      return res.redirect('/marketplace/register-service')

    }


    // --------------------------------------------------
    // 7. Validate optional location
    // --------------------------------------------------

    const cleanLocation =
      typeof location === 'string'
        ? location.trim()
        : ''

    if (cleanLocation.length > 200) {

      req.flash(
        'error',
        'Service location cannot exceed 200 characters.'
      )

      return res.redirect('/marketplace/register-service')

    }


    // --------------------------------------------------
    // 8. Validate optional service area
    // --------------------------------------------------

    const cleanServiceArea =
      typeof service_area === 'string'
        ? service_area.trim()
        : ''

    if (cleanServiceArea.length > 250) {

      req.flash(
        'error',
        'Service area cannot exceed 250 characters.'
      )

      return res.redirect('/marketplace/register-service')

    }


    // --------------------------------------------------
    // 9. Obtain authenticated provider identity
    // --------------------------------------------------

    const user = req.session.user


    // --------------------------------------------------
    // 10. Register the service and selected options
    // --------------------------------------------------

    const service = await createUserService({

      user_id: user.user_id,

      service_category_id: parsedCategoryId,

      service_name: cleanServiceName,

      description: cleanDescription,

      location: cleanLocation,

      service_area: cleanServiceArea,

      selected_keyword_ids

    })


    // --------------------------------------------------
    // 11. Record service registration activity
    // --------------------------------------------------

    // Activity logging is best-effort.
    // A logging failure must not undo successful registration.

    try {

      await createActivityLog({

        user_id: user.user_id,

        action: 'SERVICE_SUBMITTED',

        description:
          `User ${user.name} registered the service "${service.service_name}" for administrator approval.`,

        ip_address: req.ip,

        user_agent: req.get('user-agent')

      })

    } catch (activityError) {

      console.error(
        'Service registration activity logging failed:',
        activityError
      )

    }


    // --------------------------------------------------
    // 12. Notify provider of successful registration
    // --------------------------------------------------

    req.flash(
      'success',
      'Your service has been submitted successfully and is awaiting administrator approval.'
    )

    return res.redirect('/marketplace/my-services')


  } catch (error) {

    console.error(
      'Error registering provider service:',
      error
    )


    // --------------------------------------------------
    // 13. Handle expected validation errors
    // --------------------------------------------------

    const validationErrors = [

      'A valid provider user ID is required.',

      'A valid service category is required.',

      'Service name must contain between 3 and 150 characters.',

      'Service description must contain between 20 and 5000 characters.',

      'Invalid service location.',

      'Service location cannot exceed 200 characters.',

      'Invalid service area.',

      'Service area cannot exceed 250 characters.',

      'The selected service category is unavailable.',

      'The service could not be registered.'

    ]


    if (validationErrors.includes(error.message)) {

      req.flash(
        'error',
        error.message
      )

      return res.redirect('/marketplace/register-service')

    }


    // Unexpected database or application errors
    // are passed to the Express error handler.

    return next(error)

  }

}


/**
 * Display services submitted by the authenticated provider.
 *
 * Providers can only retrieve their own registered services.
 */
export async function showMyServices(req, res, next) {

  try {

    const user = req.session.user

    const services = await getServicesByProvider(
      user.user_id
    )

    return res.render('marketplace/my-services', {

      title: 'My Services',

      services

    })

  } catch (error) {

    next(error)

  }

}
