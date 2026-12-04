# Wasal

Wasal contains three connected applications:

- `user-side`: customer app (`com.wasal.customer`)
- `driver-app`: courier app (`com.wasal.driver`)
- `restaurant-dashboard`: restaurant web dashboard

The mobile apps use Expo/React Native. The dashboard uses Next.js, and all clients use the existing Firebase project.

## Local development

Install dependencies from each application directory, then run its development command:

```powershell
cd user-side
yarn install
yarn start

cd ..\driver-app
yarn install
yarn start

cd ..\restaurant-dashboard
yarn install
yarn dev
```

## Firebase production setup

1. Enable Email/Password in Firebase Authentication and create `mahmoudsafwat118@gmail.com` as a Firebase Authentication user. This is the only account that can receive the company-admin role; restaurant staff can still sign in to their assigned restaurant dashboard.
2. Deploy the Cloud Functions, Firestore rules, and indexes:

   ```powershell
   cd functions
   npm install
   cd ..
   npx firebase-tools deploy --only functions,firestore:rules,firestore:indexes --project wasal-w
   ```

   Cloud Functions deployment requires a Firebase project on the Blaze billing plan.
3. Grant the configured company email its trusted custom claims. Authenticate with Application Default Credentials for the same project, then run:

   ```powershell
   $env:GOOGLE_CLOUD_PROJECT = "wasal-w"
   npm --prefix functions run set-admin -- mahmoudsafwat118@gmail.com
   ```

   The account must already exist in Firebase Authentication. The script sets its display name to `Mahmoud Safwat`, refuses other email addresses, and grants the company-admin claims. Sign out and sign back in to refresh its claims. Never assign the company-admin role from a client app or commit service-account credentials.
4. Deploy `restaurant-dashboard` (Vercel root: `restaurant-dashboard`). The admin signs in there to approve/reject driver applications, suspend/reactivate accounts, manage restaurants and restaurant managers, review/cancel orders, and set delivery fees and service areas. Restaurant managers are assigned from this admin console.
5. Drivers create an account in `driver-app`, submit their basic contact and vehicle details, and remain blocked from delivery actions until a company administrator approves them. Rejected applicants can update and resubmit. Existing `staff/{uid}` driver accounts remain recognized.
6. Add the deployed Vercel domain to Firebase Authentication's authorized domains. Use the standard Next.js build settings.

The admin console and application workflow are code-only until the Functions and Firestore rules above are deployed. Delivery defaults are INR 40 and the existing service polygon until an administrator saves new settings.

The Firebase web API key in a client app is an identifier, not an authorization control. Restrict it to the required APIs and domains; Firestore rules and staff authentication enforce data access.

## Maps

The customer and courier apps use MapLibre Native with the keyless OpenFreeMap Liberty style, based on OpenStreetMap data. No Google Maps API key or payment card is required. The maps need an internet connection to load tiles; keep the visible OpenStreetMap/OpenMapTiles attribution enabled. OpenFreeMap is a hosted community service rather than an application-specific SLA, so evaluate a dedicated or self-hosted tile service before scaling to high production traffic. The courier's navigation button opens Google Maps externally; this does not require an embedded Google Maps API key.

## Android release signing

Create and back up a private upload keystore outside this repository. Configure these Gradle properties in `%USERPROFILE%\.gradle\gradle.properties` (never commit passwords or keystores):

```properties
MYAPP_UPLOAD_STORE_FILE=C:/secure/wasal-upload.jks
MYAPP_UPLOAD_STORE_PASSWORD=...
MYAPP_UPLOAD_KEY_ALIAS=...
MYAPP_UPLOAD_KEY_PASSWORD=...
```

Build signed Android release artifacts from each app's `android` directory:

```powershell
.\gradlew.bat assembleRelease
.\gradlew.bat bundleRelease
```

Release builds intentionally stop when signing configuration is missing.

## Google Play compatibility

The checked-in Android projects still use Expo SDK 48 and target Android API 33. Google Play requires new apps and updates to target API 36 starting August 31, 2026. Upgrade both Expo/React Native native projects to a supported SDK/API level before submitting to Play. Direct APK installation is separate from Play submission.

## Production checklist

- Deploy and verify the Firestore rules, indexes, and Cloud Functions on the intended Firebase project.
- Grant the initial administrator role through the trusted script, then verify the admin dashboard and audit log.
- Test driver application, pending access, approval, rejection/resubmission, suspension/reactivation, and restaurant-manager assignment.
- Test customer suspension, restaurant activation, order cancellation, and fee/service-area changes.
- Configure and restrict the Google Maps key and the release signing keystore.
- Test sign-in, ordering, restaurant status changes, driver acceptance/delivery, and the dashboard on real devices and the deployed domain.
- Provide the store privacy disclosures and support/contact details before public release.
