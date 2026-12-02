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

export function ContentPreview({ item, onClose }: ContentPreviewProps) {
  const getExtension = () => {
    if (item.type === "presentation") return "pptx"
    return item.download_url?.toLowerCase().endsWith(".wav") ? "wav" : "mp3"
  }

  const handleDownload = () => {
    if (!item.download_url) {
      toast.error("Download not available")
      return
    }

    const link = document.createElement("a")
    link.href = item.download_url
    link.download = `${item.title}.${getExtension()}`
    link.target = "_blank"
    link.rel = "noopener noreferrer"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  if (!item.download_url) {
    return (
      <Card className="mt-4 bg-[#fdfbf7] border-[#1f1b16]/12 rounded-xl shadow-none">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-medium text-[#1f1b16]">Download unavailable</CardTitle>
            <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0 text-[#7b7266]">
              <X className="h-4 w-4" strokeWidth={1.5} />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-[#5e554a]">Download is not available for this item.</p>
        </CardContent>
      </Card>
    )
  }

  const ext = getExtension().toUpperCase()

  return (
    <Card className="mt-4 bg-[#fdfbf7] border-[#1f1b16]/12 rounded-xl shadow-none">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-medium text-[#1f1b16]">
            {item.type === "podcast" ? "Podcast ready" : "Presentation ready"}
          </CardTitle>
          <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0 text-[#7b7266]">
            <X className="h-4 w-4" strokeWidth={1.5} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <h3 className="font-medium text-sm text-[#1f1b16]">{item.title}</h3>
          <p className="text-xs font-mono text-[#7b7266] tabular-nums mt-0.5">
            {item.type === "podcast" ? item.duration || "Audio" : `${item.slides || "—"} slides`}
          </p>
        </div>

        <Button onClick={handleDownload} className="w-full h-9 bg-[#1d4ed8] hover:bg-[#1e40af] text-[#fdfbf7]">
          <Download className="h-4 w-4 mr-2" strokeWidth={1.5} />
          Download {ext}
        </Button>
      </CardContent>
    </Card>
  )
}
