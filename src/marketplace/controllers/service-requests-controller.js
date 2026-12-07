import {
    getActiveRequestCategories,
    createServiceRequest,
    getServiceRequestsByCustomer
} from '../models/service-requests-model.js'

import {
    getApprovedServicesByCategory
} from '../models/user-services-model.js'


/**
 * Display the customer service request form.
 */
export async function showServiceRequestForm(req, res, next) {
    try {
        const categories = await getActiveRequestCategories()

        return res.render('marketplace/service-request-form', {
            title: 'Request a Service',
            categories
        })

    } catch (error) {
        next(error)
    }
}


/**
 * Return approved provider services for a selected category.
 *
 * Only approved, available, active services are returned.
 * The authenticated customer's own services are excluded.
 *
 * Private provider contact information is not returned.
 */
export async function getCategoryProviders(req, res, next) {
    try {
        const categoryId = Number(req.params.categoryId)

        if (
            !Number.isSafeInteger(categoryId) ||
            categoryId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid service category.'
            })
        }

        const customer = req.session.user

        if (
            !customer ||
            !Number.isSafeInteger(Number(customer.user_id)) ||
            Number(customer.user_id) <= 0
        ) {
            return res.status(401).json({
                success: false,
                message: 'You must be logged in to view provider services.'
            })
        }

        const providers = await getApprovedServicesByCategory(
            categoryId,
            customer.user_id
        )

        return res.json({
            success: true,
            providers
        })

    } catch (error) {
        console.error(
            'Error retrieving category provider services:',
            error
        )

        return next(error)
    }
}


/**
 * Process a customer's service request.
 *
 * Supports:
 * - Category-specific service options.
 * - Multiple selected service options.
 * - Multiple preferred provider services.
 */
export async function processServiceRequest(req, res, next) {
    try {
        const {
            service_category_id,
            request_title,
            request_description,
            location,
            selected_keyword_ids,
            preferred_service_ids
        } = req.body

        // Validate required input types.
        if (
            typeof service_category_id !== 'string' ||
            typeof request_title !== 'string' ||
            typeof request_description !== 'string'
        ) {
            req.flash(
                'error',
                'Please complete all required fields.'
            )

            return res.redirect('/marketplace/request-service')
        }

        // Validate optional location.
        if (
            location !== undefined &&
            typeof location !== 'string'
        ) {
            req.flash(
                'error',
                'Please provide a valid location.'
            )

            return res.redirect('/marketplace/request-service')
        }

        // Obtain customer identity from the authenticated session.
        const customer = req.session.user

        if (!customer || !customer.user_id) {
            req.flash(
                'error',
                'Your login session is invalid. Please log in again.'
            )

            return res.redirect('/login')
        }

        // Create the service request.
        await createServiceRequest({
            customer_id: customer.user_id,
            service_category_id,
            request_title,
            request_description,
            location,

            // These may be arrays, single values, or undefined.
            // The model normalizes and validates them.
            selected_keyword_ids,
            preferred_service_ids,

            ip_address: req.ip,
            user_agent: req.get('user-agent')
        })

        req.flash(
            'success',
            'Your service request has been submitted successfully.'
        )

        return res.redirect('/marketplace/my-requests')

    } catch (error) {
        console.error(
            'Error submitting service request:',
            error
        )

        const validationErrors = [
            'Invalid customer account.',
            'Invalid service category.',
            'Request title must contain between 5 and 150 characters.',
            'Request description must contain between 20 and 5000 characters.',
            'Location cannot exceed 200 characters.',
            'Invalid service location.',
            'The selected service category is unavailable.',

            // Selected category-option validation.
            'One or more selected service options are invalid.',
            'Selected service options must belong to the selected category.',

            // Preferred provider-service validation.
            'One or more preferred provider services are invalid.',
            'Selected preferred services must be approved, available services in the selected category.'
        ]

        if (validationErrors.includes(error.message)) {
            req.flash('error', error.message)

            return res.redirect('/marketplace/request-service')
        }

        return next(error)
    }
}


/**
 * Display service requests belonging to the authenticated customer.
 */
export async function showMyServiceRequests(req, res, next) {
    try {
        const customer = req.session.user

        const requests = await getServiceRequestsByCustomer(
            customer.user_id
        )

        return res.render('marketplace/my-requests', {
            title: 'My Service Requests',
            requests
        })

    } catch (error) {
        next(error)
    }
}