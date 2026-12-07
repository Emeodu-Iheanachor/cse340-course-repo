import {
    getContactMethodsByUser,
    getContactMethodById,
    createContactMethod,
    updateContactMethod,
    setPrimaryContactMethod as setPrimaryContactMethodModel,
    deleteContactMethod as deleteContactMethodModel
} from '../models/user-contact-methods-model.js'


const contactMethodErrors = [
    'Invalid user account.',
    'Invalid contact method.',
    'Contact method not found.',
    'Please select a valid contact type.',
    'Please provide a valid contact value.',
    'Contact value cannot be empty.',
    'Contact value cannot exceed 255 characters.',
    'Please enter a valid email address.',
    'Please enter a valid mobile number.',
    'This contact method already exists in your account.',
    'Invalid contact type.'
]


/**
 * Display contact methods belonging to the authenticated user.
 */
export async function showContactMethods(req, res, next) {
    try {
        const user = req.session.user

        const contactMethods = await getContactMethodsByUser(
            user.user_id
        )

        return res.render('marketplace/contact-methods', {
            title: 'My Contact Methods',
            contactMethods
        })

    } catch (error) {
        next(error)
    }
}


/**
 * Display the add-contact-method form.
 */
export function showAddContactMethodForm(req, res) {
    return res.render('marketplace/contact-method-form', {
        title: 'Add Contact Method',
        contactMethod: null,
        isEditing: false
    })
}


/**
 * Process a new contact method.
 */
export async function processAddContactMethod(req, res, next) {
    try {
        const {
            contact_type,
            contact_value,
            is_primary
        } = req.body

        if (
            typeof contact_type !== 'string' ||
            typeof contact_value !== 'string'
        ) {
            req.flash(
                'error',
                'Please provide a valid contact type and contact value.'
            )

            return res.redirect('/marketplace/contact-methods/new')
        }

        const user = req.session.user

        await createContactMethod({
            user_id: user.user_id,
            contact_type,
            contact_value,
            is_primary
        })

        req.flash(
            'success',
            'Your contact method has been added successfully.'
        )

        return res.redirect('/marketplace/contact-methods')

    } catch (error) {
        console.error('Error adding contact method:', error)

        if (contactMethodErrors.includes(error.message)) {
            req.flash('error', error.message)

            return res.redirect('/marketplace/contact-methods/new')
        }

        return next(error)
    }
}


/**
 * Display the edit-contact-method form.
 */
export async function showEditContactMethodForm(req, res, next) {
    try {
        const user = req.session.user

        const contactMethod = await getContactMethodById(
            user.user_id,
            req.params.id
        )

        if (!contactMethod) {
            req.flash(
                'error',
                'Contact method not found.'
            )

            return res.redirect('/marketplace/contact-methods')
        }

        return res.render('marketplace/contact-method-form', {
            title: 'Edit Contact Method',
            contactMethod,
            isEditing: true
        })

    } catch (error) {

        if (contactMethodErrors.includes(error.message)) {
            req.flash('error', error.message)

            return res.redirect('/marketplace/contact-methods')
        }

        next(error)
    }
}


/**
 * Process an existing contact-method update.
 */
export async function processEditContactMethod(req, res, next) {
    try {
        const {
            contact_value
        } = req.body

        if (typeof contact_value !== 'string') {
            req.flash(
                'error',
                'Please provide a valid contact value.'
            )

            return res.redirect('/marketplace/contact-methods')
        }

        const user = req.session.user

        await updateContactMethod(
            user.user_id,
            req.params.id,
            contact_value
        )

        req.flash(
            'success',
            'Your contact method has been updated successfully.'
        )

        return res.redirect('/marketplace/contact-methods')

    } catch (error) {
        console.error('Error updating contact method:', error)

        if (contactMethodErrors.includes(error.message)) {
            req.flash('error', error.message)

            return res.redirect('/marketplace/contact-methods')
        }

        return next(error)
    }
}


/**
 * Set a contact method as primary.
 */
export async function setPrimaryContactMethod(req, res, next) {
    try {
        const user = req.session.user

        await setPrimaryContactMethodModel(
            user.user_id,
            req.params.id
        )

        req.flash(
            'success',
            'Your primary contact method has been updated.'
        )

        return res.redirect('/marketplace/contact-methods')

    } catch (error) {
        console.error('Error setting primary contact method:', error)

        if (contactMethodErrors.includes(error.message)) {
            req.flash('error', error.message)

            return res.redirect('/marketplace/contact-methods')
        }

        return next(error)
    }
}


/**
 * Delete a contact method.
 */
export async function deleteContactMethod(req, res, next) {
    try {
        const user = req.session.user

        await deleteContactMethodModel(
            user.user_id,
            req.params.id
        )

        req.flash(
            'success',
            'Your contact method has been deleted successfully.'
        )

        return res.redirect('/marketplace/contact-methods')

    } catch (error) {
        console.error('Error deleting contact method:', error)

        if (contactMethodErrors.includes(error.message)) {
            req.flash('error', error.message)

            return res.redirect('/marketplace/contact-methods')
        }

        return next(error)
    }
}
