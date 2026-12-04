const COMPANY_ADMIN_EMAIL = "mahmoudsafwat118@gmail.com";
const COMPANY_ADMIN_NAME = "Mahmoud Safwat";

function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function isConfiguredCompanyAdminEmail(email) {
  return normalizeEmail(email) === COMPANY_ADMIN_EMAIL;
}

function hasCompanyAdminClaims(claims, email) {
  return isConfiguredCompanyAdminEmail(email)
    && claims?.companyAdmin === true
    && isConfiguredCompanyAdminEmail(claims.companyAdminEmail);
}

module.exports = {
  COMPANY_ADMIN_EMAIL,
  COMPANY_ADMIN_NAME,
  hasCompanyAdminClaims,
  isConfiguredCompanyAdminEmail,
};
