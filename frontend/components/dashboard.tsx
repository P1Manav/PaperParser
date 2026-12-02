"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Download, Headphones, Presentation, Search, Trash2 } from "lucide-react"
import { getUserGenerations, deleteGeneration, type GenerationStatus } from "@/lib/api"
import { toast } from "sonner"

interface DashboardProps {
  user: any
}

function getDownloadExtension(item: GenerationStatus): string {
  if (item.type === "presentation") return "pptx"
  if (item.download_url?.toLowerCase().includes(".wav") || item.settings?.quality === "high") return "wav"
  return "mp3"
}

export function DashboardSection({ user }: DashboardProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [filterType, setFilterType] = useState<"all" | "podcast" | "presentation">("all")
  const [history, setHistory] = useState<GenerationStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const loadUserGenerations = useCallback(async () => {
    if (!user?.id) return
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
  }, [user?.id])

  useEffect(() => {
    loadUserGenerations()
  }, [loadUserGenerations])

  const filteredHistory = history.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesFilter = filterType === "all" || item.type === filterType
    return matchesSearch && matchesFilter
  })

  const handleDownload = (item: GenerationStatus) => {
    if (!item.download_url) {
      toast.error("Download URL not available")
      return
    }

    try {
      const ext = getDownloadExtension(item)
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

  const handleDelete = async (id: string) => {
    try {
      setDeletingId(id)
      await deleteGeneration(id, user.id)
      setHistory((prev) => prev.filter((item) => item.id !== id))
      setConfirmDeleteId(null)
      toast.success("Generation deleted")
    } catch (error) {
      console.error("Delete failed:", error)
      toast.error("Could not delete generation")
    } finally {
      setDeletingId(null)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return (
          <Badge variant="secondary" className="bg-[#16a34a]/10 font-normal text-[#16a34a] hover:bg-[#16a34a]/10">
            Completed
          </Badge>
        )
      case "processing":
        return (
          <Badge variant="secondary" className="bg-[#b45309]/10 font-normal text-[#b45309] hover:bg-[#b45309]/10">
            Processing
          </Badge>
        )
      case "failed":
        return (
          <Badge variant="secondary" className="bg-destructive/10 font-normal text-destructive hover:bg-destructive/10">
            Failed
          </Badge>
        )
      default:
        return (
          <Badge variant="secondary" className="font-normal">
            {status}
          </Badge>
        )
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
      <section className="min-h-[calc(100vh-4rem)] bg-background py-12">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-col items-center justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <p className="mt-4 text-sm text-muted-foreground">Loading dashboard</p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="min-h-[calc(100vh-4rem)] bg-background py-10">
      <div className="mx-auto max-w-6xl space-y-8 px-6">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.01em] text-foreground md:text-3xl">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Generated podcasts and slide decks for {user?.email}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Card className="border border-border bg-card shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-normal text-muted-foreground">Total generated</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-mono text-3xl font-medium tabular-nums text-foreground">{stats.total}</div>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-normal text-muted-foreground">Podcasts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-mono text-3xl font-medium tabular-nums text-foreground">{stats.podcasts}</div>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-normal text-muted-foreground">Presentations</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-mono text-3xl font-medium tabular-nums text-foreground">{stats.presentations}</div>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-normal text-muted-foreground">In progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div
                className={`font-mono text-3xl font-medium tabular-nums ${
                  stats.processing > 0 ? "text-primary" : "text-foreground"
                }`}
              >
                {stats.processing}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border border-border bg-card shadow-none">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-medium">History</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Search, filter, or download completed outputs
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative flex-1 md:max-w-sm">
                <Search
                  className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  strokeWidth={1.5}
                />
                <Input
                  placeholder="Search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-9 bg-background pl-9 text-sm"
                />
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant={filterType === "all" ? "default" : "outline"}
                  onClick={() => setFilterType("all")}
                  size="sm"
                  className="h-9 text-xs"
                >
                  All
                </Button>
                <Button
                  variant={filterType === "podcast" ? "default" : "outline"}
                  onClick={() => setFilterType("podcast")}
                  size="sm"
                  className="h-9 gap-1.5 text-xs"
                >
                  <Headphones className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Podcasts
                </Button>
                <Button
                  variant={filterType === "presentation" ? "default" : "outline"}
                  onClick={() => setFilterType("presentation")}
                  size="sm"
                  className="h-9 gap-1.5 text-xs"
                >
                  <Presentation className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Presentations
                </Button>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                    <TableHead className="font-medium text-muted-foreground">Paper</TableHead>
                    <TableHead className="font-medium text-muted-foreground">Format</TableHead>
                    <TableHead className="font-medium text-muted-foreground">Status</TableHead>
                    <TableHead className="font-medium text-muted-foreground">Created</TableHead>
                    <TableHead className="font-medium text-muted-foreground">Configuration</TableHead>
                    <TableHead className="text-right font-medium text-muted-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredHistory.map((item) => (
                    <TableRow key={item.id} className="hover:bg-secondary/30">
                      <TableCell>
                        <div className="min-w-0">
                          <div className="truncate font-medium text-foreground">{item.title}</div>
                          <div className="truncate font-mono text-xs text-muted-foreground">
                            {item.original_file_name}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-sm text-foreground">
                          {item.type === "podcast" ? (
                            <Headphones className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                          ) : (
                            <Presentation className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                          )}
                          <span className="capitalize">{item.type}</span>
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(item.status)}</TableCell>
                      <TableCell className="font-mono text-xs tabular-nums text-muted-foreground">
                        {formatDate(item.created_at)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {item.type === "presentation" ? (
                          <div className="space-y-0.5 font-mono tabular-nums">
                            <div>
                              {item.settings?.length === "short"
                                ? "5-8 slides"
                                : item.settings?.length === "medium"
                                  ? "10-15 slides"
                                  : item.settings?.length === "long"
                                    ? "20-30 slides"
                                    : `${item.slides || "—"} slides`}
                            </div>
                            {item.settings?.template && <div>Template {item.settings.template}</div>}
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            {item.settings?.AlexVoice && item.settings?.AveryVoice && (
                              <div>
                                {item.settings.AlexVoice} / {item.settings.AveryVoice}
                              </div>
                            )}
                            {item.settings?.quality && (
                              <div className="font-mono">
                                {item.settings.quality === "high" ? "High (WAV)" : "Low (MP3)"}
                              </div>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {item.status === "completed" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDownload(item)}
                              title="Download"
                              className="h-8 w-8 p-0 text-foreground hover:bg-secondary"
                            >
                              <Download className="h-4 w-4" strokeWidth={1.5} />
                            </Button>
                          )}

                          {confirmDeleteId === item.id ? (
                            <div className="flex items-center gap-1">
                              <Button
                                variant="destructive"
                                size="sm"
                                disabled={deletingId === item.id}
                                onClick={() => handleDelete(item.id)}
                                className="h-7 px-2 text-xs"
                              >
                                {deletingId === item.id ? "..." : "Delete"}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={deletingId === item.id}
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-7 px-2 text-xs"
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDeleteId(item.id)}
                              title="Delete"
                              className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {filteredHistory.length === 0 && (
              <div className="py-10 text-center text-sm text-muted-foreground">
                {searchTerm || filterType !== "all"
                  ? "No items match your current filter"
                  : "No generated content yet. Upload a PDF to begin"}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
