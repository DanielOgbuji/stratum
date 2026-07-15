import * as React from "react"
import { Dialog, DialogContent, DialogTitle } from "~/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { ScrollArea } from "~/components/ui/scroll-area"
import { Button } from "~/components/ui/button"
import type { ViewerOptions } from "~/hooks/use-stratum-viewer"
import { GearIcon, BookOpenIcon, RulerIcon, BooksIcon } from "@phosphor-icons/react"
import { SettingsGeneral } from "./settings-general"
import { SettingsFlipbook } from "./settings-flipbook"
import { SettingsTesting } from "./settings-testing"
import { LibrarySection } from "./settings/library-section"

interface SettingsDialogProps {
  open: boolean
  options: ViewerOptions
  onChange: (options: Partial<ViewerOptions>) => void
  isRTL: boolean
  pageCount: number
  onClose: () => void
  userName: string
  onUserNameChange: (name: string) => void
  onStorageSaved?: () => void
}

let _lastSettingsTab = "general"

export function SettingsDialog({
  open,
  options,
  onChange,
  isRTL: _isRTL,
  pageCount: _pageCount,
  onClose,
  userName,
  onUserNameChange,
  onStorageSaved,
}: Readonly<SettingsDialogProps>) {
  const [activeTab, setActiveTab] = React.useState(_lastSettingsTab)

  const handleTabChange = React.useCallback((value: string) => {
    _lastSettingsTab = value
    setActiveTab(value)
  }, [])

  const hasOpenDropdownRef = React.useRef(false)
  React.useEffect(() => {
    const handler = () => {
      hasOpenDropdownRef.current = !!document.querySelector(
        '[data-slot="select-content"][data-state="open"]'
      )
    }
    document.addEventListener("pointerdown", handler, { capture: true })
    return () => document.removeEventListener("pointerdown", handler, { capture: true })
  }, [])

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="h-[65vh] flex flex-col p-0 gap-0" style={{ maxWidth: 'min(56rem, calc(100% - 2rem))' }} showCloseButton={false} onPointerDownOutside={(e) => {
        if (hasOpenDropdownRef.current) {
          e.preventDefault()
        }
      }}>
        <DialogTitle className="absolute m-6 mb-0 text-muted-foreground">Settings</DialogTitle>
        <Tabs
          orientation="vertical"
          value={activeTab}
          onValueChange={handleTabChange}
          className="flex flex-row flex-1 min-h-0 gap-0"
        >
          <TabsList variant="line" className="w-48 shrink-0 flex-col items-stretch border-r border-border pt-14 h-full! justify-start">
            <TabsTrigger value="general" className="h-auto flex-none py-0! px-2">
              <Button asChild className="w-full justify-start gap-3" variant="ghost">
                <span><GearIcon /> General</span>
              </Button>
            </TabsTrigger>
            <TabsTrigger value="flipbook" className="h-auto flex-none py-0! px-2">
              <Button asChild className="w-full justify-start gap-3" variant="ghost">
                <span><BookOpenIcon /> Book</span>
              </Button>
            </TabsTrigger>
            <TabsTrigger value="testing" className="h-auto flex-none py-0! px-2">
              <Button asChild className="w-full justify-start gap-3" variant="ghost">
                <span><RulerIcon /> Render</span>
              </Button>
            </TabsTrigger>
            <TabsTrigger value="library" className="h-auto flex-none py-0! px-2">
              <Button asChild className="w-full justify-start gap-3" variant="ghost">
                <span><BooksIcon /> Library</span>
              </Button>
            </TabsTrigger>
          </TabsList>
          <ScrollArea className="flex-1 bg-muted/20">
            <div className="p-6">
              <TabsContent value="general">
                <SettingsGeneral options={options} onChange={onChange} />
              </TabsContent>
              <TabsContent value="flipbook">
                <SettingsFlipbook options={options} onChange={onChange} />
              </TabsContent>
              <TabsContent value="testing">
                <SettingsTesting
                  options={options}
                  onChange={onChange}
                />
              </TabsContent>
              <TabsContent value="library">
                <LibrarySection
                  userName={userName}
                  onUserNameChange={onUserNameChange}
                  onStorageSaved={onStorageSaved}
                />
              </TabsContent>
            </div>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
