const assert = require("node:assert/strict");
const test = require("node:test");
const {
  COMPANY_ADMIN_EMAIL,
  hasCompanyAdminClaims,
  isConfiguredCompanyAdminEmail,
} = require("../admin-access");

test("only the configured company email can be granted company access", () => {
  assert.equal(isConfiguredCompanyAdminEmail(COMPANY_ADMIN_EMAIL), true);
  assert.equal(
    isConfiguredCompanyAdminEmail(COMPANY_ADMIN_EMAIL.toUpperCase()),
    true
  );
  assert.equal(isConfiguredCompanyAdminEmail("other@example.com"), false);
});

test("company access requires matching trusted claims and account email", () => {
  const claims = {
    companyAdmin: true,
    companyAdminEmail: COMPANY_ADMIN_EMAIL,
  };

  assert.equal(hasCompanyAdminClaims(claims, COMPANY_ADMIN_EMAIL), true);
  assert.equal(hasCompanyAdminClaims(claims, "other@example.com"), false);
  assert.equal(
    hasCompanyAdminClaims(
      { ...claims, companyAdminEmail: "other@example.com" },
      COMPANY_ADMIN_EMAIL
    ),
    false
  );
  assert.equal(hasCompanyAdminClaims({ admin: true }, COMPANY_ADMIN_EMAIL), false);
});
