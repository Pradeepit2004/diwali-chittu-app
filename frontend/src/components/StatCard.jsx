// White rounded card showing one total (e.g. "Total collected ₹97,500")
export default function StatCard({ label, value, hint, accent = 'text-maroon-800' }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-soft">
      <p className="text-sm leading-snug text-maroon-700/80">{label}</p>
      <p className={`mt-1 text-xl font-bold sm:text-2xl ${accent}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-maroon-700/60">{hint}</p>}
    </div>
  )
}
