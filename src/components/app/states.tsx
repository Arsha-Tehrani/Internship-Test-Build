import { Skeleton } from "@/components/ui/skeleton";

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="mb-4 space-y-1 md:mb-6">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
      {children && <div className="max-w-prose text-muted-foreground">{children}</div>}
    </header>
  );
}

/** For empty lists, missing houses and errors. Say what happened and what to do next. */
export function Message({ title, heading: Heading = "h2", children, action }: {
  title: string;
  /** Use h1 when this is the whole page. */
  heading?: "h1" | "h2";
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-md rounded-xl border bg-card px-6 py-10 text-center">
      <Heading className="text-lg font-semibold">{title}</Heading>
      {children && <div className="mt-2 text-muted-foreground">{children}</div>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-4">
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-3 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-40 rounded-xl" />
        ))}
      </div>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-16 rounded-xl" />
      ))}
    </div>
  );
}

/** Goes next to the first place a page says "return". */
export function ReturnNote({ className }: { className?: string }) {
  return (
    <p className={className ?? "text-sm text-muted-foreground"}>
      <strong className="font-medium text-foreground">Return</strong> is the profit divided by the cash you put in. $10 profit on $100 is a 10%
      return.
    </p>
  );
}
