"use client";

import { FormEvent, useEffect, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { Button, CheckboxField, PageHeader, TextInput, useToast } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  nestPlatformSettings,
  nestUpdateCommunicationSettings,
  nestUpdateSecuritySettings,
} from "@/app/lib/platform-ops-api";
import {
  readAdminGovernance,
  updateCommunicationSettings,
  updateSecuritySettings,
  type CommunicationSettings,
  type SystemSecuritySettings,
} from "@/app/lib/admin-governance";

export default function PlatformSettingsPage() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const nestOn = isBackendAuthConfigured();
  const [security, setSecurity] = useState<SystemSecuritySettings | null>(null);
  const [communication, setCommunication] = useState<CommunicationSettings | null>(null);

  useEffect(() => {
    if (nestOn) {
      void nestPlatformSettings()
        .then((payload) => {
          setSecurity(payload.security);
          setCommunication(payload.communication);
        })
        .catch((error) => {
          showToast({
            type: "error",
            title: "Unable to load settings",
            message: nestErrorMessage(error),
          });
        });
      return;
    }
    const state = readAdminGovernance();
    setSecurity(state.securitySettings);
    setCommunication(state.communicationSettings);
  }, [nestOn, showToast]);

  const actorName = currentUser
    ? `${currentUser.firstName} ${currentUser.lastName}`.trim()
    : "Platform Administrator";

  function saveSecurity(event: FormEvent) {
    event.preventDefault();
    if (!security) return;
    if (nestOn) {
      void nestUpdateSecuritySettings(security)
        .then((payload) => {
          setSecurity(payload.security);
          setCommunication(payload.communication);
          showToast({
            type: "success",
            title: "Security settings saved",
            message: "Global platform security rules were updated.",
          });
        })
        .catch((error) => {
          showToast({
            type: "error",
            title: "Unable to save settings",
            message: nestErrorMessage(error),
          });
        });
      return;
    }
    const next = updateSecuritySettings(
      {
        minPasswordLength: security.minPasswordLength,
        requireEmailVerification: security.requireEmailVerification,
        allowSelfRegistration: security.allowSelfRegistration,
        sessionIdleTimeoutMinutes: security.sessionIdleTimeoutMinutes,
        auditLoggingEnabled: security.auditLoggingEnabled,
      },
      actorName
    );
    setSecurity(next.securitySettings);
    showToast({
      type: "success",
      title: "Security settings saved",
      message: "Global platform security rules were updated.",
    });
  }

  function saveCommunication(event: FormEvent) {
    event.preventDefault();
    if (!communication) return;
    if (nestOn) {
      void nestUpdateCommunicationSettings(communication)
        .then((payload) => {
          setSecurity(payload.security);
          setCommunication(payload.communication);
          showToast({
            type: "success",
            title: "Communication settings saved",
            message: "Notification preferences were updated.",
          });
        })
        .catch((error) => {
          showToast({
            type: "error",
            title: "Unable to save settings",
            message: nestErrorMessage(error),
          });
        });
      return;
    }
    const next = updateCommunicationSettings(
      {
        inAppAlertsEnabled: communication.inAppAlertsEnabled,
        emailNotificationsEnabled: communication.emailNotificationsEnabled,
        smsAlertsEnabled: communication.smsAlertsEnabled,
        overdueReminderDays: communication.overdueReminderDays,
        customerVerificationAlerts: communication.customerVerificationAlerts,
        claimStatusAlerts: communication.claimStatusAlerts,
        securityAuditAlerts: communication.securityAuditAlerts,
      },
      actorName
    );
    setCommunication(next.communicationSettings);
    showToast({
      type: "success",
      title: "Communication settings saved",
      message: "Notification preferences were updated.",
    });
  }

  if (!security || !communication) {
    return (
      <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
        <AppShell breadcrumbs={[{ label: "Platform Settings" }]}>
          <p className="text-sm text-navy/70">Loading settings…</p>
        </AppShell>
      </RoleGuard>
    );
  }

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Platform Settings" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Platform Settings"
            description="Configure global platform rules and preferences. These apply across AcciSure and do not open any company's insurance workspace."
          />

          <form onSubmit={saveSecurity} className={`${panel} space-y-4 p-5`}>
            <div>
              <h2 className="text-sm font-semibold text-navy">Security</h2>
              <p className="mt-1 text-xs text-navy/60">
                Last updated {new Date(security.updatedAt).toLocaleString()} by {security.updatedBy}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput
                label="Minimum password length"
                type="number"
                min={8}
                max={32}
                value={String(security.minPasswordLength)}
                onChange={(event) =>
                  setSecurity((prev) =>
                    prev
                      ? { ...prev, minPasswordLength: Number(event.target.value) || 8 }
                      : prev
                  )
                }
              />
              <TextInput
                label="Session idle timeout (minutes)"
                type="number"
                min={5}
                max={480}
                value={String(security.sessionIdleTimeoutMinutes)}
                onChange={(event) =>
                  setSecurity((prev) =>
                    prev
                      ? {
                          ...prev,
                          sessionIdleTimeoutMinutes: Number(event.target.value) || 60,
                        }
                      : prev
                  )
                }
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <CheckboxField
                label="Require email verification"
                checked={security.requireEmailVerification}
                onChange={(checked) =>
                  setSecurity((prev) =>
                    prev ? { ...prev, requireEmailVerification: checked } : prev
                  )
                }
              />
              <CheckboxField
                label="Allow self-registration"
                checked={security.allowSelfRegistration}
                onChange={(checked) =>
                  setSecurity((prev) =>
                    prev ? { ...prev, allowSelfRegistration: checked } : prev
                  )
                }
              />
              <CheckboxField
                label="Audit logging enabled"
                checked={security.auditLoggingEnabled}
                onChange={(checked) =>
                  setSecurity((prev) =>
                    prev ? { ...prev, auditLoggingEnabled: checked } : prev
                  )
                }
              />
            </div>
            <Button type="submit">Save security settings</Button>
          </form>

          <form onSubmit={saveCommunication} className={`${panel} space-y-4 p-5`}>
            <div>
              <h2 className="text-sm font-semibold text-navy">Communication</h2>
              <p className="mt-1 text-xs text-navy/60">
                Last updated {new Date(communication.updatedAt).toLocaleString()} by{" "}
                {communication.updatedBy}
              </p>
            </div>
            <TextInput
              label="Overdue reminder days"
              type="number"
              min={1}
              max={60}
              value={String(communication.overdueReminderDays)}
              onChange={(event) =>
                setCommunication((prev) =>
                  prev
                    ? { ...prev, overdueReminderDays: Number(event.target.value) || 7 }
                    : prev
                )
              }
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <CheckboxField
                label="In-app alerts"
                checked={communication.inAppAlertsEnabled}
                onChange={(checked) =>
                  setCommunication((prev) =>
                    prev ? { ...prev, inAppAlertsEnabled: checked } : prev
                  )
                }
              />
              <CheckboxField
                label="Email notifications"
                checked={communication.emailNotificationsEnabled}
                onChange={(checked) =>
                  setCommunication((prev) =>
                    prev ? { ...prev, emailNotificationsEnabled: checked } : prev
                  )
                }
              />
              <CheckboxField
                label="SMS alerts"
                checked={communication.smsAlertsEnabled}
                onChange={(checked) =>
                  setCommunication((prev) =>
                    prev ? { ...prev, smsAlertsEnabled: checked } : prev
                  )
                }
              />
              <CheckboxField
                label="Customer verification alerts"
                checked={communication.customerVerificationAlerts}
                onChange={(checked) =>
                  setCommunication((prev) =>
                    prev ? { ...prev, customerVerificationAlerts: checked } : prev
                  )
                }
              />
              <CheckboxField
                label="Claim status alerts"
                checked={communication.claimStatusAlerts}
                onChange={(checked) =>
                  setCommunication((prev) =>
                    prev ? { ...prev, claimStatusAlerts: checked } : prev
                  )
                }
              />
              <CheckboxField
                label="Security audit alerts"
                checked={communication.securityAuditAlerts}
                onChange={(checked) =>
                  setCommunication((prev) =>
                    prev ? { ...prev, securityAuditAlerts: checked } : prev
                  )
                }
              />
            </div>
            <Button type="submit">Save communication settings</Button>
          </form>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
