# 02 — Auth checklist

## Accounts

- [ ] User create/update with email, phone (+251), hashed password
- [ ] Account status: Active / Pending / Suspended
- [ ] Roles[] + optional `insurerId` + custom permissions
- [ ] Platform Administrator cannot mix with company workspace roles

## Portals & sessions

- [ ] Company login API (`/login` consumers)
- [ ] Platform login API (`/platform/login` consumers)
- [ ] Secure session or JWT + refresh
- [ ] Logout + invalidate session on password change / suspend

## OTP / 2FA / lockout

- [ ] Email verification OTP
- [ ] Login / recovery OTP (expiry, attempts, resend limits)
- [ ] TOTP 2FA setup / enable / disable
- [ ] Failed-login lockout with countdown (server-side)

## Password & invites & profile

- [ ] Forgot password + reset token
- [ ] Change password (authenticated)
- [ ] Staff / company-admin invitations (create, email, accept)
- [ ] `GET/PATCH /users/me`
- [ ] No plaintext passwords stored or logged
