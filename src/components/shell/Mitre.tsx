import { techniqueUrl, type Technique } from "../../engine/scenarios";

export function MitreTags({ techniques, small = false }: { techniques: Technique[]; small?: boolean }) {
  return (
    <div className={`mitre ${small ? "small" : ""}`}>
      {techniques.map((t) => (
        <a key={t.id} href={techniqueUrl(t)} target="_blank" rel="noreferrer" className={`mitre-tag ${t.framework === "ATLAS" ? "atlas" : ""}`} title={`${t.framework} ${t.id}: ${t.name}`} onClick={(e) => e.stopPropagation()}>
          <b>{t.id}</b>
          {!small && <span>{t.name}</span>}
        </a>
      ))}
    </div>
  );
}
