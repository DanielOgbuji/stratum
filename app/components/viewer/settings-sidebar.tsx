import * as React from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { ScrollArea } from "~/components/ui/scroll-area"
import type { ViewerOptions } from "~/hooks/use-stratum-viewer"
import { GearIcon, BookOpenIcon, RulerIcon, XIcon } from "@phosphor-icons/react"
import { SettingsGeneral } from "./settings-general"
import { SettingsFlipbook } from "./settings-flipbook"
import { SettingsTesting } from "./settings-testing"
import { Button } from "~/components/ui/button"
import { cn } from "~/lib/utils"

interface SettingsSidebarProps {
  open: boolean
  options: ViewerOptions
  onChange: (options: Partial<ViewerOptions>) => void
  isRTL: boolean
  pageCount: number
  onForceRedraw: () => void
  onClose: () => void
}

export function SettingsSidebar({
  open,
  options,
  onChange,
  isRTL,
  pageCount,
  onForceRedraw,
  onClose,
}: SettingsSidebarProps) {
  const [activeTab, setActiveTab] = React.useState("general")
  const prevOpen = React.useRef(open)

  React.useEffect(() => {
    if (prevOpen.current && !open) {
      document.activeElement instanceof HTMLElement && document.activeElement.blur()
    }
    prevOpen.current = open
  }, [open])

  return (
    <aside
      aria-label="Settings"
      aria-hidden={!open}
      inert={!open ? true : undefined}
      className={cn(
        // Fixed overlay, anchored to the right edge, full height, z-50 like the original Sheet
        "fixed inset-y-0 right-0 z-50 flex w-80 flex-col border-l border-border bg-popover shadow-lg",
        "text-xs/relaxed text-popover-foreground",
        // Slide in from the right — closed: off-screen right; open: on-screen
        "transition-transform duration-300 ease-in-out",
        open ? "translate-x-0" : "translate-x-full pointer-events-none"
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-0">
        <h2 className="font-heading text-sm font-medium text-foreground">Settings</h2>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          aria-label="Close settings"
        >
          <XIcon />
        </Button>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        <TabsList variant="line" className="mt-4 w-full shadow-lg">
          <TabsTrigger value="general">
            <GearIcon />
            General
          </TabsTrigger>
          <TabsTrigger value="flipbook">
            <BookOpenIcon />
            Book
          </TabsTrigger>
          <TabsTrigger value="testing">
            <RulerIcon />
            Render
          </TabsTrigger>
        </TabsList>

        <ScrollArea className="min-h-0 flex-1">
          <div className="p-4">
            <TabsContent value="general" className="mt-0">
              <SettingsGeneral options={options} onChange={onChange} />
            </TabsContent>
            <TabsContent value="flipbook" className="mt-0">
              <SettingsFlipbook options={options} onChange={onChange} />
            </TabsContent>
            <TabsContent value="testing" className="mt-0">
              <SettingsTesting
                options={options}
                onChange={onChange}
                isRTL={isRTL}
                pageCount={pageCount}
              />
            </TabsContent>
          </div>
        </ScrollArea>
      </Tabs>
    </aside>
  )
}
