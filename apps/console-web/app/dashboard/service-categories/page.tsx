"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { apiFetch } from "@/lib/api-client"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { FolderOpen, Add, Trash, Edit2, CloseCircle } from "iconsax-react"

type Category = {
  _id: string
  name: string
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export default function ServiceCategoriesPage() {
  const [items, setItems] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Category | null>(null)
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch(`/v1/service-categories/admin`, {
        
      })
      const json = await res.json()
      if (!res.ok || !json?.success) {
        toast.error(json?.error ?? "Failed to load categories")
        setItems([])
        return
      }
      setItems(json.data?.items ?? [])
    } catch {
      toast.error("Failed to load categories")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const remove = async (id: string) => {
    if (!confirm("Delete this category? Clinics will no longer be able to assign it to new services.")) return
    const res = await apiFetch(`/v1/service-categories/admin/${id}`, {
      method: "DELETE",
      
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json?.success) {
      toast.error(json?.error ?? "Failed to delete")
      return
    }
    toast.success("Category deleted")
    load()
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-h1 text-[color:var(--ink)]">Service categories</h1>
          <p className="text-[color:var(--ink-3)] mt-2 text-sm">
            Platform-wide categories. Clinics pick from this list when creating services.
          </p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Add size={16} color="currentColor" variant="Linear" className="mr-2" />
          Add category
        </Button>
      </div>

      <div className="mb-4 text-sm text-[color:var(--ink-3)]">
        Total: <span className="font-semibold text-[color:var(--ink)]">{items.length}</span>
      </div>

      {loading ? (
        <div className="text-[color:var(--ink-3)] py-16 text-center">Loading...</div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[color:var(--line)] bg-white px-6 py-16 text-center">
          <FolderOpen size={40} color="currentColor" variant="Linear" className="mx-auto text-[color:var(--ink-3)]" />
          <p className="mt-3 text-sm font-medium text-[color:var(--ink)]">No categories yet</p>
          <p className="mt-1 text-sm text-[color:var(--ink-3)]">Create the first platform category.</p>
          <Button className="mt-4" onClick={() => setCreating(true)}>
            <Add size={16} color="currentColor" variant="Linear" className="mr-2" />
            Add category
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[color:var(--line)] bg-white">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-[color:var(--line)] bg-[color:var(--canvas)]/80">
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[color:var(--ink-3)]">
                  Category
                </th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[color:var(--ink-3)]">
                  Status
                </th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[color:var(--ink-3)]">
                  Updated
                </th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[color:var(--ink-3)] w-24" />
              </tr>
            </thead>
            <tbody>
              {items.map((cat) => (
                <tr key={cat._id} className="border-b border-slate-50 last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                        <FolderOpen size={16} color="currentColor" variant="Linear" />
                      </div>
                      <span className="text-sm font-medium text-[color:var(--ink)]">{cat.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${
                        cat.isActive
                          ? "border-green-200 bg-green-50 text-green-700"
                          : "border-[color:var(--line)] bg-[color:var(--canvas)] text-[color:var(--ink-2)]"
                      }`}
                    >
                      {cat.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-[color:var(--ink-3)]">
                    {new Date(cat.updatedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditing(cat)}>
                        <Edit2 size={14} color="currentColor" variant="Linear" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => remove(cat._id)}>
                        <Trash size={14} color="#E11D48" variant="Linear" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(creating || editing) && (
        <CategoryEditor
          existing={editing}
          onClose={() => {
            setCreating(false)
            setEditing(null)
          }}
          onSaved={() => {
            setCreating(false)
            setEditing(null)
            load()
          }}
        />
      )}
    </div>
  )
}

function CategoryEditor({
  existing,
  onClose,
  onSaved
}: {
  existing: Category | null
  onClose: () => void
  onSaved: () => void
}) {
  const [name, setName] = useState(existing?.name ?? "")
  const [isActive, setIsActive] = useState(existing?.isActive ?? true)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    const trimmed = name.trim()
    if (!trimmed) {
      toast.error("Name is required")
      return
    }
    setSaving(true)
    try {
      const path = existing
        ? `/v1/service-categories/admin/${existing._id}`
        : `/v1/service-categories/admin`
      const res = await apiFetch(path, {
        method: existing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: trimmed, isActive }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.success) {
        toast.error(json?.error ?? "Failed to save")
        return
      }
      toast.success(existing ? "Category updated" : "Category created")
      onSaved()
    } catch {
      toast.error("Network error")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-[color:var(--line)] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[color:var(--line)] px-5 py-4">
          <h2 className="text-lg font-semibold text-[color:var(--ink)]">
            {existing ? "Edit category" : "New category"}
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[color:var(--ink-3)] hover:bg-[color:var(--canvas)]">
            <CloseCircle size={20} color="currentColor" variant="Linear" />
          </button>
        </div>
        <div className="space-y-4 px-5 py-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[color:var(--ink-2)]">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Diagnostika"
              className="w-full rounded-lg border border-[color:var(--line)] px-3 py-2 text-sm outline-none focus:border-[color:var(--ink-3)]"
              autoFocus
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-[color:var(--ink-2)]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[color:var(--line)]"
            />
            Active (visible to clinics)
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-[color:var(--line)] px-5 py-4">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : existing ? "Save" : "Create"}
          </Button>
        </div>
      </div>
    </div>
  )
}
