"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import {
  Upload,
  Mic,
  FileText,
  Download,
  Presentation,
  Headphones,
  Check,
  ArrowRight,
  BookOpen,
} from "lucide-react"
import { DashboardSection } from "@/components/dashboard"
import { Navigation } from "@/components/navigation"
import { FileUpload } from "@/components/file-upload"
import { onAuthStateChanged, isSupabaseConfigured, signInWithGoogle } from "@/lib/supabase-safe"
import { generateContent as apiGenerateContent, pollGenerationStatus, type GenerationStatus } from "@/lib/api"
import { SetupRequired } from "@/components/setup-required"
import { toast } from "sonner"

interface GenerationResult {
  id: string
  type: "podcast" | "presentation"
  title: string
  duration?: string
  slides?: number
  downloadUrl?: string
  download_url?: string
  status: "processing" | "completed" | "failed"
  error?: string
  AlexVoice?: string
  AveryVoice?: string
  quality?: string
  template?: string
  length?: string
}

function getResultExtension(result: GenerationResult): string {
  if (result.type === "presentation") return "pptx"
  const url = result.downloadUrl || result.download_url || ""
  if (url.toLowerCase().includes(".wav") || result.quality === "high") return "wav"
  return "mp3"
}

export default function PaperParserLanding() {
  const [isGenerating, setIsGenerating] = useState(false)
  const [results, setResults] = useState<GenerationResult[]>([])
  const [activeTab, setActiveTab] = useState("podcast")
  const [user, setUser] = useState<any>(null)
  const [showDashboard, setShowDashboard] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [authLoading, setAuthLoading] = useState(true)
  const [uploadProgress, setUploadProgress] = useState(0)

  const [podcastSettings, setPodcastSettings] = useState({
    AlexVoice: "",
    AveryVoice: "",
    quality: "",
  })

  const [presentationSettings, setPresentationSettings] = useState({
    template: "",
    length: "",
  })

  useEffect(() => {
    const {
      data: { subscription },
    } = onAuthStateChanged((user) => {
      setUser(user)
      setAuthLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const handleFileSelect = (file: File) => {
    setSelectedFile(file)
  }

  const handleFileRemove = () => {
    setSelectedFile(null)
  }

  const handleHeroPrimaryAction = async () => {
    if (user) {
      document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" })
      return
    }
    try {
      await signInWithGoogle()
    } catch (error) {
      console.error("Login failed:", error)
      toast.error("Could not start Google sign-in")
    }
  }

  const handleGenerate = async (type: "podcast" | "presentation") => {
    if (!selectedFile || !user) {
      toast.error("Upload a PDF file and sign in first")
      return
    }

    if (type === "podcast") {
      if (!podcastSettings.AlexVoice || !podcastSettings.AveryVoice || !podcastSettings.quality) {
        toast.error("Select Alex voice, Avery voice, and audio quality")
        return
      }
    } else {
      if (!presentationSettings.template || !presentationSettings.length) {
        toast.error("Select a template and presentation length")
        return
      }
    }

    const settings = type === "podcast" ? podcastSettings : presentationSettings

    setIsGenerating(true)
    setIsUploading(true)
    setUploadProgress(25)

    let createdId: string | null = null

    try {
      const response = await apiGenerateContent({
        file: selectedFile,
        outputType: type,
        settings,
        userId: user.id,
      })

      createdId = response.generationId
      setUploadProgress(100)

      const placeholder: GenerationResult = {
        id: createdId,
        type,
        title: selectedFile.name.replace(/\.pdf$/i, ""),
        status: "processing",
        ...settings,
      }
      setResults((prev) => [placeholder, ...prev])
      setIsUploading(false)

      const finalStatus = await pollGenerationStatus(createdId, (statusUpdate: GenerationStatus) => {
        setResults((prev) =>
          prev.map((item) =>
            item.id === statusUpdate.id
              ? {
                  ...item,
                  status: statusUpdate.status,
                  download_url: statusUpdate.download_url,
                  slides: statusUpdate.slides,
                  duration: statusUpdate.duration,
                  error: statusUpdate.error,
                }
              : item,
          ),
        )
      })

      if (finalStatus.status === "completed") {
        toast.success(`${type === "podcast" ? "Podcast" : "Presentation"} ready`)
      } else {
        toast.error(finalStatus.error || `Failed to generate ${type}`)
      }

      setSelectedFile(null)
      if (type === "podcast") {
        setPodcastSettings({ AlexVoice: "", AveryVoice: "", quality: "" })
      } else {
        setPresentationSettings({ template: "", length: "" })
      }
    } catch (error: any) {
      console.error("Generation failed:", error)
      toast.error(error?.message || "Failed to generate content")
      if (createdId) {
        setResults((prev) => prev.filter((item) => item.id !== createdId))
      }
    } finally {
      setIsGenerating(false)
      setIsUploading(false)
      setUploadProgress(0)
    }
  }

  const handleDownload = (result: GenerationResult) => {
    const downloadUrl = result.downloadUrl || result.download_url
    if (!downloadUrl) {
      toast.error("Download not available")
      return
    }

    try {
      const ext = getResultExtension(result)
      const link = document.createElement("a")
      link.href = downloadUrl
      link.download = `${result.title}.${ext}`
      link.target = "_blank"
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (error) {
      console.error("Download failed:", error)
      toast.error("Download failed")
    }
  }

  if (!isSupabaseConfigured()) {
    return <SetupRequired />
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="mt-4 text-sm text-muted-foreground">Loading</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navigation
        user={user}
        onShowDashboard={() => setShowDashboard(true)}
        onShowGenerate={() => setShowDashboard(false)}
        showDashboard={showDashboard}
      />

      {!showDashboard ? (
        <main>
          {/* Asymmetric Split Hero */}
          <section className="border-b border-border py-16 md:py-24">
            <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-6">
                <p className="font-mono text-xs text-muted-foreground">Academic PDFs to audio and slides</p>
                <h1 className="text-4xl font-medium leading-[1.06] tracking-[-0.02em] text-foreground md:text-[56px]">
                  Turn research papers into podcasts and slides
                </h1>
                <p className="max-w-lg text-base leading-relaxed text-[#5e554a] md:text-lg">
                  Upload any scholarly PDF to generate a two-host audio discussion or a structured PowerPoint deck
                  with extracted figures
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button onClick={handleHeroPrimaryAction} className="h-11 gap-2 rounded-lg px-5 text-sm font-medium">
                    {user ? "Upload a paper" : "Sign in with Google"}
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                  </Button>
                  <Button variant="outline" asChild className="h-11 rounded-lg px-5 text-sm font-medium">
                    <a href="#formats">View formats</a>
                  </Button>
                </div>
              </div>

              {/* Product Moment: Paper-to-Output Preview */}
              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                  <div className="flex items-center justify-between border-b border-border pb-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-secondary">
                        <FileText className="h-4 w-4 text-foreground" strokeWidth={1.5} />
                      </span>
                      <div>
                        <p className="text-sm font-medium text-foreground">Attention Is All You Need</p>
                        <p className="font-mono text-xs tabular-nums text-muted-foreground">
                          Vaswani et al. · 15 pages · PDF
                        </p>
                      </div>
                    </div>
                    <span className="rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                      Parsed
                    </span>
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-border bg-secondary/40 p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                          <Headphones className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                          Podcast
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">WAV / MP3</span>
                      </div>
                      <div className="space-y-2.5 text-xs leading-relaxed text-[#5e554a]">
                        <p>
                          <span className="font-mono text-[11px] font-medium text-foreground">Alex:</span> Why drop
                          recurrence entirely here?
                        </p>
                        <p>
                          <span className="font-mono text-[11px] font-medium text-foreground">Avery:</span> Self-attention
                          connects distant tokens in constant path length
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-border bg-secondary/40 p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                          <Presentation className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                          Slide deck
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">15 slides</span>
                      </div>
                      <ul className="space-y-2 text-xs text-[#5e554a]">
                        <li className="flex items-center gap-2">
                          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">01</span>
                          <span className="truncate text-foreground">Transformer architecture</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">02</span>
                          <span className="truncate">Scaled dot-product attention</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">03</span>
                          <span className="truncate">WMT translation benchmarks</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Formats Section */}
          <section id="formats" className="border-b border-border py-16">
            <div className="mx-auto max-w-6xl px-6">
              <div className="mb-10 max-w-xl">
                <p className="font-mono text-xs text-muted-foreground">Output formats</p>
                <h2 className="mt-2 text-2xl font-medium tracking-[-0.01em] text-foreground md:text-3xl">
                  Two ways to review a paper
                </h2>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <Card className="border border-border bg-card shadow-none">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-secondary">
                          <Headphones className="h-4 w-4 text-foreground" strokeWidth={1.5} />
                        </span>
                        <div>
                          <CardTitle className="text-lg font-medium">Podcast generation</CardTitle>
                          <CardDescription className="text-sm text-muted-foreground">
                            Two-host audio walkthrough
                          </CardDescription>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-muted-foreground">01</span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2.5 text-sm text-[#5e554a]">
                      <li className="flex items-center gap-2.5">
                        <Check className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                        <span>30 selectable voices for Alex and Avery</span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Check className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                        <span>High quality Gemini WAV or fast Edge TTS MP3</span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Check className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                        <span>Structured section-by-section dialogue</span>
                      </li>
                    </ul>
                  </CardContent>
                </Card>

                <Card className="border border-border bg-card shadow-none">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-secondary">
                          <Presentation className="h-4 w-4 text-foreground" strokeWidth={1.5} />
                        </span>
                        <div>
                          <CardTitle className="text-lg font-medium">Presentation creation</CardTitle>
                          <CardDescription className="text-sm text-muted-foreground">
                            Editable PowerPoint decks
                          </CardDescription>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-muted-foreground">02</span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2.5 text-sm text-[#5e554a]">
                      <li className="flex items-center gap-2.5">
                        <Check className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                        <span>20 built-in PowerPoint slide templates</span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Check className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                        <span>Short, medium, or long slide counts</span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Check className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                        <span>Automatic figure and caption placement</span>
                      </li>
                    </ul>
                  </CardContent>
                </Card>
              </div>
            </div>
          </section>

          {/* Signed-out CTA */}
          {!user && (
            <section className="py-16">
              <div className="mx-auto max-w-6xl px-6">
                <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-border bg-card p-8 md:flex-row md:items-center">
                  <div className="space-y-1.5">
                    <h2 className="text-xl font-medium text-foreground">Sign in to start generating</h2>
                    <p className="text-sm text-[#5e554a]">
                      Your uploaded PDFs and generated files are saved to your personal dashboard
                    </p>
                  </div>
                  <Button
                    onClick={handleHeroPrimaryAction}
                    className="h-10 shrink-0 gap-2 rounded-lg px-5 text-sm font-medium"
                  >
                    Sign in with Google
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                  </Button>
                </div>
              </div>
            </section>
          )}

          {/* Main Generation Workspace */}
          {user && (
            <section id="workspace" className="py-16">
              <div className="mx-auto max-w-4xl space-y-6 px-6">
                <div>
                  <p className="font-mono text-xs text-muted-foreground">Workspace</p>
                  <h2 className="mt-1.5 text-2xl font-medium tracking-[-0.01em] text-foreground">
                    Convert a paper
                  </h2>
                </div>

                <Card className="border border-border bg-card shadow-none">
                  <CardHeader className="pb-4">
                    <CardTitle className="flex items-center gap-2 text-base font-medium">
                      <Upload className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                      Upload PDF
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <FileUpload
                      onFileSelect={handleFileSelect}
                      selectedFile={selectedFile}
                      onFileRemove={handleFileRemove}
                      isUploading={isUploading}
                      uploadProgress={uploadProgress}
                    />
                  </CardContent>
                </Card>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                  <TabsList className="grid w-full grid-cols-2 bg-secondary">
                    <TabsTrigger value="podcast" className="gap-2 text-sm">
                      <Headphones className="h-4 w-4" strokeWidth={1.5} />
                      Podcast
                    </TabsTrigger>
                    <TabsTrigger value="presentation" className="gap-2 text-sm">
                      <Presentation className="h-4 w-4" strokeWidth={1.5} />
                      Presentation
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="podcast" className="mt-4">
                    <Card className="border border-border bg-card shadow-none">
                      <CardHeader className="pb-4">
                        <CardTitle className="text-base font-medium">Podcast settings</CardTitle>
                        <CardDescription className="text-sm text-muted-foreground">
                          Choose host voices and audio quality
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="grid gap-4 md:grid-cols-3">
                          <div className="space-y-2">
                            <Label htmlFor="Alex-voice" className="text-xs text-muted-foreground">
                              Alex voice
                            </Label>
                            <Select
                              value={podcastSettings.AlexVoice}
                              onValueChange={(value) => setPodcastSettings({ ...podcastSettings, AlexVoice: value })}
                            >
                              <SelectTrigger id="Alex-voice" className="h-10 bg-background">
                                <SelectValue placeholder="Choose voice" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Zephyr">Zephyr (Bright)</SelectItem>
                                <SelectItem value="Puck">Puck (Upbeat)</SelectItem>
                                <SelectItem value="Charon">Charon (Informative)</SelectItem>
                                <SelectItem value="Kore">Kore (Firm)</SelectItem>
                                <SelectItem value="Fenrir">Fenrir (Excitable)</SelectItem>
                                <SelectItem value="Leda">Leda (Youthful)</SelectItem>
                                <SelectItem value="Orus">Orus (Firm)</SelectItem>
                                <SelectItem value="Aoede">Aoede (Breezy)</SelectItem>
                                <SelectItem value="Callirrhoe">Callirrhoe (Easy-going)</SelectItem>
                                <SelectItem value="Autonoe">Autonoe (Bright)</SelectItem>
                                <SelectItem value="Enceladus">Enceladus (Breathy)</SelectItem>
                                <SelectItem value="Iapetus">Iapetus (Clear)</SelectItem>
                                <SelectItem value="Umbriel">Umbriel (Easy-going)</SelectItem>
                                <SelectItem value="Algieba">Algieba (Smooth)</SelectItem>
                                <SelectItem value="Despina">Despina (Smooth)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="Avery-voice" className="text-xs text-muted-foreground">
                              Avery voice
                            </Label>
                            <Select
                              value={podcastSettings.AveryVoice}
                              onValueChange={(value) => setPodcastSettings({ ...podcastSettings, AveryVoice: value })}
                            >
                              <SelectTrigger id="Avery-voice" className="h-10 bg-background">
                                <SelectValue placeholder="Choose voice" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Erinome">Erinome (Clear)</SelectItem>
                                <SelectItem value="Algenib">Algenib (Gravelly)</SelectItem>
                                <SelectItem value="Rasalgethi">Rasalgethi (Informative)</SelectItem>
                                <SelectItem value="Laomedeia">Laomedeia (Upbeat)</SelectItem>
                                <SelectItem value="Achernar">Achernar (Soft)</SelectItem>
                                <SelectItem value="Alnilam">Alnilam (Firm)</SelectItem>
                                <SelectItem value="Schedar">Schedar (Even)</SelectItem>
                                <SelectItem value="Gacrux">Gacrux (Mature)</SelectItem>
                                <SelectItem value="Pulcherrima">Pulcherrima (Forward)</SelectItem>
                                <SelectItem value="Achird">Achird (Friendly)</SelectItem>
                                <SelectItem value="Zubenelgenubi">Zubenelgenubi (Casual)</SelectItem>
                                <SelectItem value="Vindemiatrix">Vindemiatrix (Gentle)</SelectItem>
                                <SelectItem value="Sadachbia">Sadachbia (Lively)</SelectItem>
                                <SelectItem value="Sadaltager">Sadaltager (Knowledgeable)</SelectItem>
                                <SelectItem value="Sulafat">Sulafat (Warm)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="quality-select" className="text-xs text-muted-foreground">
                              Audio quality
                            </Label>
                            <Select
                              value={podcastSettings.quality}
                              onValueChange={(value) => setPodcastSettings({ ...podcastSettings, quality: value })}
                            >
                              <SelectTrigger id="quality-select" className="h-10 bg-background">
                                <SelectValue placeholder="Choose quality" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="high">High (Gemini WAV)</SelectItem>
                                <SelectItem value="low">Low (Edge TTS MP3)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <Button
                          onClick={() => handleGenerate("podcast")}
                          disabled={isGenerating || !selectedFile}
                          className="h-10 w-full gap-2 rounded-lg text-sm font-medium"
                        >
                          {isGenerating ? (
                            <>
                              <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                              {isUploading ? "Uploading..." : "Generating podcast..."}
                            </>
                          ) : (
                            <>
                              <Mic className="h-4 w-4" strokeWidth={1.5} />
                              Generate podcast
                            </>
                          )}
                        </Button>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  <TabsContent value="presentation" className="mt-4">
                    <Card className="border border-border bg-card shadow-none">
                      <CardHeader className="pb-4">
                        <CardTitle className="text-base font-medium">Presentation settings</CardTitle>
                        <CardDescription className="text-sm text-muted-foreground">
                          Choose a slide template and target length
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="template-number" className="text-xs text-muted-foreground">
                              Template
                            </Label>
                            <Select
                              value={presentationSettings.template}
                              onValueChange={(value) =>
                                setPresentationSettings({ ...presentationSettings, template: value })
                              }
                            >
                              <SelectTrigger id="template-number" className="h-10 bg-background">
                                <SelectValue placeholder="Choose template (1-20)" />
                              </SelectTrigger>
                              <SelectContent>
                                {Array.from({ length: 20 }, (_, i) => i + 1).map((num) => (
                                  <SelectItem key={num} value={num.toString()}>
                                    Template {num}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="presentation-length" className="text-xs text-muted-foreground">
                              Length
                            </Label>
                            <Select
                              value={presentationSettings.length}
                              onValueChange={(value) =>
                                setPresentationSettings({ ...presentationSettings, length: value })
                              }
                            >
                              <SelectTrigger id="presentation-length" className="h-10 bg-background">
                                <SelectValue placeholder="Select length" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="short">Short (5-8 slides)</SelectItem>
                                <SelectItem value="medium">Medium (10-15 slides)</SelectItem>
                                <SelectItem value="long">Long (20-30 slides)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <Button
                          onClick={() => handleGenerate("presentation")}
                          disabled={isGenerating || !selectedFile}
                          className="h-10 w-full gap-2 rounded-lg text-sm font-medium"
                        >
                          {isGenerating ? (
                            <>
                              <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                              {isUploading ? "Uploading..." : "Generating presentation..."}
                            </>
                          ) : (
                            <>
                              <FileText className="h-4 w-4" strokeWidth={1.5} />
                              Generate presentation
                            </>
                          )}
                        </Button>
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>
              </div>
            </section>
          )}

          {/* Recent Session Results */}
          {results.length > 0 && user && (
            <section className="border-t border-border py-12">
              <div className="mx-auto max-w-4xl space-y-4 px-6">
                <h2 className="text-xl font-medium text-foreground">Current session</h2>

                <div className="space-y-4">
                  {results.map((result) => {
                    const ext = getResultExtension(result)
                    return (
                      <Card key={result.id} className="border border-border bg-card shadow-none">
                        <CardHeader className="pb-3">
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary">
                                {result.type === "podcast" ? (
                                  <Headphones className="h-4 w-4 text-foreground" strokeWidth={1.5} />
                                ) : (
                                  <Presentation className="h-4 w-4 text-foreground" strokeWidth={1.5} />
                                )}
                              </span>
                              <div className="min-w-0">
                                <CardTitle className="truncate text-base font-medium">{result.title}</CardTitle>
                                <CardDescription className="font-mono text-xs tabular-nums text-muted-foreground">
                                  {result.type === "podcast"
                                    ? `${result.AlexVoice || "Alex"} / ${result.AveryVoice || "Avery"}`
                                    : `${result.slides || "—"} slides`}
                                </CardDescription>
                              </div>
                            </div>

                            {result.status === "processing" && (
                              <Badge variant="secondary" className="gap-1.5 bg-[#b45309]/10 font-normal text-[#b45309]">
                                <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#b45309] border-t-transparent" />
                                Processing
                              </Badge>
                            )}
                            {result.status === "completed" && (
                              <Badge variant="secondary" className="bg-[#16a34a]/10 font-normal text-[#16a34a]">
                                Completed
                              </Badge>
                            )}
                            {result.status === "failed" && (
                              <Badge variant="secondary" className="bg-destructive/10 font-normal text-destructive">
                                Failed
                              </Badge>
                            )}
                          </div>
                        </CardHeader>

                        {(result.status === "completed" || result.status === "failed") && (
                          <CardContent>
                            {result.status === "completed" && (
                              <Button
                                size="sm"
                                onClick={() => handleDownload(result)}
                                disabled={!result.downloadUrl && !result.download_url}
                                className="h-9 gap-2"
                              >
                                <Download className="h-4 w-4" strokeWidth={1.5} />
                                Download {ext.toUpperCase()}
                              </Button>
                            )}
                            {result.status === "failed" && (
                              <p className="text-sm text-destructive">{result.error || "Generation failed"}</p>
                            )}
                          </CardContent>
                        )}
                      </Card>
                    )
                  })}
                </div>
              </div>
            </section>
          )}
        </main>
      ) : (
        <DashboardSection user={user} />
      )}

      {/* Footer */}
      <footer className="border-t border-border bg-background py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
            <span className="text-sm font-medium text-foreground">PaperParser</span>
            <span className="font-mono text-xs text-muted-foreground">© 2026</span>
          </div>

          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <a
              href="https://github.com/P1Manav"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-foreground"
            >
              GitHub
            </a>
            <a
              href="https://www.linkedin.com/in/manavdprajapati/"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-foreground"
            >
              LinkedIn
            </a>
            <a href="mailto:maxprajapati606@gmail.com" className="transition-colors hover:text-foreground">
              Email
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
