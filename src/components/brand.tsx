export function Brand({ auth = false }: { auth?: boolean }) {
  return (
    <a className={`brand${auth ? " auth-brand" : ""}`} href="#" aria-label="AlgoPace home">
      <span className="brand-mark">
        a<span>.</span>
      </span>
      <span className="brand-name">algopace</span>
    </a>
  );
}
