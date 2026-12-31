import { ExternalLink } from "lucide-react";
import { SETTING_FIELDS, type SettingKey, type Source } from "@/lib/deal";

/** Where a default came from. No source means we made the call ourselves, and we say so. */
export function SourceLinks({ sources }: { sources: Source[] }) {
  if (sources.length === 0) return <span className="text-sm text-muted-foreground">Our assumption</span>;
  return (
    <span className="flex flex-wrap gap-x-4 text-sm">
      {sources.map((source) => (
        <a
          key={source.url + source.name}
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-1 rounded text-primary underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          {source.name}
          <ExternalLink aria-hidden className="size-3.5" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ))}
    </span>
  );
}

/** Only combine state defaults when they cite the same data and methodology. */
export function SourceList({ keys }: { keys: readonly SettingKey[] }) {
  const groups = new Map<string, SettingKey[]>();
  for (const key of keys) {
    const field = SETTING_FIELDS[key];
    const identity = JSON.stringify([key.split(".")[0], field.sources, field.note]);
    const group = groups.get(identity);
    if (group) group.push(key);
    else groups.set(identity, [key]);
  }
  return (
    <dl className="grid gap-x-12 md:grid-cols-2">
      {Array.from(groups.values(), (group) => {
        const field = SETTING_FIELDS[group[0]];
        const label = group.length === 1 ? field.label : `${field.label.split(",")[0]} (${group.map((key) => key.split(".")[1]).join(", ")})`;
        return (
          <div key={group[0]} className="border-t py-2">
            <dt className="text-sm font-medium">{label}</dt>
            <dd>
              {field.note && <p className="text-sm text-muted-foreground">{field.note}</p>}
              <SourceLinks sources={field.sources} />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
