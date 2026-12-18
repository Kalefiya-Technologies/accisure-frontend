# 11 — Integrations checklist

## Required channels

- [ ] Email: OTP
- [ ] Email: invitations / activation
- [ ] Email: application status
- [ ] Email: password reset
- [ ] Object storage: documents & attachments

## Optional / phased

- [ ] SMS OTP / alerts
- [ ] Payment rail for settlement payouts (idempotent)
- [ ] NVIDIA API: damage suggestion job (surveyor decision still authoritative; never auto-settles)
- [ ] NVIDIA API: fraud `riskIndicators` only (investigator decides; never auto-declares fraud)
- [ ] OpenStreetMap on clients for accident / tip pins (no Google Maps, no Mapbox)
- [ ] External identity / SSO (if later required)

## Ops

- [ ] Secrets in server env (not frontend)
- [ ] Health checks for dependency services
- [ ] Retry / dead-letter strategy for async jobs
