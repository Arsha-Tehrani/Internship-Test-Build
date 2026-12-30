import Link from "next/link";
import { Message } from "@/components/app/states";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <Message heading="h1" title="We can't find that page" action={<Link href="/" className={buttonVariants()}>See all deals</Link>}>
      The link may be old, or the house may be gone.
    </Message>
  );
}
