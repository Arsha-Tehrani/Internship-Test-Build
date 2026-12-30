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

/** "Property tax, Texas" to "Property tax" */
const baseName = (key: SettingKey) => SETTING_FIELDS[key].label.split(",")[0];

/** Every value with where it came from. The states share one source, so they share one line. */
export function SourceList({ keys }: { keys: readonly SettingKey[] }) {
  const names = keys.map(baseName);
  return (
    <dl className="grid gap-x-12 md:grid-cols-2">
      {keys.map((key, index) => {
        const name = names[index];
        if (names.indexOf(name) < index) return null;
        const field = SETTING_FIELDS[key];
        return (
          <div key={key} className="border-t py-2">
            <dt className="text-sm font-medium">{names.lastIndexOf(name) > index ? `${name}, every state` : field.label}</dt>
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
