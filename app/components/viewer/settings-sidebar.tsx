import * as React from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "~/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { ScrollArea } from "~/components/ui/scroll-area";
import type { ViewerOptions } from "~/hooks/use-stratum-viewer";
import { GearIcon, BookOpenIcon, CameraIcon, BugIcon } from "@phosphor-icons/react";
import { SettingsGeneral } from "./settings-general";
import { SettingsFlipbook } from "./settings-flipbook";
import { SettingsMockup } from "./settings-mockup";
import { SettingsTesting } from "./settings-testing";

interface SettingsSidebarProps {
  options: ViewerOptions;
  onChange: (options: Partial<ViewerOptions>) => void;
  isRTL: boolean;
  pageCount: number;
  onForceRedraw: () => void;
  onClose: () => void;
}

export function SettingsSidebar({
  options,
  onChange,
  isRTL,
  pageCount,
  onForceRedraw,
  onClose,
}: SettingsSidebarProps) {
  const [activeTab, setActiveTab] = React.useState<string>("general");

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="flex flex-col gap-0 p-0">
        <SheetHeader className="px-4 pt-4 pb-0">
          <SheetTitle>Settings</SheetTitle>
          <SheetDescription className="sr-only">
            Configure viewer, flipbook, mockup, and engine settings.
          </SheetDescription>
        </SheetHeader>

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex flex-1 flex-col min-h-0 gap-0"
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
            <TabsTrigger value="mockup">
              <CameraIcon />
              Mockup
            </TabsTrigger>
            <TabsTrigger value="testing">
              <BugIcon />
              Test
            </TabsTrigger>
          </TabsList>

          <ScrollArea className="flex-1 min-h-0">
            <div className="p-4">
              <TabsContent value="general" className="mt-0">
                <SettingsGeneral options={options} onChange={onChange} />
              </TabsContent>
              <TabsContent value="flipbook" className="mt-0">
                <SettingsFlipbook options={options} onChange={onChange} />
              </TabsContent>
              <TabsContent value="mockup" className="mt-0">
                <SettingsMockup
                  options={options}
                  onChange={onChange}
                  onForceRedraw={onForceRedraw}
                />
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
      </SheetContent>
    </Sheet>
  );
}
