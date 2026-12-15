"use client"

import { useState, useEffect } from "react"
import { apiFetch } from "@/lib/api-client"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Add, Eye, Refresh, Play, SearchNormal1, Copy, TickCircle } from "iconsax-react"
import { formatDateTime } from "@/lib/format-date"
import { toast } from "sonner"

interface Clinic {
  _id: string
  clinicDisplayName: string
  clinicUniqueName: string
  status: string
  plan?: {
    type: string
    billingMode?: string
    priceMonthly?: number
    startedAt: string
    expiresAt: string | null
  }
  ranking?: { score: number; boosted: boolean }
  rating?: { avg: number; count: number }
  owners?: Array<{
    _id: string
    displayName: string
    userName: string
    role: string
    lastLoginAt: string | null
  }>
  stats?: {
    branchesCount: number
    servicesCount: number
    doctorsCount: number
    adminsCount: number
  }
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export default function ClinicsPage() {
  const router = useRouter()
  const [clinics, setClinics] = useState<Clinic[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [searchLoading, setSearchLoading] = useState(false)
  const [activatingClinicId, setActivatingClinicId] = useState<string | null>(null)
  const [copiedUsername, setCopiedUsername] = useState<string | null>(null)

  // Create form — single 350 000 UZS / 30 days plan; optional free trial
  const [formData, setFormData] = useState({
    clinicDisplayName: "",
    clinicUniqueName: "",
    ownerUserName: "",
    ownerDisplayName: "",
    ownerPassword: "",
    isFreeTrial: false,
    trialDays: "30",
  })

  const copyOwnerUsername = async (userName: string) => {
    const value = userName.replace(/^@/, "")
    try {
      await navigator.clipboard.writeText(value)
      setCopiedUsername(value)
      toast.success("Username copied", { description: value })
      setTimeout(() => setCopiedUsername(null), 1500)
    } catch {
      toast.error("Could not copy username")
    }
  }

  // Fetch clinics on mount
  useEffect(() => {
    fetchClinics()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Debounced search effect
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery) {
        setSearchLoading(true)
        fetchClinics(searchQuery)
      } else {
        fetchClinics()
      }
    }, 1000) // 1.2 seconds debounce

    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery])

  const fetchClinics = async (search?: string) => {
    if (!search) setLoading(true)
    try {
      const searchParam = search ? `&search=${encodeURIComponent(search)}` : ""
      const response = await apiFetch(`/v1/clinics?limit=100${searchParam}`)

      const data = await response.json()
      if (!response.ok || !data.success) {
        toast.error(data.error || "Failed to load clinics")
        if (!search) setClinics([])
        return
      }
      setClinics(data.data?.clinics ?? [])
    } catch (err) {
      toast.error("Failed to load clinics")
      setError("Failed to load clinics")
    } finally {
      setLoading(false)
      setSearchLoading(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setCreating(true)

    try {
      const payload = {
        clinicDisplayName: formData.clinicDisplayName,
        clinicUniqueName: formData.clinicUniqueName,
        ownerUserName: formData.ownerUserName,
        ownerDisplayName: formData.ownerDisplayName,
        ownerPassword: formData.ownerPassword,
        isFreeTrial: formData.isFreeTrial,
        ...(formData.isFreeTrial
          ? { trialDays: Math.max(1, Number(formData.trialDays) || 30) }
          : {}),
      }
      const response = await apiFetch(`/v1/clinics/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        const message = data.error || "Failed to create clinic"
        setError(message)
        toast.error(message)
        setCreating(false)
        return
      }

      // Success - refresh list and close dialog
      await fetchClinics()
      setCreateOpen(false)
      setFormData({
        clinicDisplayName: "",
        clinicUniqueName: "",
        ownerUserName: "",
        ownerDisplayName: "",
        ownerPassword: "",
        isFreeTrial: false,
        trialDays: "30",
      })
    } catch (err) {
      setError("Something went wrong")
      toast.error("Something went wrong")
    } finally {
      setCreating(false)
    }
  }

  const handleActivateClinic = async (clinicId: string, clinicName: string) => {
    setActivatingClinicId(clinicId)
    try {
      const response = await apiFetch(`/v1/clinics/${clinicId}/activate`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
      })
      const data = await response.json()

      if (response.ok && data.success) {
        toast.success("Clinic Activated", {
          description: `${clinicName} has been activated successfully.`,
        })
        fetchClinics()
      } else {
        toast.error("Failed to Activate", {
          description: data.error || "Could not activate the clinic.",
        })
      }
    } catch (error) {
      toast.error("Network Error", {
        description: "Failed to connect to the server.",
      })
    } finally {
      setActivatingClinicId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Refresh size={32} color="currentColor" variant="Linear" className="animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-h1 text-[color:var(--ink)]">Clinics</h1>
          <p className="mt-1 font-body text-[15px] font-medium text-[color:var(--ink-2)]">Manage all clinics ({clinics.length})</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <div className="relative w-full sm:w-64">
            <SearchNormal1 size={16} color="currentColor" variant="Linear" className="absolute left-3 top-1/2 -translate-y-1/2 transform text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search clinics..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
            {searchLoading && (
              <Refresh size={16} color="currentColor" variant="Linear" className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}
          </div>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="w-full sm:w-auto">
                <Add size={16} color="currentColor" variant="Linear" className="mr-2" />
                Create clinic
              </Button>
            </DialogTrigger>
          <DialogContent className="w-[calc(100vw-2rem)] max-w-lg">
            <DialogHeader>
              <DialogTitle>Create new clinic</DialogTitle>
              <p className="text-sm text-muted-foreground">Add a new clinic to the platform</p>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 py-4">
              {error && (
                <div className="bg-red-50 text-red-800 border border-red-200 rounded-md px-4 py-3 text-sm">
                  {error}
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="clinicDisplayName">Clinic Display Name *</Label>
                <Input
                  id="clinicDisplayName"
                  placeholder="City Medical Center"
                  value={formData.clinicDisplayName}
                  onChange={(e) => setFormData({ ...formData, clinicDisplayName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="clinicUniqueName">Clinic Unique Name *</Label>
                <Input
                  id="clinicUniqueName"
                  placeholder="city-medical-center"
                  value={formData.clinicUniqueName}
                  onChange={(e) => setFormData({ ...formData, clinicUniqueName: e.target.value })}
                  pattern="[a-zA-Z0-9_-]+"
                  title="Only letters, numbers, _ and -"
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Only letters, numbers, underscores and hyphens
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ownerUserName">Owner Username *</Label>
                <Input
                  id="ownerUserName"
                  placeholder="johndoe"
                  value={formData.ownerUserName}
                  onChange={(e) => setFormData({ ...formData, ownerUserName: e.target.value })}
                  pattern="[a-zA-Z0-9_-]+"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ownerDisplayName">Owner Display Name *</Label>
                <Input
                  id="ownerDisplayName"
                  placeholder="John Doe"
                  value={formData.ownerDisplayName}
                  onChange={(e) => setFormData({ ...formData, ownerDisplayName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ownerPassword">Owner Password *</Label>
                <Input
                  id="ownerPassword"
                  type="password"
                  placeholder="Min 8 characters"
                  value={formData.ownerPassword}
                  onChange={(e) => setFormData({ ...formData, ownerPassword: e.target.value })}
                  minLength={8}
                  required
                />
              </div>
              <div className="space-y-3 rounded-lg border border-[color:var(--line)] bg-[color:var(--canvas)]/60 p-3">
                <div>
                  <p className="text-sm font-semibold text-[color:var(--ink)]">Obuna</p>
                  <p className="mt-0.5 text-xs text-[color:var(--ink-3)]">
                    Avtomatik: <span className="font-medium text-[color:var(--ink)]">350 000 UZS / 30 kun</span>
                  </p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-[color:var(--ink)]">
                  <input
                    type="checkbox"
                    checked={formData.isFreeTrial}
                    onChange={(e) =>
                      setFormData({ ...formData, isFreeTrial: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-[color:var(--line)] accent-blue-700"
                  />
                  Free (sinov muddati)
                </label>
                {formData.isFreeTrial ? (
                  <div className="space-y-2">
                    <Label htmlFor="trialDays">Bepul kunlar soni</Label>
                    <Input
                      id="trialDays"
                      type="number"
                      min={1}
                      max={365}
                      value={formData.trialDays}
                      onChange={(e) => setFormData({ ...formData, trialDays: e.target.value })}
                      required
                    />
                  </div>
                ) : (
                  <p className="text-xs text-[color:var(--ink-3)]">
                    Toʻlovli obuna: muddat bugundan +30 kun hisoblanadi.
                  </p>
                )}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={creating}>
                  {creating ? "Creating..." : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card className="overflow-hidden border-[color:var(--line)]/80 shadow-editorial">
        <CardHeader className="border-b border-[color:var(--line)] bg-[color:var(--canvas)]/60 p-4 sm:p-6">
          <CardTitle className="text-base font-semibold">All clinics</CardTitle>
          <p className="text-sm text-muted-foreground">{clinics.length} total clinics</p>
        </CardHeader>
        <CardContent className="p-0">
          {/* Mobile cards */}
          <div className="space-y-3 p-4 md:hidden">
            {clinics.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No clinics found. Create your first clinic!
              </p>
            ) : (
              clinics.map((clinic) => {
                const owner = clinic.owners?.[0]
                const username = owner?.userName?.replace(/^@/, "") || ""
                return (
                  <div
                    key={clinic._id}
                    className="rounded-[24px] border border-[color:var(--line)] bg-white p-4 shadow-editorial"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[16px] font-semibold text-[color:var(--ink)]">
                          {clinic.clinicDisplayName}
                        </p>
                        <p className="mt-1 text-[13px] font-medium text-[color:var(--ink-2)]">
                          {owner?.displayName || "—"}
                          {username ? ` · @${username}` : ""}
                        </p>
                      </div>
                      <Badge
                        className={
                          clinic.status === "active"
                            ? "border-transparent bg-emerald-100 text-emerald-700"
                            : clinic.status === "suspended"
                              ? "border-transparent bg-red-100 text-red-700"
                              : "border-transparent bg-[color:var(--canvas)] text-[color:var(--ink-2)]"
                        }
                      >
                        {clinic.status}
                      </Badge>
                    </div>
                    <p className="mt-2 text-[12px] font-medium text-[color:var(--ink-3)]">
                      Obuna:{" "}
                      {clinic.plan?.billingMode === "trial" || clinic.plan?.type === "starter"
                        ? "Free trial"
                        : "350 000 UZS / oy"}{" "}
                      · {formatDateTime(clinic.updatedAt)}
                    </p>
                    <div className="mt-3 flex flex-col gap-2">
                      {clinic.status === "inactive" ? (
                        <Button
                          size="sm"
                          className="w-full bg-emerald-600 hover:bg-emerald-700"
                          onClick={() => handleActivateClinic(clinic._id, clinic.clinicDisplayName)}
                          disabled={activatingClinicId === clinic._id}
                        >
                          {activatingClinicId === clinic._id ? (
                            <Refresh size={16} color="currentColor" variant="Linear" className="mr-1 animate-spin" />
                          ) : (
                            <Play size={16} color="currentColor" variant="Linear" className="mr-1" />
                          )}
                          Activate
                        </Button>
                      ) : null}
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => router.push(`/dashboard/clinics/${clinic._id}`)}
                      >
                        <Eye size={16} color="currentColor" variant="Linear" className="mr-1" />
                        Details
                      </Button>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          <div className="hidden overflow-x-auto overscroll-x-contain md:block [-webkit-overflow-scrolling:touch]">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">Clinic</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Last updated</TableHead>
                  <TableHead className="pr-6 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clinics.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-14 text-center text-muted-foreground">
                      No clinics found. Create your first clinic!
                    </TableCell>
                  </TableRow>
                ) : (
                  clinics.map((clinic) => {
                    const owner = clinic.owners?.[0]
                    const username = owner?.userName?.replace(/^@/, "") || ""
                    const isCopied = Boolean(username && copiedUsername === username)

                    return (
                      <TableRow key={clinic._id} className="group hover:bg-[color:var(--canvas)]/90">
                        <TableCell className="pl-6">
                          <p className="font-semibold text-[color:var(--ink)]">{clinic.clinicDisplayName}</p>
                        </TableCell>
                        <TableCell className="font-medium text-[color:var(--ink)]">
                          {owner?.displayName || "—"}
                        </TableCell>
                        <TableCell>
                          {owner ? (
                            <button
                              type="button"
                              onClick={() => copyOwnerUsername(owner.userName)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--line)] bg-white px-2.5 py-1.5 font-mono text-xs text-[color:var(--ink-2)] shadow-sm transition hover:border-[color:var(--line)] hover:bg-[color:var(--canvas)] active:scale-[0.98]"
                              title="Copy username without @"
                            >
                              <span>@{username}</span>
                              {isCopied ? (
                                <TickCircle size={14} color="#16A34A" variant="Bold" />
                              ) : (
                                <Copy size={14} color="currentColor" variant="Linear" className="text-[color:var(--ink-3)]" />
                              )}
                            </button>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={
                              clinic.status === "active"
                                ? "border-transparent bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
                                : clinic.status === "suspended"
                                  ? "border-transparent bg-red-100 text-red-700 hover:bg-red-100"
                                  : "border-transparent bg-[color:var(--canvas)] text-[color:var(--ink-2)] hover:bg-[color:var(--canvas)]"
                            }
                          >
                            {clinic.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize font-medium">
                            {clinic.plan?.billingMode === "trial" ||
                            clinic.plan?.type === "starter"
                              ? "Trial"
                              : "Paid"}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-[color:var(--ink-2)]">
                          {formatDateTime(clinic.updatedAt)}
                        </TableCell>
                        <TableCell className="pr-6">
                          <div className="flex justify-end gap-2">
                            {clinic.status === "inactive" && (
                              <Button
                                variant="default"
                                size="sm"
                                onClick={() => handleActivateClinic(clinic._id, clinic.clinicDisplayName)}
                                disabled={activatingClinicId === clinic._id}
                                className="bg-emerald-600 hover:bg-emerald-700"
                              >
                                {activatingClinicId === clinic._id ? (
                                  <Refresh size={16} color="currentColor" variant="Linear" className="mr-1 animate-spin" />
                                ) : (
                                  <Play size={16} color="currentColor" variant="Linear" className="mr-1" />
                                )}
                                Activate
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => router.push(`/dashboard/clinics/${clinic._id}`)}
                              className="border-[color:var(--line)]"
                            >
                              <Eye size={16} color="currentColor" variant="Linear" className="mr-1" />
                              Details
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
