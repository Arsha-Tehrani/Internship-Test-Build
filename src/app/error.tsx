"use client";

import { ReloadButton } from "@/components/app/reload-button";
import { Message } from "@/components/app/states";

export default function ErrorPage() {
  return (
    <Message heading="h1" title="Something went wrong on this page" action={<ReloadButton />}>
      Your saved changes are safe. Try loading it again.
    </Message>
  );
}
