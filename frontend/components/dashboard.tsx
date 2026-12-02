"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Download, Headphones, Presentation, Search, Trash2 } from "lucide-react"
import { getUserGenerations, deleteGeneration, type GenerationStatus } from "@/lib/api"
import { toast } from "sonner"

interface DashboardProps {
  user: any
}

export function DashboardSection({ user }: DashboardProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [filterType, setFilterType] = useState<"all" | "podcast" | "presentation">("all")
  const [history, setHistory] = useState<GenerationStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  useEffect(() => {
    if (user?.id) {
      loadUserGenerations()
    }
  }, [user])

  const loadUserGenerations = async () => {
    try {
      setLoading(true)
      const generations = await getUserGenerations(user.id)
      setHistory(generations)
    } catch (error) {
      console.error("Error loading generations:", error)
      toast.error("Could not load generation history")
    } finally {
      setLoading(false)
    }
  }

  const filteredHistory = history.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesFilter = filterType === "all" || item.type === filterType
    return matchesSearch && matchesFilter
  })

  const getDownloadExtension = (item: GenerationStatus) => {
    if (item.type === "presentation") return "pptx"
    if (item.download_url?.toLowerCase().endsWith(".wav") || item.settings?.quality === "high") {
      return "wav"
    }
    return "mp3"
  }

  const handleDownload = (item: GenerationStatus) => {
    if (!item.download_url) {
      toast.error("Download URL not available")
      return
    }

    const link = document.createElement("a")
    link.href = item.download_url
    link.download = `${item.title}.${getDownloadExtension(item)}`
    link.target = "_blank"
    link.rel = "noopener noreferrer"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleDelete = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id)
      return
    }

    try {
      await deleteGeneration(id, user.id)
      setHistory((prev) => prev.filter((item) => item.id !== id))
      setConfirmDeleteId(null)
      toast.success("Generation deleted")
    } catch (error) {
      console.error("Delete failed:", error)
      toast.error("Could not delete generation")
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "completed":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#16a34a]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#16a34a]" />
            Completed
          </span>
        )
      case "processing":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#b45309]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#b45309]" />
            Processing
          </span>
        )
      case "failed":
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#dc2626]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#dc2626]" />
            Failed
          </span>
        )
      default:
        return <span className="text-xs font-mono text-[#7b7266]">{status}</span>
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  }

  const stats = {
    total: history.length,
    podcasts: history.filter((item) => item.type === "podcast").length,
    presentations: history.filter((item) => item.type === "presentation").length,
    processing: history.filter((item) => item.status === "processing").length,
  }

  if (loading) {
    return (
      <section className="py-16 bg-[#f7f4ee] min-h-[calc(100vh-4rem)]">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="py-24 text-center">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-[#1f1b16]/20 border-t-[#1f1b16] mx-auto" />
            <p className="mt-3 text-sm text-[#5e554a]">Loading dashboard</p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="py-12 bg-[#f7f4ee] min-h-[calc(100vh-4rem)]">
      <div className="max-w-[1200px] mx-auto px-6 space-y-8">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.01em] text-[#1f1b16] mb-1">Dashboard</h1>
          <p className="text-sm text-[#5e554a]">Generated podcasts and presentations</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-[#fdfbf7] border-[#1f1b16]/10 rounded-xl shadow-none">
            <CardHeader className="pb-2 pt-5 px-5">
              <CardTitle className="text-xs font-normal text-[#7b7266]">Total</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <div className="text-[28px] leading-none font-medium text-[#1f1b16] tabular-nums">{stats.total}</div>
            </CardContent>
          </Card>

          <Card className="bg-[#fdfbf7] border-[#1f1b16]/10 rounded-xl shadow-none">
            <CardHeader className="pb-2 pt-5 px-5">
              <CardTitle className="text-xs font-normal text-[#7b7266]">Podcasts</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <div className="text-[28px] leading-none font-medium text-[#1f1b16] tabular-nums">{stats.podcasts}</div>
            </CardContent>
          </Card>

          <Card className="bg-[#fdfbf7] border-[#1f1b16]/10 rounded-xl shadow-none">
            <CardHeader className="pb-2 pt-5 px-5">
              <CardTitle className="text-xs font-normal text-[#7b7266]">Presentations</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <div className="text-[28px] leading-none font-medium text-[#1f1b16] tabular-nums">
                {stats.presentations}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-[#fdfbf7] border-[#1f1b16]/10 rounded-xl shadow-none">
            <CardHeader className="pb-2 pt-5 px-5">
              <CardTitle className="text-xs font-normal text-[#7b7266]">In progress</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <div className="text-[28px] leading-none font-medium text-[#1d4ed8] tabular-nums">
                {stats.processing}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* History Table */}
        <Card className="bg-[#fdfbf7] border-[#1f1b16]/10 rounded-xl shadow-none">
          <CardHeader className="px-6 pt-6 pb-4">
            <CardTitle className="text-base font-medium text-[#1f1b16]">History</CardTitle>
            <CardDescription className="text-xs text-[#7b7266]">
              Download or remove generated files
            </CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            <div className="flex flex-col md:flex-row gap-3 mb-5">
              <div className="relative flex-1">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7b7266] h-4 w-4"
                  strokeWidth={1.5}
                />
                <Input
                  placeholder="Search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 h-9 bg-[#f7f4ee] border-[#1f1b16]/12 text-sm text-[#1f1b16] placeholder:text-[#7b7266]"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant={filterType === "all" ? "default" : "outline"}
                  onClick={() => setFilterType("all")}
                  size="sm"
                  className={
                    filterType === "all"
                      ? "h-9 bg-[#1f1b16] text-[#fdfbf7] hover:bg-[#332d25]"
                      : "h-9 border-[#1f1b16]/12 text-[#5e554a] hover:bg-[#efe9df]"
                  }
                >
                  All
                </Button>
                <Button
                  variant={filterType === "podcast" ? "default" : "outline"}
                  onClick={() => setFilterType("podcast")}
                  size="sm"
                  className={
                    filterType === "podcast"
                      ? "h-9 bg-[#1f1b16] text-[#fdfbf7] hover:bg-[#332d25]"
                      : "h-9 border-[#1f1b16]/12 text-[#5e554a] hover:bg-[#efe9df]"
                  }
                >
                  <Headphones className="h-4 w-4 mr-1.5" strokeWidth={1.5} />
                  Podcasts
                </Button>
                <Button
                  variant={filterType === "presentation" ? "default" : "outline"}
                  onClick={() => setFilterType("presentation")}
                  size="sm"
                  className={
                    filterType === "presentation"
                      ? "h-9 bg-[#1f1b16] text-[#fdfbf7] hover:bg-[#332d25]"
                      : "h-9 border-[#1f1b16]/12 text-[#5e554a] hover:bg-[#efe9df]"
                  }
                >
                  <Presentation className="h-4 w-4 mr-1.5" strokeWidth={1.5} />
                  Presentations
                </Button>
              </div>
            </div>

            <div className="rounded-lg border border-[#1f1b16]/10 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#efe9df]/50 hover:bg-[#efe9df]/50 border-b border-[#1f1b16]/10">
                    <TableHead className="text-xs font-medium text-[#5e554a]">Title</TableHead>
                    <TableHead className="text-xs font-medium text-[#5e554a]">Type</TableHead>
                    <TableHead className="text-xs font-medium text-[#5e554a]">Status</TableHead>
                    <TableHead className="text-xs font-medium text-[#5e554a]">Created</TableHead>
                    <TableHead className="text-xs font-medium text-[#5e554a]">Details</TableHead>
                    <TableHead className="text-xs font-medium text-[#5e554a] text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredHistory.map((item) => (
                    <TableRow
                      key={item.id}
                      className="border-b border-[#1f1b16]/8 hover:bg-[#efe9df]/35 transition-colors duration-150"
                    >
                      <TableCell>
                        <div className="max-w-[260px]">
                          <div className="font-medium text-sm text-[#1f1b16] truncate">{item.title}</div>
                          <div className="text-xs font-mono text-[#7b7266] truncate">{item.original_file_name}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-sm text-[#5e554a]">
                          {item.type === "podcast" ? (
                            <Headphones className="h-4 w-4 text-[#7b7266]" strokeWidth={1.5} />
                          ) : (
                            <Presentation className="h-4 w-4 text-[#7b7266]" strokeWidth={1.5} />
                          )}
                          <span className="capitalize">{item.type}</span>
                        </div>
                      </TableCell>
                      <TableCell>{getStatusLabel(item.status)}</TableCell>
                      <TableCell className="text-xs font-mono text-[#5e554a] tabular-nums whitespace-nowrap">
                        {formatDate(item.created_at)}
                      </TableCell>
                      <TableCell>
                        <div className="text-xs text-[#5e554a] space-y-0.5 font-mono">
                          {item.type === "presentation" && (
                            <div>
                              {item.settings?.length === "short" && "5–8 slides"}
                              {item.settings?.length === "medium" && "10–15 slides"}
                              {item.settings?.length === "long" && "20–30 slides"}
                              {!item.settings?.length && item.slides && `${item.slides} slides`}
                              {item.settings?.template && ` · Template ${item.settings.template}`}
                            </div>
                          )}
                          {item.type === "podcast" && (
                            <div>
                              {item.settings?.AlexVoice || "Alex"} & {item.settings?.AveryVoice || "Avery"}
                              {item.settings?.quality &&
                                ` · ${item.settings.quality === "high" ? "WAV" : "MP3"}`}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {item.status === "completed" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDownload(item)}
                              title="Download"
                              className="h-8 px-2.5 text-[#1f1b16] hover:bg-[#efe9df]"
                            >
                              <Download className="h-4 w-4" strokeWidth={1.5} />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(item.id)}
                            onBlur={() => {
                              if (confirmDeleteId === item.id) setConfirmDeleteId(null)
                            }}
                            title={confirmDeleteId === item.id ? "Click again to confirm" : "Delete"}
                            className={`h-8 px-2.5 ${
                              confirmDeleteId === item.id
                                ? "bg-[#dc2626] text-[#fdfbf7] hover:bg-[#b91c1c]"
                                : "text-[#7b7266] hover:text-[#dc2626] hover:bg-[#efe9df]"
                            }`}
                          >
                            {confirmDeleteId === item.id ? (
                              <span className="text-xs font-medium">Confirm</span>
                            ) : (
                              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                            )}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {filteredHistory.length === 0 && (
              <div className="text-center py-10 text-sm text-[#7b7266]">
                {searchTerm || filterType !== "all"
                  ? "No matching items"
                  : "No generated content yet. Upload a paper to begin."}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
