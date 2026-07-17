/* eslint-disable unicorn/consistent-function-scoping, max-lines-per-function, @eslint-react/no-array-index-key, sonarjs/deprecation */
import React, { useEffect, useRef, useState, useMemo, useCallback } from "react"
import mermaid from "mermaid"
import {
  ResponsiveContainer,
  PieChart, Pie, Cell, Tooltip as ChartTooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  AreaChart, Area
} from "recharts"
import {
  XIcon,
  MagnifyingGlassPlusIcon,
  MagnifyingGlassMinusIcon,
  ArrowCounterClockwiseIcon,
} from "@phosphor-icons/react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "~/components/ui/dialog"
import { Button } from "~/components/ui/button"

// Initialize mermaid globally
try {
  mermaid.initialize({
    startOnLoad: false,
    theme: "neutral",
    securityLevel: "loose",
    fontFamily: "var(--font-sans, sans-serif)",
  })
} catch (error) {
  console.error("Failed to initialize mermaid:", error)
}

interface VisualizationData {
  id: string
  type: "diagram" | "math-plot" | "chart" | "table"
  title: string
  // Diagram fields
  syntax?: string
  code?: string
  // Math Plot fields
  equations?: string[]
  xRange?: [number, number]
  yRange?: [number, number]
  // Chart fields
  chartType?: "pie" | "donut" | "bar" | "line"
  data?: { name: string; value: number; [key: string]: unknown }[]
  // Table fields
  headers?: string[]
  rows?: string[][]
}

interface VisualizationModalProps {
  visualization: VisualizationData | null
  onClose: () => void
}

const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--accent))",
  "hsl(220 90% 55%)", // Blue
  "hsl(140 70% 45%)", // Green
  "hsl(25 90% 50%)",  // Orange
  "hsl(270 80% 55%)", // Purple
]

/* --- MERMAID RENDER COMPONENT --- */
const MermaidRender = React.memo(function MermaidRender({ code }: Readonly<{ code: string }>) {
  const [svg, setSvg] = useState<string>("")
  const [error, setError] = useState<string>("")
  // eslint-disable-next-line sonarjs/pseudo-random
  const [elementId] = useState(() => `mermaid-${Math.random().toString(36).slice(2, 9)}`)

  useEffect(() => {
    setError("")
    setSvg("")
    async function renderDiagram() {
      try {
        const cleanCode = code.trim()
        const { svg: renderedSvg } = await mermaid.render(elementId, cleanCode)
        setSvg(renderedSvg)
      } catch (error_) {
        console.error("[MermaidRender] render failed:", error_)
        setError("Failed to render diagram. Please check syntax.")
      }
    }
    void renderDiagram()
  }, [code, elementId])

  if (error) {
    return (
      <div className="text-destructive font-mono text-xs p-4 border border-destructive/20 bg-destructive/5 rounded-none">
        {error}
      </div>
    )
  }

  if (!svg) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground text-xs p-4 animate-pulse">
        Rendering diagram...
      </div>
    )
  }

  return (
    <div
      className="w-full overflow-auto flex items-center justify-center p-4 bg-muted/10 border border-border/40"
      // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
})

/* --- MATH FUNCTION PLOTTER COMPONENT --- */
function parseMathEquation(eq: string): (x: number) => number {
  let body = eq.replace(/^(y|f\(x\))\s*=\s*/, "").trim()
  body = body
    .replace(/\bsin\b/g, "Math.sin")
    .replace(/\bcos\b/g, "Math.cos")
    .replace(/\btan\b/g, "Math.tan")
    .replace(/\bsqrt\b/g, "Math.sqrt")
    .replace(/\babs\b/g, "Math.abs")
    .replace(/\bexp\b/g, "Math.exp")
    .replace(/\blog\b/g, "Math.log")
    .replace(/\bPI\b/g, "Math.PI")
    .replace(/\bE\b/g, "Math.E")
    // eslint-disable-next-line sonarjs/super-linear-regex
    .replace(/(\w+)\^(\d+)/g, "Math.pow($1, $2)")
    .replace(/\^/g, "**")

  try {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval, sonarjs/code-eval
    const fn = new Function("x", `return ${body}`) as (x: number) => unknown
    const testVal = fn(1)
    if (typeof testVal === "number" && !Number.isNaN(testVal)) {
      return fn as (x: number) => number
    }
  } catch (error) {
    console.error(`Failed to parse equation: ${eq}`, error)
  }
  return () => 0
}

const MathPlotRender = React.memo(function MathPlotRender({
  equations = [],
  xRange = [-10, 10],
  yRange = [-10, 10],
}: Readonly<{
  equations?: string[]
  xRange?: [number, number]
  yRange?: [number, number]
}>) {
  const [zoom, setZoom] = useState<number>(1)
  const [hoverCoord, setHoverCoord] = useState<{ x: number; clientX: number } | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const parsedFns = useMemo(() => equations.map(parseMathEquation), [equations])

  // Coordinate spaces
  const currentXRange = useMemo((): [number, number] => {
    const center = (xRange[0] + xRange[1]) / 2
    const halfWidth = ((xRange[1] - xRange[0]) / 2) * zoom
    return [center - halfWidth, center + halfWidth]
  }, [xRange, zoom])

  const currentYRange = useMemo((): [number, number] => {
    const center = (yRange[0] + yRange[1]) / 2
    const halfHeight = ((yRange[1] - yRange[0]) / 2) * zoom
    return [center - halfHeight, center + halfHeight]
  }, [yRange, zoom])

  const width = 500
  const height = 350
  const padding = 40

  const toScreenX = useCallback(
    (x: number) => {
      const pct = (x - currentXRange[0]) / (currentXRange[1] - currentXRange[0])
      return padding + pct * (width - 2 * padding)
    },
    [currentXRange]
  )

  const toScreenY = useCallback(
    (y: number) => {
      const pct = (y - currentYRange[0]) / (currentYRange[1] - currentYRange[0])
      // Invert Y axis for screen
      return height - padding - pct * (height - 2 * padding)
    },
    [currentYRange]
  )

  const toMathX = useCallback(
    (screenX: number) => {
      const pct = (screenX - padding) / (width - 2 * padding)
      return currentXRange[0] + pct * (currentXRange[1] - currentXRange[0])
    },
    [currentXRange]
  )

  // Generate paths
  const paths = useMemo(() => {
    return parsedFns.map((fn) => {
      const points: string[] = []
      const stepsCount = 200
      for (let i = 0; i <= stepsCount; i++) {
        const pct = i / stepsCount
        const x = currentXRange[0] + pct * (currentXRange[1] - currentXRange[0])
        const y = fn(x)

        if (typeof y === "number" && !Number.isNaN(y) && Number.isFinite(y)) {
          const sx = toScreenX(x)
          const sy = toScreenY(y)
          // Only draw points within visible screen area
          if (sy >= 0 && sy <= height && sx >= 0 && sx <= width) {
            points.push(`${i === 0 ? "M" : "L"} ${sx.toFixed(1)} ${sy.toFixed(1)}`)
          }
        }
      }
      return points.join(" ")
    })
  }, [parsedFns, currentXRange, toScreenX, toScreenY])

  // Generate grid ticks
  const gridTicks = useMemo(() => {
    const ticks: { x: number; label: string; type: "x" | "y" }[] = []
    const xStep = (currentXRange[1] - currentXRange[0]) / 10
    const yStep = (currentYRange[1] - currentYRange[0]) / 8

    for (let i = 0; i <= 10; i++) {
      const val = currentXRange[0] + i * xStep
      ticks.push({ x: val, label: val.toFixed(1), type: "x" })
    }
    for (let i = 0; i <= 8; i++) {
      const val = currentYRange[0] + i * yStep
      ticks.push({ x: val, label: val.toFixed(1), type: "y" })
    }
    return ticks
  }, [currentXRange, currentYRange])

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement, MouseEvent>) => {
    if (!svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const screenX = e.clientX - rect.left
    if (screenX >= padding && screenX <= width - padding) {
      const mathX = toMathX(screenX)
      setHoverCoord({ x: mathX, clientX: screenX })
    } else {
      setHoverCoord(null)
    }
  }

  const hoverPoints = useMemo(() => {
    if (!hoverCoord) return []
    return parsedFns.map((fn, idx) => {
      const y = fn(hoverCoord.x)
      return {
        label: equations[idx],
        y,
        sx: toScreenX(hoverCoord.x),
        sy: toScreenY(y),
        color: COLORS[idx % COLORS.length],
      }
    })
  }, [hoverCoord, parsedFns, equations, toScreenX, toScreenY])

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex gap-2 self-end">
        <Button variant="outline" size="icon-xs" onClick={() => setZoom((z) => Math.max(0.1, z * 0.8))} title="Zoom In">
          <MagnifyingGlassPlusIcon />
        </Button>
        <Button variant="outline" size="icon-xs" onClick={() => setZoom((z) => Math.min(10, z * 1.2))} title="Zoom Out">
          <MagnifyingGlassMinusIcon />
        </Button>
        <Button variant="outline" size="icon-xs" onClick={() => setZoom(1)} title="Reset View">
          <ArrowCounterClockwiseIcon />
        </Button>
      </div>

      <div className="relative border border-border/40 bg-muted/10 p-2 overflow-hidden">
        <svg
          ref={svgRef}
          width="100%"
          height="100%"
          viewBox={`0 0 ${width} ${height}`}
          className="max-w-full select-none"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverCoord(null)}
        >
          {/* Grid lines */}
          {gridTicks.map((t) => {
            if (t.type === "x") {
              const sx = toScreenX(t.x)
              return (
                <g key={`gx-${t.type}-${t.x.toFixed(4)}`}>
                  <line x1={sx} y1={padding} x2={sx} y2={height - padding} stroke="currentColor" className="stroke-muted-foreground/10" strokeDasharray="2,2" />
                  <text x={sx} y={height - padding + 15} textAnchor="middle" className="fill-muted-foreground text-[9px] font-mono">{t.label}</text>
                </g>
              )
            } else {
              const sy = toScreenY(t.x)
              return (
                <g key={`gy-${t.type}-${t.x.toFixed(4)}`}>
                  <line x1={padding} y1={sy} x2={width - padding} y2={sy} stroke="currentColor" className="stroke-muted-foreground/10" strokeDasharray="2,2" />
                  <text x={padding - 8} y={sy + 3} textAnchor="end" className="fill-muted-foreground text-[9px] font-mono">{t.label}</text>
                </g>
              )
            }
          })}

          {/* Axes */}
          {currentXRange[0] <= 0 && currentXRange[1] >= 0 && (
            <line x1={toScreenX(0)} y1={padding} x2={toScreenX(0)} y2={height - padding} stroke="currentColor" className="stroke-muted-foreground/40" strokeWidth="1.5" />
          )}
          {currentYRange[0] <= 0 && currentYRange[1] >= 0 && (
            <line x1={padding} y1={toScreenY(0)} x2={width - padding} y2={toScreenY(0)} stroke="currentColor" className="stroke-muted-foreground/40" strokeWidth="1.5" />
          )}

          {/* Ticks border */}
          <rect x={padding} y={padding} width={width - 2 * padding} height={height - 2 * padding} fill="none" stroke="currentColor" className="stroke-muted-foreground/20" />

          {/* Plotted Curves */}
          {paths.map((p, idx) => (
            <path
              key={`curve-${idx}-${equations[idx] ?? ""}`}
              d={p}
              fill="none"
              stroke={COLORS[idx % COLORS.length]}
              strokeWidth="2"
              className="transition-all duration-300"
            />
          ))}

          {/* Guidelines & Highlight dots on hover */}
          {hoverCoord && (
            <>
              <line x1={hoverCoord.clientX} y1={padding} x2={hoverCoord.clientX} y2={height - padding} stroke="currentColor" className="stroke-muted-foreground/30" strokeDasharray="3,3" />
              {hoverPoints.map((pt, idx) => {
                if (pt.sy >= padding && pt.sy <= height - padding) {
                  return (
                    <circle
                      key={`dot-${idx}-${pt.label}`}
                      cx={pt.sx}
                      cy={pt.sy}
                      r="4"
                      fill={pt.color}
                      stroke="currentColor"
                      className="stroke-background"
                      strokeWidth="1.5"
                    />
                  )
                }
                return null
              })}
            </>
          )}
        </svg>

        {/* Dynamic Coordinate Tracing Tooltip */}
        {hoverCoord && hoverPoints.length > 0 && (
          <div className="absolute top-4 left-4 border border-border/80 bg-background/95 p-2 text-[10px] font-mono leading-tight shadow-md flex flex-col gap-1 rounded-none select-none">
            <div className="font-semibold text-muted-foreground border-b border-border/40 pb-0.5">X = {hoverCoord.x.toFixed(3)}</div>
            {hoverPoints.map((pt, idx) => (
              <div key={`tip-${idx}-${pt.label}`} style={{ color: pt.color }}>
                {pt.label}: Y = {typeof pt.y === "number" && !Number.isNaN(pt.y) && Number.isFinite(pt.y) ? pt.y.toFixed(3) : "Undefined"}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
})

/* --- STATISTICAL CHARTS COMPONENT --- */
const ChartRender = React.memo(function ChartRender({
  chartType = "bar",
  data = [],
}: Readonly<{
  chartType?: "pie" | "donut" | "bar" | "line"
  data?: { name: string; value: number; [key: string]: unknown }[]
}>) {
  if (data.length === 0) {
    return <div className="text-muted-foreground text-xs p-4 text-center">No data available for chart.</div>
  }

  const chartElement = () => {
    switch (chartType) {
      case "pie":
      case "donut":
        return (
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              label={({ name, percent }) => `${name} (${typeof percent === "number" ? (percent * 100).toFixed(0) : "0"}%)`}
              outerRadius={90}
              innerRadius={chartType === "donut" ? 50 : 0}
              fill="currentColor"
              dataKey="value"
            >
              {data.map((item, index) => (
                <Cell key={`cell-${index}-${item.name}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <ChartTooltip contentStyle={{ background: "hsl(var(--background))", borderColor: "hsl(var(--border))", fontSize: "11px", borderRadius: "0px" }} />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
          </PieChart>
        )
      case "bar":
        return (
          <BarChart data={data} margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted-foreground/10" />
            <XAxis dataKey="name" stroke="currentColor" className="text-muted-foreground text-[10px] font-mono" />
            <YAxis stroke="currentColor" className="text-muted-foreground text-[10px] font-mono" />
            <ChartTooltip contentStyle={{ background: "hsl(var(--background))", borderColor: "hsl(var(--border))", fontSize: "11px", borderRadius: "0px" }} />
            <Bar dataKey="value" fill="hsl(var(--primary))">
              {data.map((item, index) => (
                <Cell key={`cell-${index}-${item.name}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        )
      case "line":
        return (
          <AreaChart data={data} margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
            <defs>
              <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted-foreground/10" />
            <XAxis dataKey="name" stroke="currentColor" className="text-muted-foreground text-[10px] font-mono" />
            <YAxis stroke="currentColor" className="text-muted-foreground text-[10px] font-mono" />
            <ChartTooltip contentStyle={{ background: "hsl(var(--background))", borderColor: "hsl(var(--border))", fontSize: "11px", borderRadius: "0px" }} />
            <Area type="monotone" dataKey="value" stroke="hsl(var(--primary))" strokeWidth="2.5" fillOpacity={1} fill="url(#colorValue)" />
          </AreaChart>
        )
    }
  }

  return (
    <div className="w-full h-80 flex items-center justify-center p-2 bg-muted/10 border border-border/40">
      <ResponsiveContainer width="100%" height="100%">
        {chartElement()}
      </ResponsiveContainer>
    </div>
  )
})

/* --- TABLE COMPONENT --- */
const TableRender = React.memo(function TableRender({
  headers = [],
  rows = [],
}: Readonly<{
  headers?: string[]
  rows?: string[][]
}>) {
  if (rows.length === 0) {
    return <div className="text-muted-foreground text-xs p-4 text-center">Empty Table</div>
  }

  return (
    <div className="w-full max-h-96 overflow-auto border border-border">
      <table className="w-full border-collapse text-left text-xs">
        {headers.length > 0 && (
          <thead className="bg-muted/85 font-semibold text-muted-foreground border-b border-border">
            <tr>
              {headers.map((h, i) => (
                <th key={`th-${i}-${h}`} className="p-2 border-r border-border last:border-0 font-bold">{h}</th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((row, rIdx) => (
            <tr key={`tr-${rIdx}-${row.slice(0, 3).join("-")}`} className="border-b border-border last:border-0 hover:bg-muted/20">
              {row.map((cell, cIdx) => (
                <td key={`cell-${cIdx}-${cell}`} className="p-2 border-r border-border last:border-0">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
})

/* --- MAIN DIALOG MODAL --- */
export const VisualizationModal = React.memo(function VisualizationModal({
  visualization,
  onClose,
}: Readonly<VisualizationModalProps>) {
  const isOpen = visualization !== null

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-2xl sm:rounded-none border-border">
        <DialogHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-b border-border/60">
          <DialogTitle className="text-sm font-semibold">{visualization?.title}</DialogTitle>
          <DialogClose asChild>
            <Button variant="ghost" size="icon-xs" className="h-6 w-6">
              <XIcon className="size-4" />
            </Button>
          </DialogClose>
        </DialogHeader>

        <div className="py-4">
          {visualization?.type === "diagram" && visualization.code && (
            <MermaidRender code={visualization.code} />
          )}

          {visualization?.type === "math-plot" && (
            <MathPlotRender
              equations={visualization.equations}
              xRange={visualization.xRange}
              yRange={visualization.yRange}
            />
          )}

          {visualization?.type === "chart" && (
            <ChartRender
              chartType={visualization.chartType}
              data={visualization.data}
              title={visualization.title}
            />
          )}

          {visualization?.type === "table" && (
            <TableRender
              headers={visualization.headers}
              rows={visualization.rows}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
})
