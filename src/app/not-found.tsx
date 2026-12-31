import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-5xl font-bold text-primary">404</p>
      <h2 className="mt-3 text-2xl font-bold">Page not found</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        The resource you are looking for does not exist or has been moved.
      </p>
      <Button className="mt-6" asChild>
        <Link href="/">Return Home</Link>
      </Button>
    </div>
  );
}
