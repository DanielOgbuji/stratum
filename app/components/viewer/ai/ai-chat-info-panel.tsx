import { useState, useEffect } from "react"
import { CaretLeftIcon } from "@phosphor-icons/react"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { ScrollArea } from "~/components/ui/scroll-area"
import { getApiKeysStatus, getActiveAiInfo } from "~/lib/ai/gemini-client"

interface AIChatInfoPanelProps {
  onClose: () => void
}

export function AIChatInfoPanel({ onClose }: Readonly<AIChatInfoPanelProps>) {
  const [apiKeysStatus, setApiKeysStatus] = useState(() => getApiKeysStatus())

  useEffect(() => {
    const timer = setInterval(() => {
      setApiKeysStatus(getApiKeysStatus())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  const activeAiInfo = getActiveAiInfo()

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-card min-h-0 overflow-hidden">
      <div className="flex items-center gap-2 border-b border-border px-2 py-2">
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-none text-muted-foreground hover:text-foreground shrink-0"
          onClick={onClose}
        >
          <CaretLeftIcon className="size-4" />
        </Button>
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          API Info
        </span>
      </div>
      <div className="min-h-0 flex-1 flex flex-col">
        <ScrollArea className="h-full">
        <div className="p-4 flex flex-col gap-5 select-none">

          {/* Active AI Model */}
          <div className="border border-border bg-card p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
              Model
            </div>
            <div className="flex items-center justify-between">
              <div className="font-mono text-xs text-foreground font-medium capitalize italic">
                {activeAiInfo.model}
              </div>
              <div className="font-mono text-[10px] text-sidebar-primary">
                {activeAiInfo.keyName}
              </div>
            </div>
          </div>

          {/* API Keys Burn Rate */}
          <div className="flex flex-col gap-2">
            <div className="text-[10px] text-center font-bold uppercase tracking-wider text-muted-foreground">
              Burn Rates
            </div>
            <div className="flex flex-col gap-3">
              {apiKeysStatus.map((status) => {
                const genRpmPct = Math.min(100, (status.generation.rpmUsed / 15) * 100)
                const genTpmPct = Math.min(100, (status.generation.tpmUsed / 250000) * 100)

                return (
                  <div key={status.keyIndex} className="border border-border bg-card p-3 pb-2 font-mono text-[10px] text-muted-foreground flex flex-col gap-2">
                    <div className="font-bold text-foreground border-b border-border/40 pb-3 pl-1 flex justify-between">
                      <span className="text-xs mt-px">{status.keyName}</span>
                      {status.keyName === activeAiInfo.keyName && (
                        <Badge variant="default" className="text-[10px]">
                          Active
                        </Badge>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 px-2">
                      <div className="flex flex-col">
                        <span className="text-[9px] uppercase tracking-wide text-muted-foreground/80">Generation RPM</span>
                        <span className="text-foreground font-semibold text-sm"><span className="text-muted-foreground">{status.generation.rpmUsed}</span> / 15 ({Math.round(genRpmPct)}%)</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[9px] uppercase tracking-wide text-muted-foreground/80">Generation TPM</span>
                        <span className="text-foreground font-semibold text-sm"><span className="text-muted-foreground">{status.generation.tpmUsed}</span> / 250K ({Math.round(genTpmPct)}%)</span>
                      </div>
                    </div>
                    <div className="text-[9px] text-muted-foreground/80 border-t border-border/40 pt-2 mt-1 flex justify-between">
                      <span>Gen RPD: {status.generation.rpdUsed} / 500</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </ScrollArea>
      </div>
    </div>
  )
}
