import express from 'express'

import {
    requireLogin,
    requireRole
} from '../../middleware/auth.js'

import {
    showServiceCategories,
    showServiceCategory
} from '../controllers/service-categories-controller.js'

import {
    showServiceRegistrationForm,
    processServiceRegistration,
    showMyServices,
    getCategoryOptions
} from '../controllers/user-services-controller.js'

import {
    showServiceRequestForm,
    processServiceRequest,
    showMyServiceRequests,
    getCategoryProviders
} from '../controllers/service-requests-controller.js'

import {
    showPendingServices,
    showManagedServices,
    showServiceDetails,
    approveService,
    rejectService,
    suspendService,
    cancelService,
    reinstateService
} from '../controllers/admin-services-controller.js'

// Service matching controller.
import {
    showAdminServiceRequests,
    runServiceMatching,
    showProviderMatches,
    acceptServiceMatch,
    declineServiceMatch,
    showCustomerRequestMatches
} from '../controllers/service-matching-controller.js'

// User contact methods controller.
import {
    showContactMethods,
    showAddContactMethodForm,
    processAddContactMethod,
    showEditContactMethodForm,
    processEditContactMethod,
    setPrimaryContactMethod,
    deleteContactMethod
} from '../controllers/user-contact-methods-controller.js'

import {
    requestEmailVerification,
    showEmailVerification,
    processEmailVerification
} from '../controllers/contact-verification-controller.js'


// Mobile verification controller.
import {
    requestMobileVerification,
    processMobileVerification
} from '../controllers/mobile-verification-controller.js'


// Notification preferences controller.
import {
    showNotificationPreferences,
    updateNotificationPreferences
} from '../controllers/notifications-controller.js'

import {
    setCsrfToken,
    verifyCsrfToken
} from '../../middleware/csrf.js'


const router = express.Router()


/* =========================================================
PUBLIC MARKETPLACE ROUTES
========================================================= */

// Marketplace homepage: list active service categories.
router.get(
    '/',
    showServiceCategories
)

// Display all active service categories.
router.get(
    '/categories',
    showServiceCategories
)

// Display one category using its slug.
router.get(
    '/categories/:slug',
    showServiceCategory
)


/* =========================================================
AUTHENTICATED CATEGORY DATA ROUTES
========================================================= */

// Retrieve active service options belonging to a category.
// Used by both provider registration and customer request forms.
router.get(
    '/categories/:categoryId/options',
    requireLogin,
    getCategoryOptions
)

// Retrieve approved provider services belonging to a category.
// Used by the customer service request form.
router.get(
    '/categories/:categoryId/providers',
    requireLogin,
    getCategoryProviders
)


/* =========================================================
AUTHENTICATED PROVIDER ROUTES
========================================================= */

// Display the service registration form.
router.get(
    '/register-service',
    requireLogin,
    showServiceRegistrationForm
)

// Process a provider's service registration.
router.post(
    '/register-service',
    requireLogin,
    processServiceRegistration
)

// Display services submitted by the authenticated provider.
router.get(
    '/my-services',
    requireLogin,
    showMyServices
)


/* =========================================================
AUTHENTICATED PROVIDER MATCH ROUTES
========================================================= */

// Display service matches assigned to the authenticated provider.
router.get(
    '/my-matches',
    requireLogin,
    showProviderMatches
)

// Accept a provider match.
router.post(
    '/matches/:id/accept',
    requireLogin,
    acceptServiceMatch
)

// Decline a provider match.
router.post(
    '/matches/:id/decline',
    requireLogin,
    declineServiceMatch
)


/* =========================================================
AUTHENTICATED USER CONTACT METHOD ROUTES
========================================================= */

// Display contact methods belonging to the authenticated user.
router.get(
    '/contact-methods',
    requireLogin,
    showContactMethods
)

// Display the add-contact-method form.
router.get(
    '/contact-methods/new',
    requireLogin,
    showAddContactMethodForm
)

// Save a new contact method.
router.post(
    '/contact-methods',
    requireLogin,
    processAddContactMethod
)

// Display the edit-contact-method form.
router.get(
    '/contact-methods/:id/edit',
    requireLogin,
    showEditContactMethodForm
)

// Update an existing contact method.
router.post(
    '/contact-methods/:id/edit',
    requireLogin,
    processEditContactMethod
)

// Set a contact method as primary.
router.post(
    '/contact-methods/:id/primary',
    requireLogin,
    setPrimaryContactMethod
)

// Delete a contact method.
router.post(
    '/contact-methods/:id/delete',
    requireLogin,
    deleteContactMethod
)


/* =========================================================
EMAIL VERIFICATION ROUTES
========================================================= */

// Request a verification email.
// Only the authenticated owner can request verification.
router.post(
    '/contact-methods/:id/verify',
    requireLogin,
    requestEmailVerification
)

// Display the verification confirmation page.
// The token proves access to the email address.
router.get(
    '/contact-methods/verify',
    showEmailVerification
)

// Confirm the email address.
router.post(
    '/contact-methods/verify',
    processEmailVerification
)


/* =========================================================
MOBILE VERIFICATION ROUTES
========================================================= */

// Request a mobile verification OTP.
// Only the authenticated owner can request verification.
router.post(
    '/contact-methods/:id/mobile-verification/request',
    requireLogin,
    requestMobileVerification
)

// Confirm a mobile verification OTP.
// Only the authenticated owner can verify the number.
router.post(
    '/contact-methods/:id/mobile-verification/confirm',
    requireLogin,
    processMobileVerification
)

/* =========================================================
AUTHENTICATED CUSTOMER SERVICE REQUEST ROUTES
========================================================= */

// Display the customer service request form.
router.get(
    '/request-service',
    requireLogin,
    showServiceRequestForm
)

// Process a customer's service request.
router.post(
    '/request-service',
    requireLogin,
    processServiceRequest
)

// Display service requests belonging to the authenticated customer.
router.get(
    '/my-requests',
    requireLogin,
    showMyServiceRequests
)

// Display matches associated with one of the customer's requests.
router.get(
    '/my-requests/:id/matches',
    requireLogin,
    showCustomerRequestMatches
)


/* =========================================================
AUTHENTICATED NOTIFICATION PREFERENCE ROUTES
========================================================= */

// Display notification preferences with a session CSRF token.
router.get(
    '/notifications/preferences',
    requireLogin,
    setCsrfToken,
    showNotificationPreferences
)

// Verify CSRF token before updating notification preferences.
router.post(
    '/notifications/preferences',
    requireLogin,
    verifyCsrfToken,
    updateNotificationPreferences
)



/* =========================================================
ADMINISTRATOR CUSTOMER REQUEST AND MATCHING ROUTES
========================================================= */

// Display customer service requests for administrator review.
router.get(
    '/admin/requests',
    requireLogin,
    requireRole('admin'),
    showAdminServiceRequests
)

// Match eligible providers with a customer request.
router.post(
    '/admin/requests/:id/match',
    requireLogin,
    requireRole('admin'),
    runServiceMatching
)


/* =========================================================
ADMINISTRATOR SERVICE APPROVAL ROUTES
========================================================= */

// Display all pending service submissions.
router.get(
    '/admin/services',
    requireLogin,
    requireRole('admin'),
    showPendingServices
)

// Display all marketplace services for administrator management.
router.get(
    '/admin/services/manage',
    requireLogin,
    requireRole('admin'),
    showManagedServices
)

// Display an individual service submission.
router.get(
    '/admin/services/:id',
    requireLogin,
    requireRole('admin'),
    showServiceDetails
)

// Approve a pending service.
router.post(
    '/admin/services/:id/approve',
    requireLogin,
    requireRole('admin'),
    approveService
)

// Reject a pending service.
router.post(
    '/admin/services/:id/reject',
    requireLogin,
    requireRole('admin'),
    rejectService
)


/* =========================================================
ADMINISTRATOR SERVICE MANAGEMENT ROUTES
========================================================= */

// Suspend an approved service.
router.post(
    '/admin/services/:id/suspend',
    requireLogin,
    requireRole('admin'),
    suspendService
)

// Cancel an approved or suspended service.
router.post(
    '/admin/services/:id/cancel',
    requireLogin,
    requireRole('admin'),
    cancelService
)

// Reinstate a suspended service.
router.post(
    '/admin/services/:id/reinstate',
    requireLogin,
    requireRole('admin'),
    reinstateService
)


export default router
