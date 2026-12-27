// Johnny Yes shop settings.
// No Stripe secret keys belong in this file. Card payments go through the
// checkout Worker, which creates the Stripe Checkout Session on the server.
window.JOHNNYYES = {
  // FormSubmit AJAX endpoint. After the first order is activated, this can be
  // swapped for FormSubmit's random alias, for example
  // "https://formsubmit.co/ajax/your-random-alias".
  formEndpoint: "https://formsubmit.co/ajax/info@johnnyyes.com.au",
  checkoutApiBase: "https://johnnyyes-checkout.empty-heart-fbc3.workers.dev",
  email: "info@johnnyyes.com.au",
  smsNumber: "0493931508",
  phoneDisplay: "0493 931 508",
  website: "https://www.johnnyyes.com.au"
};
