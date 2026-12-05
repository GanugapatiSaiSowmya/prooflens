// ✏️ EDIT after setting up payments (see DEPLOY.md).
export const CONFIG = {
  // Which service sells Pro licence keys: "dodo" (Dodo Payments, works for Indian bank accounts) or "gumroad".
  licenseProvider: "dodo",
  // Turn the Pro paywall on once your product is live. While false, auto-scan is unlocked for everyone.
  paywallEnabled: false,
  // Gumroad only: product ID from the product's licence-key block.
  gumroadProductId: "",
  // Your Pro checkout / product page, shown as the "Get Pro" button.
  proUrl: "",
  // Your website (GitHub Pages URL).
  websiteUrl: "https://ganugapatisaisowmya.github.io/prooflens/web/",
};
