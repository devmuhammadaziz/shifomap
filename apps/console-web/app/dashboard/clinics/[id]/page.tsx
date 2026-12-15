"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { apiFetch } from "@/lib/api-client"
import { useParams, useRouter } from "next/navigation"
import {
  ArrowLeft2,
  Forbidden,
  TickCircle,
  Copy,
  Refresh,
  Call,
  Play,
  Trash,
} from "iconsax-react"
import { toast } from "sonner"
import { formatDateTime } from "@/lib/format-date"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

type TabId = "overview" | "team" | "resources" | "manage"

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-[color:var(--line)] bg-[color:var(--canvas)]/70 px-3 py-2.5">
      <p className="text-[11px] font-medium text-[color:var(--ink-3)]">{label}</p>
      <p className="mt-0.5 text-lg font-semibold text-[color:var(--ink)]">{value}</p>
    </div>
  )
}

function ReadField({
  label,
  value,
  mono,
  copyValue,
}: {
  label: string
  value?: string | number | null
  mono?: boolean
  copyValue?: string
}) {
  const [copied, setCopied] = useState(false)
  const display = value === null || value === undefined || value === "" ? "—" : String(value)

  const onCopy = async () => {
    if (!copyValue) return
    const clean = copyValue.replace(/^@/, "")
    try {
      await navigator.clipboard.writeText(clean)
      setCopied(true)
      toast.success("Copied", { description: clean })
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error("Could not copy")
    }
  }

  return (
    <div className="space-y-1">
      <label className="text-xs font-medium text-[color:var(--ink-3)]">{label}</label>
      <div className="relative flex h-9 items-center rounded-lg border border-[color:var(--line)] bg-[color:var(--canvas)] px-2.5 text-sm text-[color:var(--ink)]">
        <span className={`min-w-0 flex-1 truncate ${mono ? "font-mono text-xs" : ""}`}>
          {display}
        </span>
        {copyValue && (
          <button
            type="button"
            onClick={onCopy}
            className="ml-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[color:var(--ink-3)] transition hover:bg-white hover:text-primary"
            title="Copy without @"
          >
            {copied ? <TickCircle size={14} color="#16A34A" variant="Bold" /> : <Copy size={14} color="currentColor" variant="Linear" />}
          </button>
        )}
      </div>
    </div>
  )
}

const fieldClass = "h-9 rounded-lg border-[color:var(--line)] bg-[color:var(--canvas)]"

export default function ClinicDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()

  const [tab, setTab] = useState<TabId>("overview")
  const [loading, setLoading] = useState(true)
  const [clinic, setClinic] = useState<any | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [savingClinic, setSavingClinic] = useState(false)
  const [savingOwner, setSavingOwner] = useState(false)
  const [showStopDialog, setShowStopDialog] = useState(false)
  const [showActivateDialog, setShowActivateDialog] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [subForm, setSubForm] = useState({
    isFreeTrial: false,
    trialDays: "30",
  })
  const [copiedOwner, setCopiedOwner] = useState(false)

  const [clinicForm, setClinicForm] = useState({
    clinicDisplayName: "",
    clinicUniqueName: "",
    rankingScore: "0",
    phone: "",
    email: "",
    telegram: "",
    shortDescription: "",
  })

  const [ownerForm, setOwnerForm] = useState({
    ownerId: "",
    displayName: "",
    userName: "",
    password: "",
    confirmPassword: "",
  })

  const load = useCallback(async () => {
    if (!params.id) return
    setLoading(true)
    try {
      const res = await apiFetch(`/v1/clinics/${params.id}`, {
        
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to load clinic")
        setClinic(null)
        return
      }
      const data = json.data
      setClinic(data)

      setClinicForm({
        clinicDisplayName: data.clinicDisplayName || "",
        clinicUniqueName: (data.clinicUniqueName || "").replace(/^@/, ""),
        rankingScore: String(data.ranking?.score ?? 0),
        phone: data.contacts?.phone || "",
        email: data.contacts?.email || "",
        telegram: data.contacts?.telegram || "",
        shortDescription: data.description?.short || "",
      })

      const owner = data.owners?.[0]
      setOwnerForm({
        ownerId: owner?._id || "",
        displayName: owner?.displayName || "",
        userName: (owner?.userName || "").replace(/^@/, ""),
        password: "",
        confirmPassword: "",
      })
    } catch {
      toast.error("Failed to load clinic")
      setClinic(null)
    } finally {
      setLoading(false)
    }
  }, [params.id])

  useEffect(() => {
    load()
  }, [load])

  const authHeaders = () => ({
    "Content-Type": "application/json",
  })

  const copyOwnerUsername = async (userName: string) => {
    const clean = userName.replace(/^@/, "")
    try {
      await navigator.clipboard.writeText(clean)
      setCopiedOwner(true)
      toast.success("Copied", { description: clean })
      setTimeout(() => setCopiedOwner(false), 1500)
    } catch {
      toast.error("Could not copy")
    }
  }

  const saveClinicInfo = async () => {
    if (!clinic) return
    setSavingClinic(true)
    try {
      const rankingScore = Number(clinicForm.rankingScore)
      const body: Record<string, unknown> = {
        clinicDisplayName: clinicForm.clinicDisplayName.trim(),
        clinicUniqueName: clinicForm.clinicUniqueName.trim().replace(/^@/, ""),
        rankingScore: Number.isFinite(rankingScore) ? rankingScore : 0,
        contacts: {
          phone: clinicForm.phone.trim() || null,
          email: clinicForm.email.trim() || null,
          telegram: clinicForm.telegram.trim() || null,
        },
        description: {
          short: clinicForm.shortDescription.trim() || null,
        },
      }

      const res = await apiFetch(`/v1/clinics/${clinic._id}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to update clinic")
        return
      }
      toast.success("Clinic updated")
      await load()
    } catch {
      toast.error("Failed to update clinic")
    } finally {
      setSavingClinic(false)
    }
  }

  const saveOwnerCredentials = async () => {
    if (!clinic || !ownerForm.ownerId) return
    if (ownerForm.password && ownerForm.password !== ownerForm.confirmPassword) {
      toast.error("Passwords do not match")
      return
    }
    if (ownerForm.password && ownerForm.password.length < 8) {
      toast.error("Password must be at least 8 characters")
      return
    }

    setSavingOwner(true)
    try {
      const body: Record<string, string> = {
        displayName: ownerForm.displayName.trim(),
        userName: ownerForm.userName.trim().replace(/^@/, ""),
      }
      if (ownerForm.password) body.password = ownerForm.password

      const res = await apiFetch(`/v1/clinics/${clinic._id}/owners/${ownerForm.ownerId}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to update owner")
        return
      }
      toast.success("Owner credentials updated")
      setOwnerForm((prev) => ({ ...prev, password: "", confirmPassword: "" }))
      await load()
    } catch {
      toast.error("Failed to update owner")
    } finally {
      setSavingOwner(false)
    }
  }

  const handleStopClinic = async () => {
    if (!clinic) return
    setActionLoading(true)
    try {
      const res = await apiFetch(`/v1/clinics/${clinic._id}/stop`, {
        method: "PATCH",
        headers: authHeaders(),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to stop clinic")
        return
      }
      toast.success("Clinic stopped")
      await load()
    } catch {
      toast.error("Failed to stop clinic")
    } finally {
      setActionLoading(false)
      setShowStopDialog(false)
    }
  }

  const handleActivateClinic = async () => {
    if (!clinic) return
    setActionLoading(true)
    try {
      const res = await apiFetch(`/v1/clinics/${clinic._id}/activate`, {
        method: "PATCH",
        headers: authHeaders(),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to activate clinic")
        return
      }
      toast.success("Clinic activated")
      await load()
    } catch {
      toast.error("Failed to activate clinic")
    } finally {
      setActionLoading(false)
      setShowActivateDialog(false)
    }
  }

  const handleDeleteClinic = async () => {
    if (!clinic) return
    setActionLoading(true)
    try {
      const res = await apiFetch(`/v1/clinics/${clinic._id}`, {
        method: "DELETE",
        
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to delete clinic")
        return
      }
      toast.success("Clinic deleted")
      router.push("/dashboard/clinics")
    } catch {
      toast.error("Failed to delete clinic")
    } finally {
      setActionLoading(false)
      setShowDeleteDialog(false)
    }
  }

  const handleUpdateSubscription = async () => {
    if (!clinic) return
    if (subForm.isFreeTrial) {
      const days = Number(subForm.trialDays)
      if (!Number.isFinite(days) || days < 1) {
        toast.error("Enter free trial days (1–365)")
        return
      }
    }
    setActionLoading(true)
    try {
      const body = subForm.isFreeTrial
        ? {
            billingMode: "trial" as const,
            trialDays: Math.max(1, Number(subForm.trialDays) || 30),
          }
        : { billingMode: "paid" as const }
      const res = await apiFetch(`/v1/clinics/${clinic._id}/plan`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to update subscription")
        return
      }
      toast.success(
        subForm.isFreeTrial
          ? `Free trial set (${subForm.trialDays} days)`
          : "Paid subscription renewed (+30 days)"
      )
      await load()
    } catch {
      toast.error("Failed to update subscription")
    } finally {
      setActionLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center text-[color:var(--ink-3)]">
        <Refresh size={20} color="currentColor" variant="Linear" className="mr-2 animate-spin" />
        Loading clinic…
      </div>
    )
  }

  if (!clinic) {
    return (
      <div className="space-y-3">
        <Button variant="outline" size="sm" onClick={() => router.push("/dashboard/clinics")}>
          <ArrowLeft2 size={16} color="currentColor" variant="Linear" className="mr-1.5" />
          Back
        </Button>
        <div className="rounded-xl border border-[color:var(--line)] bg-white p-10 text-center text-[color:var(--ink-3)]">
          Clinic not found
        </div>
      </div>
    )
  }

  const primaryOwner = clinic.owners?.[0]
  const ownerUsername = primaryOwner?.userName?.replace(/^@/, "") || ""
  const uniqueName = clinic.clinicUniqueName?.replace(/^@/, "") || ""
  const initials = (clinic.clinicDisplayName || "CL")
    .split(/\s+/)
    .map((w: string) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
  const ratingLabel = clinic.rating?.avg
    ? `${Number(clinic.rating.avg).toFixed(1)} (${clinic.rating.count})`
    : "No reviews yet"

  const tabs: { id: TabId; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "team", label: "Team" },
    { id: "resources", label: "Resources" },
    { id: "manage", label: "Manage" },
  ]

  return (
    <>
      <div className="w-full space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Button variant="outline" size="sm" onClick={() => router.push("/dashboard/clinics")}>
            <ArrowLeft2 size={16} color="currentColor" variant="Linear" className="mr-1.5" />
            Back to clinics
          </Button>
          <Button variant="outline" size="sm" onClick={load}>
            Refresh
          </Button>
        </div>

        <div>
          <h1 className="text-xl font-bold text-[color:var(--ink)]">Clinic details</h1>
          <p className="mt-0.5 text-sm text-[color:var(--ink-3)]">
            Edit clinic info, owner credentials, plan, and status.
          </p>
        </div>

        <div className="rounded-xl border border-[color:var(--line)] bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[color:var(--ink)] text-sm font-semibold text-white">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="truncate text-base font-semibold text-[color:var(--ink)]">
                    {clinic.clinicDisplayName}
                  </h2>
                  <Badge
                    className={
                      clinic.status === "active"
                        ? "border-transparent bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
                        : "border-transparent bg-[color:var(--canvas)] text-[color:var(--ink-2)] hover:bg-[color:var(--canvas)]"
                    }
                  >
                    {clinic.status}
                  </Badge>
                  <Badge variant="outline" className="capitalize">
                    {clinic.plan?.billingMode === "trial" || clinic.plan?.type === "starter"
                      ? "Trial"
                      : "Paid · 350k"}
                  </Badge>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(uniqueName).then(() => {
                      toast.success("Copied", { description: uniqueName })
                    })
                  }}
                  className="mt-0.5 inline-flex items-center gap-1 text-xs text-[color:var(--ink-3)] transition hover:text-primary"
                >
                  @{uniqueName}
                  <Copy size={12} color="currentColor" variant="Linear" />
                </button>
              </div>
            </div>

            {primaryOwner && (
              <button
                type="button"
                onClick={() => copyOwnerUsername(ownerUsername)}
                className="inline-flex max-w-full items-center gap-2 rounded-lg border border-[color:var(--line)] bg-[color:var(--canvas)] px-3 py-2 text-left transition hover:border-[color:var(--line)] hover:bg-[color:var(--canvas)]"
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--ink-3)]">
                    Primary owner
                  </p>
                  <p className="truncate text-sm font-medium text-[color:var(--ink)]">
                    {primaryOwner.displayName}
                  </p>
                  <p className="font-mono text-[11px] text-[color:var(--ink-3)]">@{ownerUsername}</p>
                </div>
                {copiedOwner ? (
                  <TickCircle size={14} color="#16A34A" variant="Bold" className="shrink-0" />
                ) : (
                  <Copy size={14} color="currentColor" variant="Linear" className="shrink-0 text-[color:var(--ink-3)]" />
                )}
              </button>
            )}
          </div>

          <div className="mt-3 flex gap-4 overflow-x-auto border-b border-[color:var(--line)]">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative shrink-0 pb-2 text-sm font-medium transition ${
                  tab === item.id ? "text-primary" : "text-[color:var(--ink-3)] hover:text-[color:var(--ink-2)]"
                }`}
              >
                {item.label}
                {tab === item.id && (
                  <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-primary" />
                )}
              </button>
            ))}
          </div>

          <div className="pt-4">
            {tab === "overview" && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  <Metric label="Branches" value={clinic.stats?.branchesCount || 0} />
                  <Metric label="Services" value={clinic.stats?.servicesCount || 0} />
                  <Metric label="Doctors" value={clinic.stats?.doctorsCount || 0} />
                  <Metric label="Ranking" value={clinic.ranking?.score || 0} />
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-semibold text-[color:var(--ink)]">Edit clinic information</h3>
                    <div className="space-y-1">
                      <Label className="text-xs text-[color:var(--ink-3)]">Clinic name</Label>
                      <Input
                        value={clinicForm.clinicDisplayName}
                        onChange={(e) =>
                          setClinicForm((p) => ({ ...p, clinicDisplayName: e.target.value }))
                        }
                        className={fieldClass}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-[color:var(--ink-3)]">Unique name</Label>
                      <Input
                        value={clinicForm.clinicUniqueName}
                        onChange={(e) =>
                          setClinicForm((p) => ({
                            ...p,
                            clinicUniqueName: e.target.value.replace(/^@/, ""),
                          }))
                        }
                        className={`${fieldClass} font-mono text-xs`}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-[color:var(--ink-3)]">Ranking score</Label>
                      <Input
                        type="number"
                        min={0}
                        value={clinicForm.rankingScore}
                        onChange={(e) =>
                          setClinicForm((p) => ({ ...p, rankingScore: e.target.value }))
                        }
                        className={fieldClass}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-[color:var(--ink-3)]">Short description</Label>
                      <Input
                        value={clinicForm.shortDescription}
                        onChange={(e) =>
                          setClinicForm((p) => ({ ...p, shortDescription: e.target.value }))
                        }
                        className={fieldClass}
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-sm font-semibold text-[color:var(--ink)]">Contacts & meta</h3>
                    <div className="space-y-1">
                      <Label className="text-xs text-[color:var(--ink-3)]">Phone</Label>
                      <Input
                        value={clinicForm.phone}
                        onChange={(e) => setClinicForm((p) => ({ ...p, phone: e.target.value }))}
                        className={fieldClass}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-[color:var(--ink-3)]">Email</Label>
                      <Input
                        type="email"
                        value={clinicForm.email}
                        onChange={(e) => setClinicForm((p) => ({ ...p, email: e.target.value }))}
                        className={fieldClass}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-[color:var(--ink-3)]">Telegram</Label>
                      <Input
                        value={clinicForm.telegram}
                        onChange={(e) => setClinicForm((p) => ({ ...p, telegram: e.target.value }))}
                        className={fieldClass}
                      />
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <ReadField label="Created" value={formatDateTime(clinic.createdAt)} />
                      <ReadField label="Last updated" value={formatDateTime(clinic.updatedAt)} />
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <ReadField label="Rating" value={ratingLabel} />
                      <ReadField
                        label="Owner last login"
                        value={
                          primaryOwner?.lastLoginAt
                            ? formatDateTime(primaryOwner.lastLoginAt)
                            : "Never"
                        }
                      />
                    </div>
                  </div>
                </div>

                <Button size="sm" onClick={saveClinicInfo} disabled={savingClinic}>
                  {savingClinic ? (
                    <>
                      <Refresh size={16} color="currentColor" variant="Linear" className="mr-1.5 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    "Save clinic changes"
                  )}
                </Button>

                <div className="border-t border-[color:var(--line)] pt-4">
                  <div className="mb-3">
                    <h3 className="text-sm font-semibold text-[color:var(--ink)]">
                      Edit owner admin credentials
                    </h3>
                    <p className="mt-0.5 text-xs text-[color:var(--ink-3)]">
                      Change display name, login username, or password. Leave password blank to keep
                      the current one.
                    </p>
                  </div>

                  <div className="grid gap-2.5 md:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs text-[color:var(--ink-3)]">Owner display name</Label>
                      <Input
                        value={ownerForm.displayName}
                        onChange={(e) =>
                          setOwnerForm((p) => ({ ...p, displayName: e.target.value }))
                        }
                        className={fieldClass}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-[color:var(--ink-3)]">Owner username</Label>
                      <Input
                        value={ownerForm.userName}
                        onChange={(e) =>
                          setOwnerForm((p) => ({
                            ...p,
                            userName: e.target.value.replace(/^@/, ""),
                          }))
                        }
                        className={`${fieldClass} font-mono text-xs`}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-[color:var(--ink-3)]">New password</Label>
                      <Input
                        type="password"
                        placeholder="Min 8 characters"
                        value={ownerForm.password}
                        onChange={(e) => setOwnerForm((p) => ({ ...p, password: e.target.value }))}
                        className={fieldClass}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-[color:var(--ink-3)]">Confirm password</Label>
                      <Input
                        type="password"
                        placeholder="Repeat new password"
                        value={ownerForm.confirmPassword}
                        onChange={(e) =>
                          setOwnerForm((p) => ({ ...p, confirmPassword: e.target.value }))
                        }
                        className={fieldClass}
                      />
                    </div>
                  </div>

                  <Button
                    size="sm"
                    onClick={saveOwnerCredentials}
                    disabled={savingOwner || !ownerForm.ownerId}
                    className="mt-3"
                  >
                    {savingOwner ? (
                      <>
                        <Refresh size={16} color="currentColor" variant="Linear" className="mr-1.5 animate-spin" />
                        Saving…
                      </>
                    ) : (
                      "Save owner credentials"
                    )}
                  </Button>
                </div>
              </div>
            )}

            {tab === "team" && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[color:var(--ink)]">
                  Owners ({clinic.owners?.length || 0})
                </h3>
                {clinic.owners?.length ? (
                  <div className="space-y-2">
                    {clinic.owners.map((owner: any, index: number) => {
                      const username = owner.userName?.replace(/^@/, "") || ""
                      return (
                        <div
                          key={owner._id || index}
                          className="flex flex-col gap-2 rounded-lg border border-[color:var(--line)] bg-[color:var(--canvas)]/70 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[color:var(--line)] text-xs font-semibold text-[color:var(--ink-2)]">
                              {(owner.displayName || "?").slice(0, 1).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-[color:var(--ink)]">{owner.displayName}</p>
                              <p className="text-[11px] capitalize text-[color:var(--ink-3)]">{owner.role}</p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copyOwnerUsername(username)}
                              className="inline-flex items-center gap-1 rounded-md border border-[color:var(--line)] bg-white px-2 py-1 font-mono text-[11px] text-[color:var(--ink-2)]"
                            >
                              @{username}
                              <Copy size={12} color="currentColor" variant="Linear" className="text-[color:var(--ink-3)]" />
                            </button>
                            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-[color:var(--ink-3)]">
                              {owner.lastLoginAt
                                ? `Last: ${formatDateTime(owner.lastLoginAt)}`
                                : "Never logged in"}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-[color:var(--ink-3)]">No owners found.</p>
                )}

                {clinic.doctors?.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h3 className="text-sm font-semibold text-[color:var(--ink)]">
                      Doctors ({clinic.doctors.length})
                    </h3>
                    {clinic.doctors.map((doctor: any, index: number) => (
                      <div
                        key={doctor._id || index}
                        className="flex items-center justify-between rounded-lg border border-[color:var(--line)] px-3 py-2"
                      >
                        <div>
                          <p className="text-sm font-medium text-[color:var(--ink)]">{doctor.fullName}</p>
                          {doctor.specialty && (
                            <p className="text-xs text-[color:var(--ink-3)]">{doctor.specialty}</p>
                          )}
                        </div>
                        <Badge variant="outline">
                          {doctor.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === "resources" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-[color:var(--ink)]">
                    Branches ({clinic.branches?.length || 0})
                  </h3>
                  {clinic.branches?.length ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {clinic.branches.map((branch: any, index: number) => (
                        <div
                          key={branch._id || index}
                          className="rounded-lg border border-[color:var(--line)] bg-[color:var(--canvas)]/70 p-3"
                        >
                          <p className="text-sm font-medium text-[color:var(--ink)]">{branch.name}</p>
                          {branch.address && (
                            <p className="mt-0.5 text-xs text-[color:var(--ink-3)]">
                              {typeof branch.address === "string"
                                ? branch.address
                                : `${branch.address.street}, ${branch.address.city}`}
                            </p>
                          )}
                          {branch.phone && (
                            <p className="mt-1.5 flex items-center gap-1 text-xs text-[color:var(--ink-2)]">
                              <Call size={12} color="currentColor" variant="Linear" />
                              {branch.phone}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-[color:var(--ink-3)]">No branches yet.</p>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-[color:var(--ink)]">
                    Services ({clinic.services?.length || 0})
                  </h3>
                  {clinic.services?.length ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {clinic.services.map((service: any, index: number) => (
                        <div
                          key={service._id || index}
                          className="rounded-lg border border-[color:var(--line)] bg-[color:var(--canvas)]/70 p-3"
                        >
                          <p className="text-sm font-medium text-[color:var(--ink)]">{service.title}</p>
                          {service.category && (
                            <p className="mt-0.5 text-xs text-[color:var(--ink-3)]">{service.category}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-[color:var(--ink-3)]">No services yet.</p>
                  )}
                </div>
              </div>
            )}

            {tab === "manage" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-[color:var(--ink)]">Clinic status</h3>
                  <p className="text-xs text-[color:var(--ink-3)]">
                    Stop the clinic to block owner logins, or delete it permanently.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {clinic.status === "active" ? (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setShowStopDialog(true)}
                        disabled={actionLoading}
                      >
                        <Forbidden size={16} color="currentColor" variant="Linear" className="mr-1.5" />
                        Stop clinic
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => setShowActivateDialog(true)}
                        disabled={actionLoading}
                        className="bg-emerald-600 hover:bg-emerald-700"
                      >
                        <Play size={16} color="currentColor" variant="Linear" className="mr-1.5" />
                        Activate clinic
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowDeleteDialog(true)}
                      disabled={actionLoading}
                      className="border-red-200 text-red-600 hover:bg-red-50"
                    >
                      <Trash size={16} color="currentColor" variant="Linear" className="mr-1.5" />
                      Delete permanently
                    </Button>
                  </div>
                </div>

                <div className="max-w-md space-y-3 rounded-lg border border-[color:var(--line)] bg-[color:var(--canvas)]/70 p-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[color:var(--ink)]">
                      Obuna (350 000 UZS / 30 kun)
                    </h3>
                    <p className="mt-1 text-xs text-[color:var(--ink-3)]">
                      Holat:{" "}
                      <span className="font-medium text-[color:var(--ink)]">
                        {clinic.plan?.billingMode === "trial" || clinic.plan?.type === "starter"
                          ? "Free trial"
                          : "Paid"}
                      </span>
                      {" · "}
                      Tugash:{" "}
                      <span className="font-medium text-[color:var(--ink)]">
                        {clinic.plan?.expiresAt
                          ? formatDateTime(clinic.plan.expiresAt)
                          : "—"}
                      </span>
                    </p>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-[color:var(--ink)]">
                    <input
                      type="checkbox"
                      checked={subForm.isFreeTrial}
                      onChange={(e) =>
                        setSubForm({ ...subForm, isFreeTrial: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-[color:var(--line)] accent-blue-700"
                    />
                    Free (sinov muddati)
                  </label>
                  {subForm.isFreeTrial ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="subTrialDays">Bepul kunlar</Label>
                      <Input
                        id="subTrialDays"
                        type="number"
                        min={1}
                        max={365}
                        value={subForm.trialDays}
                        onChange={(e) =>
                          setSubForm({ ...subForm, trialDays: e.target.value })
                        }
                        className={fieldClass}
                      />
                    </div>
                  ) : (
                    <p className="text-xs text-[color:var(--ink-3)]">
                      Toʻlovli yangilash: muddat +30 kun (agar hali faol boʻlsa — muddat oxiridan).
                    </p>
                  )}
                  <Button
                    size="sm"
                    className="bg-blue-700 hover:bg-blue-800"
                    disabled={actionLoading}
                    onClick={() => void handleUpdateSubscription()}
                  >
                    {subForm.isFreeTrial ? "Free trial belgilash" : "Paid obunani yangilash"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <AlertDialog open={showStopDialog} onOpenChange={setShowStopDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Stop Clinic?</AlertDialogTitle>
            <AlertDialogDescription>
              This will make the clinic inactive. All owners and staff will be unable to login.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleStopClinic}
              disabled={actionLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {actionLoading ? "Stopping..." : "Stop Clinic"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showActivateDialog} onOpenChange={setShowActivateDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Activate Clinic?</AlertDialogTitle>
            <AlertDialogDescription>
              This will make the clinic active again. All owners and staff will be able to login.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleActivateClinic}
              disabled={actionLoading}
              className="bg-green-600 hover:bg-green-700"
            >
              {actionLoading ? "Activating..." : "Activate Clinic"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Clinic Permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the clinic and all associated data. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteClinic}
              disabled={actionLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {actionLoading ? "Deleting..." : "Delete Permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
