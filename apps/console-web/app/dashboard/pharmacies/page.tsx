"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Cookies from "js-cookie"
import { toast } from "sonner"
import { getApiUrl } from "@/lib/api"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DesktopTableShell,
  MobileCard,
  MobileList,
  MobileRow,
} from "@/components/mobile-list"

type PharmacyRow = {
  id: string
  name: string
  phone: string | null
  city: string
  street: string
  lat: number | null
  lng: number | null
  workingHours: string | null
  photoUrl: string | null
  isActive: boolean
}

export default function PharmaciesAdminPage() {
  const apiUrl = getApiUrl()
  const token = useMemo(() => Cookies.get("console_auth_token") || null, [])
  const [items, setItems] = useState<PharmacyRow[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState("")
  const [city, setCity] = useState("Tashkent")
  const [street, setStreet] = useState("")
  const [lat, setLat] = useState("")
  const [lng, setLng] = useState("")

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const res = await fetch(`${apiUrl}/v1/pharmacies/admin`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (!res.ok || !json?.success) {
        toast.error(json?.error ?? "Failed to load pharmacies")
        setItems([])
        return
      }
      setItems(json.data?.items ?? [])
    } catch {
      toast.error("Failed to load pharmacies")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [apiUrl, token])

  useEffect(() => {
    load()
  }, [load])

  const create = async () => {
    if (!token) return
    const body = {
      name: name.trim(),
      city: city.trim(),
      street: street.trim(),
      lat: Number(lat),
      lng: Number(lng),
    }
    const res = await fetch(`${apiUrl}/v1/pharmacies/admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    })
    if (res.ok) {
      setName("")
      setStreet("")
      setLat("")
      setLng("")
      load()
    }
  }

  const remove = async (id: string) => {
    if (!token) return
    const res = await fetch(`${apiUrl}/v1/pharmacies/admin/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    })
    if (res.ok) load()
  }

  const seed = async () => {
    if (!token) return
    const res = await fetch(`${apiUrl}/v1/pharmacies/admin/seed`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    })
    if (res.ok) load()
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Pharmacies"
        description="Manage pharmacy locations and seed nearest apteka data."
      />

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>Create</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 p-4 pt-0 sm:grid-cols-2 sm:p-6 sm:pt-0 lg:grid-cols-3">
          <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
          <Input placeholder="Street" value={street} onChange={(e) => setStreet(e.target.value)} />
          <Input placeholder="Lat" value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" />
          <Input placeholder="Lng" value={lng} onChange={(e) => setLng(e.target.value)} inputMode="decimal" />
          <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row lg:col-span-1 lg:flex-col">
            <Button className="w-full" onClick={create}>
              Create
            </Button>
            <Button variant="outline" className="w-full" onClick={seed}>
              Seed 12 samples
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>List</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
          {loading ? (
            <p className="py-8 text-sm text-[color:var(--ink-3)]">Loading...</p>
          ) : (
            <>
              <MobileList empty="No pharmacies yet.">
                {items.map((it) => (
                  <MobileCard key={it.id}>
                    <p className="mb-2 text-[16px] font-semibold text-[color:var(--ink)]">{it.name}</p>
                    <MobileRow
                      label="Address"
                      value={[it.city, it.street].filter(Boolean).join(", ") || "—"}
                    />
                    <MobileRow label="Geo" value={`${it.lat ?? "—"}, ${it.lng ?? "—"}`} mono />
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 w-full border-[color:var(--err)] text-[color:var(--err)]"
                      onClick={() => remove(it.id)}
                    >
                      Delete
                    </Button>
                  </MobileCard>
                ))}
              </MobileList>

              <DesktopTableShell>
                <table className="w-full text-sm">
                  <thead className="bg-[color:var(--canvas)] text-left text-[color:var(--ink-2)]">
                    <tr>
                      <th className="p-3">Name</th>
                      <th className="p-3">Address</th>
                      <th className="p-3">Geo</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it) => (
                      <tr key={it.id} className="border-t border-[color:var(--line)]">
                        <td className="p-3 font-medium text-[color:var(--ink)]">{it.name}</td>
                        <td className="p-3 text-[color:var(--ink-2)]">
                          {[it.city, it.street].filter(Boolean).join(", ")}
                        </td>
                        <td className="p-3 text-[color:var(--ink-2)]">
                          {it.lat}, {it.lng}
                        </td>
                        <td className="p-3">
                          <button
                            className="min-h-11 rounded-full px-3 py-2 text-xs font-semibold text-[color:var(--err)]"
                            onClick={() => remove(it.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </DesktopTableShell>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
