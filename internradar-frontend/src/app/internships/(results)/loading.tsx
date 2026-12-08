export default function LoadingInternships() {
  return (
    <div>
      <p role="status" className="text-sm text-mist">Loading internships…</p>
      <ul aria-hidden="true" className="mt-4 grid gap-3 md:grid-cols-2 md:gap-4">
        {["first", "second", "third", "fourth"].map((key) => (
          <li key={key} className="discovery-result min-h-44 rounded-xl p-4 md:p-5">
            <div className="h-5 w-3/4 rounded bg-raised" />
            <div className="mt-3 h-4 w-1/2 rounded bg-raised" />
            <div className="mt-2 h-4 w-2/3 rounded bg-raised" />
          </li>
        ))}
      </ul>
    </div>
  );
}
