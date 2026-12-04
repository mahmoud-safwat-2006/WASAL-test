const { applicationDefault, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const {
  COMPANY_ADMIN_EMAIL,
  COMPANY_ADMIN_NAME,
  isConfiguredCompanyAdminEmail,
} = require("../admin-access");

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    throw new Error(`Usage: npm run set-admin -- ${COMPANY_ADMIN_EMAIL}`);
  }
  if (!isConfiguredCompanyAdminEmail(email)) {
    throw new Error(
      `Only ${COMPANY_ADMIN_EMAIL} can receive company administrator access.`
    );
  }

  const projectId =
    process.env.GOOGLE_CLOUD_PROJECT ||
    process.env.GCLOUD_PROJECT ||
    process.env.FIREBASE_PROJECT_ID;
  if (!projectId) {
    throw new Error(
      "Set GOOGLE_CLOUD_PROJECT to the Firebase project ID before running this command."
    );
  }

  initializeApp({
    credential: applicationDefault(),
    projectId,
  });

  const auth = getAuth();
  const user = await auth.getUserByEmail(email);
  await auth.updateUser(user.uid, { displayName: COMPANY_ADMIN_NAME });
  await auth.setCustomUserClaims(user.uid, {
    ...user.customClaims,
    admin: true,
    companyAdmin: true,
    companyAdminEmail: user.email,
  });
  console.log(
    `Company administrator access granted to ${COMPANY_ADMIN_NAME}. Sign out and sign in again to refresh the role.`
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
