# Sahay: emergency help website

## Run it
1. Install Node.js 20.6 or newer.
2. Copy `.env.example` to `.env` and fill it in.
   - GMAIL_APP_PASSWORD: turn on 2-Step Verification in your Google account, then create an "App password".
   - ANTHROPIC_API_KEY: from the Claude Platform (paid usage).
3. Run `npm install`, then `npm start`.
4. Open http://localhost:3000

## Before real people use it
- Host it with HTTPS (needed for passwords and for location on phones).
- Send a test request and confirm the email arrives (check spam).
- Test 112, 102 and 100 coverage for your area. Do not place test emergency calls.
- Ask a native speaker to check the translations, and a doctor to review the chatbot's answers.
- A website cannot place a call by itself. It opens the phone dialler and the person taps Call.
- Email is not watched 24/7 unless you arrange it.
- Customers log in once per device and stay logged in until they tap Log out (or clear browser data). Accounts and sessions are saved in simple files, so protect `sessions.json` too and use a host with permanent storage. There is no phone verification or password reset.
- You will hold personal and health data: add a privacy notice and protect `users.json` and your inbox.
