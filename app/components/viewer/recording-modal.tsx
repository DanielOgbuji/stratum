import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Button } from "~/components/ui/button";
import { Spinner } from "~/components/ui/spinner";
import { FileArrowDown, ArrowsClockwise } from "@phosphor-icons/react";

interface RecordingModalProps {
  status: "idle" | "preparing" | "recording" | "finished";
  videoUrl: string | null;
  onClose: () => void;
}

export function RecordingModal({
  status,
  videoUrl,
  onClose,
}: RecordingModalProps) {
  const isOpen = status !== "idle";

  const handleDownload = () => {
    if (!videoUrl) return;
    const a = document.createElement("a");
    a.href = videoUrl;
    a.download = `stratum-flipbook-${Date.now()}.mp4`;
    a.click();
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {status === "preparing" && "Preparing flipbook"}
            {status === "recording" && "Recording active"}
            {status === "finished" && "Video ready"}
          </DialogTitle>
          <DialogDescription>
            {status === "preparing" &&
              "Generating textures and caching page renders…"}
            {status === "recording" &&
              "Do not close the page. The flipbook is rendering animation frames…"}
            {status === "finished" &&
              "Your MP4 video has been compiled successfully."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center justify-center border border-dashed border-border bg-muted/30 min-h-48 p-6">
          {status === "preparing" && (
            <div className="flex flex-col items-center gap-3">
              <Spinner className="size-6" />
              <span className="text-xs text-muted-foreground">
                Pre-rendering pages…
              </span>
            </div>
          )}

          {status === "recording" && (
            <div className="flex flex-col items-center gap-3">
              <div className="relative flex items-center justify-center size-8">
                <span className="absolute inline-flex size-full animate-ping bg-destructive/40" />
                <span className="relative inline-flex size-3 bg-destructive" />
              </div>
              <span className="text-xs text-destructive animate-pulse">
                Recording canvas…
              </span>
            </div>
          )}

          {status === "finished" && videoUrl && (
            <div className="w-full">
              <div className="relative aspect-video w-full bg-muted overflow-hidden border border-border">
                <video
                  src={videoUrl}
                  controls
                  autoPlay
                  loop
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          {status === "finished" ? (
            <>
              <Button variant="outline" onClick={onClose}>
                <ArrowsClockwise data-icon="inline-start" />
                Record again
              </Button>
              <Button onClick={handleDownload}>
                <FileArrowDown data-icon="inline-start" />
                Download video
              </Button>
            </>
          ) : (
            <Button variant="secondary" className="w-full" onClick={onClose}>
              Cancel recording
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
