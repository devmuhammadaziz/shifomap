/** Soft pastel blobs + grain behind every patient page shell. */
export function Atmosphere({ admin = false }: { admin?: boolean }) {
  return (
    <div className="sy-atmosphere" aria-hidden>
      <div
        className="sy-atmosphere__blob sy-atmosphere__blob--brand"
        style={admin ? { opacity: 0.08 } : undefined}
      />
      {!admin ? <div className="sy-atmosphere__blob sy-atmosphere__blob--violet" /> : null}
      <div className="sy-atmosphere__grain" />
    </div>
  )
}
