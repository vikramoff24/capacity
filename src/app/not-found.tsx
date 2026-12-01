import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const TITLE = 'Page not found';
const MESSAGE = 'That page doesn’t exist or has moved. Go back to the Overview to carry on.';
const BACK_LABEL = 'Go to Overview';

/** The app's 404 page. */
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-page">
      <Card className="max-w-md items-start gap-3 rounded-card border-0 p-card shadow-card">
        <h1 className="text-2xl font-normal">{TITLE}</h1>
        <p className="text-sm text-muted-foreground">{MESSAGE}</p>
        <Button asChild className="h-11 rounded-pill px-5">
          <Link href="/">{BACK_LABEL}</Link>
        </Button>
      </Card>
    </main>
  );
}
