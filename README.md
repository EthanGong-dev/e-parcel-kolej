# e-Parcel prototype

A responsive front-end prototype for the UPM college parcel hub. It uses plain HTML, CSS and JavaScript and can be opened and edited in VS Code.

## Open the project

1. Open the `IlmuCode Hackathon` folder in VS Code.
2. Open `index.html` in a browser. For a smoother preview, use the VS Code **Live Server** extension.
3. Choose Student, MPK or Courier, then sign in with Google. Student and MPK use a UPM account; Courier uses a Gmail account.
4. Use the top-right **Demo** button to preview the Student, MPK Admin and Courier dashboards.

## Demo features

- Google Sign-In creates a browser-saved demo account on first use, then restores that account profile on later sign-ins. Student matric is read from the UPM student email and capitalized; Student and MPK complete their profile before continuing.
- A passkey browser client prepared for a future authenticated backend.
- Clickable dashboard statistics for MPK, students and couriers, with relevant status filters on parcel records.
- Courier's **Gambar label parcel** shortcut opens the intake form and focuses the label-photo upload.
- Quick settings for light/dark theme and notification on/off, plus a role-specific notification panel.
- Editable student, MPK/staff and courier profiles with photo upload and a visible account ID.
- An FAQ chat helper with different suggested questions and demo answers for each role.
- A **Butiran** action on parcel rows that opens the full parcel record for each role.
- MPK manually assigns the storage location from parcel details; courier intake does not ask for it.
- Student proof-photo submission queues the parcel for the MPK counter. MPK selects the received payment method and records the handover.
- Transaction history grouped by cash, QR and bank transfer, with daily/weekly/monthly views and CSV or print-to-PDF statements.
- Courier intake with barcode input, image preview and simulated AI extraction.
- MPK parcel approval, student pickup scheduling, proof-photo upload and payment-method selection.
- Responsive blue-and-white UI with search, filters and simulated in-app notifications.

## Prototype limits

Parcel, counter and transaction data reset when the page reloads. Profile edits, theme and notification preferences are stored in this browser. Google login checks the returned email in the browser for this prototype; production access control still needs server-side ID-token verification. FAQ chat answers, parcel AI, image matching, push notifications and payment are demo-only. The passkey browser client is prepared, but needs a real authentication backend before it can register or verify credentials.

## Enable passkeys

1. Deploy the site on HTTPS (localhost works for local development) and configure the backend origin in `auth-config.js`.
2. Implement account signup/login and secure server sessions. The app only offers passkey registration after an account session is authenticated.
3. Implement these WebAuthn endpoints. The server must create and verify one-time challenges, check the expected origin and RP ID, verify signatures, and store public credentials securely:

- `POST /auth/passkey/register/options` — return WebAuthn creation options for the signed-in account.
- `POST /auth/passkey/register/verify` — receive `{ credential }` and verify/store the public credential.
- `POST /auth/passkey/login/options` — return fresh login options for a discoverable or allowed credential.
- `POST /auth/passkey/login/verify` — receive `{ credential, role }`, verify the assertion and return `{ user }`.

The browser uses WebAuthn without forcing one authenticator type, so compatible iOS, Android and Windows browsers can offer their platform or synced credential manager. Actual availability depends on the browser, HTTPS origin, RP ID/domain setup and the user's passkey provider. Keep an account login fallback for unsupported devices.
