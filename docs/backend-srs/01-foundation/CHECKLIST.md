# 01 — Foundation checklist

## Multi-tenancy

- [ ] Every operational record scoped by `insurerId` (except platform-owned)
- [ ] Platform admin cannot read company operational data by default
- [ ] Suspended company blocked from protected APIs
- [ ] Suspended company data retained (no hard delete of history)

## Authorization

- [ ] Server validates session on every protected endpoint
- [ ] Roles + `resource:action` permissions enforced server-side
- [ ] Client-posted permission lists never trusted as authority
- [ ] Permission catalog matches frontend `Permission` union

## Audit & files & API

- [ ] Append-only audit events for critical actions
- [ ] Object storage for documents (no data-URL persistence)
- [ ] Authorized download URLs for files
- [ ] Versioned HTTPS JSON APIs
- [ ] Standard errors: validation / 401 / 403 / 404 / conflict
- [ ] Idempotent money/status retry endpoints where needed
