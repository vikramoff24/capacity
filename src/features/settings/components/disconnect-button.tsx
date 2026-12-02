'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { notify } from '@/lib/notify';

import { SETTINGS_COPY } from '../constants/settings-copy';
import { useAzureDevOpsConnection } from '../hooks/use-azure-devops-connection';

const COPY = SETTINGS_COPY.ado;

/** Disconnect, after a confirmation that says what is deleted and what stays. */
export function DisconnectButton({ teamId }: { teamId: string }) {
  const [open, setOpen] = useState(false);
  const { disconnect } = useAzureDevOpsConnection();
  const confirm = () =>
    disconnect.mutate(
      { teamId },
      {
        onSuccess: () => {
          void notify.success(COPY.disconnected);
          setOpen(false);
        },
      },
    );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="h-11 self-start text-xs text-hero-muted underline-offset-4 hover:underline"
        >
          {COPY.disconnect}
        </button>
      </DialogTrigger>
      <DialogContent className="rounded-card">
        <DialogTitle>{COPY.disconnectTitle}</DialogTitle>
        <DialogDescription>{COPY.disconnectBody}</DialogDescription>
        {disconnect.error && (
          <p role="alert" className="text-sm text-over">
            {disconnect.error.message}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="ghost" className="h-11 rounded-pill">
              {COPY.cancel}
            </Button>
          </DialogClose>
          <Button
            type="button"
            onClick={confirm}
            disabled={disconnect.isPending}
            className="h-11 rounded-pill bg-over text-brand-foreground hover:bg-over/90"
          >
            {COPY.disconnectConfirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
