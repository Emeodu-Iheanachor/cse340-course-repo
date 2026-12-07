/**
 * Display the Service Network About page.
 */
export const showAboutPage = (req, res) => {
  return res.render('about', {
    title: 'About Service Network'
  })
}