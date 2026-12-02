"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { X, Download } from "lucide-react"
import { toast } from "sonner"

interface ContentPreviewProps {
  item: {
    id: string
    type: "podcast" | "presentation"
    title: string
    download_url?: string
    duration?: string
    slides?: number
  }
  onClose: () => void
}

function getDownloadExtension(type: string, url?: string): string {
  if (type === "presentation") return "pptx"
  if (url && url.toLowerCase().includes(".wav")) return "wav"
  return "mp3"
}

export function ContentPreview({ item, onClose }: ContentPreviewProps) {
  const ext = getDownloadExtension(item.type, item.download_url)

  const handleDownload = () => {
    if (!item.download_url) {
      toast.error("Download not available")
      return
    }

    try {
      const link = document.createElement("a")
      link.href = item.download_url
      link.download = `${item.title}.${ext}`
      link.target = "_blank"
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (error) {
      console.error("Download failed:", error)
      toast.error("Download failed")
    }
  }

  if (!item.download_url) {
    return (
      <Card className="mt-4 border border-border bg-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="text-base font-medium">Download unavailable</CardTitle>
          <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0">
            <X className="h-4 w-4" strokeWidth={1.5} />
          </Button>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No file is available for this item yet</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="mt-4 border border-border bg-card">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="text-base font-medium">
          {item.type === "podcast" ? "Podcast ready" : "Presentation ready"}
        </CardTitle>
        <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0">
          <X className="h-4 w-4" strokeWidth={1.5} />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <h3 className="text-sm font-medium text-foreground">{item.title}</h3>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-muted-foreground">
            {item.type === "podcast" ? item.duration || "Audio" : `${item.slides || "—"} slides`}
          </p>
        </div>

        <Button onClick={handleDownload} className="h-9 w-full gap-2">
          <Download className="h-4 w-4" strokeWidth={1.5} />
          Download {ext.toUpperCase()}
        </Button>
      </CardContent>
    </Card>
  )
}
