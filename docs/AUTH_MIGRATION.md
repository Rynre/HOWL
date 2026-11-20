Authentication Migration
Existing Entities
User
Session
Account
Verification
TwoFactor
LoginAlias
LoginGuard
LoginEvent
Existing Functions
loginWithUsername
ensureMyProfile
createEmployeeInvite
getEmployeeInvite
claimEmployeeSetup
getPendingSetup
listAppUsers
setUserRole
Base44 Dependencies To Replace
loginWithUsername
Replace:

POST /api/apps/{appId}/auth/login

with:

POST /auth/login

AuthContext.jsx
Replace:

base44.auth.me()

with:

GET /auth/me

Replace:

base44.auth.logout()

with:

POST /auth/logout

ensureMyProfile
Replace:

base44.auth.me()

with:

req.user