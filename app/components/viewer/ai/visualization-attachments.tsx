import React from "react"
import {
  GitForkIcon,
  ChartLineIcon,
  ChartPieIcon,
  ChartBarIcon,
  TableIcon,
  EyeIcon,
} from "@phosphor-icons/react"
import {
  Attachment,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentContent,
  AttachmentTitle,
  AttachmentDescription,
  AttachmentTrigger,
} from "~/components/ui/attachment"

interface VisualizationItem {
  id: string
  type: "diagram" | "math-plot" | "chart" | "table"
  title: string
  chartType?: "pie" | "donut" | "bar" | "line"
}

interface VisualizationAttachmentsProps {
  visualizations?: VisualizationItem[]
  onSelect: (id: string) => void
}

export const VisualizationAttachments = React.memo(function VisualizationAttachments({
  visualizations,
  onSelect,
}: Readonly<VisualizationAttachmentsProps>) {
  if (!visualizations || visualizations.length === 0) return null

  return (
    <AttachmentGroup className="mt-3">
      {visualizations.map((viz) => {
        let IconComponent = EyeIcon
        let typeDescription = "Attachment"

        if (viz.type === "diagram") {
          IconComponent = GitForkIcon
          typeDescription = "Interactive Diagram"
        } else if (viz.type === "math-plot") {
          IconComponent = ChartLineIcon
          typeDescription = "Mathematical Graph"
        } else if (viz.type === "chart") {
          typeDescription = `${viz.chartType ? viz.chartType.charAt(0).toUpperCase() + viz.chartType.slice(1) : "Data"} Chart`
          IconComponent = viz.chartType === "bar" ? ChartBarIcon : ChartPieIcon
        } else if (viz.type === "table") {
          IconComponent = TableIcon
          typeDescription = "Data Table"
        }

        return (
          <Attachment key={viz.id} className="cursor-pointer max-w-56" size="xs">
            <AttachmentMedia>
              <IconComponent className="size-4" />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle className="text-xs truncate">{viz.title}</AttachmentTitle>
              <AttachmentDescription className="text-[10px]">{typeDescription}</AttachmentDescription>
            </AttachmentContent>
            <AttachmentTrigger onClick={() => onSelect(viz.id)} />
          </Attachment>
        )
      })}
    </AttachmentGroup>
  )
})
