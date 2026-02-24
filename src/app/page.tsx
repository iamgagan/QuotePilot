import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <main className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-4xl font-bold tracking-tight">QuotePilot</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Real insurance quotes from 8 carriers, in minutes.
        </p>
        <div className="mt-8">
          <Button asChild size="lg">
            <Link href="/quote/new">Get Quotes</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
