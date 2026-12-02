require("dotenv").config()
const express = require("express")
const multer = require("multer")
const path = require("path")
const { spawn, execFileSync } = require("child_process")
const cors = require("cors")
const fs = require("fs")
const { createClient } = require("@supabase/supabase-js")

const app = express()

const allowedOrigins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://paperparser.vercel.app",
  /\.vercel\.app$/,
  /\.code\.run$/,
]

if (process.env.FRONTEND_URL) {
  allowedOrigins.push(process.env.FRONTEND_URL.replace(/\/$/, ""))
}

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true)
    const isAllowed = allowedOrigins.some((allowed) =>
      allowed instanceof RegExp ? allowed.test(origin) : allowed === origin,
    )
    if (isAllowed) {
      callback(null, true)
    } else {
      callback(new Error("Not allowed by CORS"))
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept", "Origin"],
  exposedHeaders: ["Content-Length"],
  maxAge: 86400,
}

app.use(cors(corsOptions))
app.options("*", cors(corsOptions))
app.use(express.json())

// Supabase configuration
const supabaseUrl = process.env.SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("Missing Supabase configuration: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required")
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

// Resolve Python executable across Windows, macOS, and Linux/Docker
function resolvePythonBin() {
  const candidates = [process.env.PYTHON_BIN, "python", "python3", "py"].filter(Boolean)
  for (const bin of candidates) {
    try {
      execFileSync(bin, ["--version"], { stdio: "ignore" })
      return bin
    } catch {
      // Try next candidate
    }
  }
  return "python"
}

const PYTHON_BIN = resolvePythonBin()

// Directory setup
const uploadDir = path.join(__dirname, "uploads")
const scriptsDir = path.join(__dirname, "scripts")
const outputDir = path.join(__dirname, "outputs")

for (const dir of [uploadDir, scriptsDir, outputDir]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

app.use("/outputs", express.static(outputDir))

// Multer configuration
const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50 MB

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir)
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".pdf"
    cb(null, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`)
  },
})

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    const isPdfMime = file.mimetype === "application/pdf"
    const isPdfExt = path.extname(file.originalname).toLowerCase() === ".pdf"
    if (!isPdfMime && !isPdfExt) {
      return cb(new Error("Only PDF files are allowed"), false)
    }
    cb(null, true)
  },
})

// Validation constants
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const VALID_LENGTHS = new Set(["short", "medium", "long"])
const VALID_QUALITIES = new Set(["low", "high"])
const VALID_VOICES = new Set([
  "Zephyr", "Puck", "Charon", "Kore", "Fenrir", "Leda", "Orus", "Aoede",
  "Callirrhoe", "Autonoe", "Enceladus", "Iapetus", "Umbriel", "Algieba", "Despina",
  "Erinome", "Algenib", "Rasalgethi", "Laomedeia", "Achernar", "Alnilam", "Schedar",
  "Gacrux", "Pulcherrima", "Achird", "Zubenelgenubi", "Vindemiatrix", "Sadachbia",
  "Sadaltager", "Sulafat",
])

function getContentType(fileName) {
  const ext = path.extname(fileName).toLowerCase()
  const contentTypes = {
    ".pdf": "application/pdf",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
  }
  return contentTypes[ext] || "application/octet-stream"
}

function safeUnlink(filePath) {
  if (!filePath) return
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
  } catch (err) {
    console.warn(`Could not clean up file ${filePath}:`, err.message)
  }
}

async function uploadToSupabaseStorage(filePath, fileName, bucket = "processed-files") {
  const fileBuffer = fs.readFileSync(filePath)
  const { error } = await supabase.storage.from(bucket).upload(fileName, fileBuffer, {
    contentType: getContentType(fileName),
    upsert: true,
  })

  if (error) throw error

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(fileName)

  return publicUrl
}

async function saveGenerationRecord(userId, generationData) {
  const { data, error } = await supabase
    .from("generations")
    .insert({
      user_id: userId,
      ...generationData,
      created_at: new Date().toISOString(),
    })
    .select()
    .single()

  if (error) throw error
  return data
}

async function updateGenerationStatus(generationId, status, additionalData = {}) {
  const { data, error } = await supabase
    .from("generations")
    .update({
      status,
      ...additionalData,
      updated_at: new Date().toISOString(),
    })
    .eq("id", generationId)
    .select()
    .single()

  if (error) throw error
  return data
}

function isActualError(stderr) {
  if (!stderr) return false

  const warningPatterns = [
    /WARNING:/i,
    /grpc_wait_for_shutdown_with_timeout/i,
    /All log messages before absl::InitializeLog/i,
    /DeprecationWarning/i,
    /FutureWarning/i,
    /UserWarning/i,
  ]

  const lines = stderr.split("\n").filter((line) => line.trim())
  const errorLines = lines.filter((line) => !warningPatterns.some((pattern) => pattern.test(line)))

  return errorLines.length > 0
}

function runPythonScript(scriptPath, args, timeoutMs = 15 * 60 * 1000) {
  return new Promise((resolve) => {
    const child = spawn(PYTHON_BIN, [scriptPath, ...args], {
      cwd: scriptsDir,
      env: process.env,
    })

    let stdout = ""
    let stderr = ""
    let timedOut = false
    const MAX_LOG = 20000

    const timer = setTimeout(() => {
      timedOut = true
      child.kill("SIGTERM")
    }, timeoutMs)

    child.stdout.on("data", (chunk) => {
      stdout = (stdout + chunk.toString()).slice(-MAX_LOG)
    })

    child.stderr.on("data", (chunk) => {
      stderr = (stderr + chunk.toString()).slice(-MAX_LOG)
    })

    child.on("error", (err) => {
      clearTimeout(timer)
      resolve({ code: 1, stdout, stderr: `${stderr}\n${err.message}`.trim(), timedOut })
    })

    child.on("close", (code) => {
      clearTimeout(timer)
      resolve({ code: code ?? 1, stdout, stderr, timedOut })
    })
  })
}

// Main upload and processing endpoint
app.post("/api/upload", upload.single("file"), async (req, res) => {
  let generationId = null
  const uploadedFilePath = req.file ? path.join(uploadDir, req.file.filename) : null

  try {
    if (!req.file || !uploadedFilePath) {
      return res.status(400).json({ error: "No file uploaded" })
    }

    const { outputType, settings, userId } = req.body

    if (!outputType || !userId) {
      safeUnlink(uploadedFilePath)
      return res.status(400).json({ error: "Output type and user ID are required." })
    }

    if (!UUID_REGEX.test(userId)) {
      safeUnlink(uploadedFilePath)
      return res.status(400).json({ error: "Invalid user ID format." })
    }

    const normalizedType = outputType.toLowerCase().trim()
    const scriptMap = {
      presentation: "ppt_gen.py",
      podcast: "generate_podcast.py",
    }

    const scriptName = scriptMap[normalizedType]
    if (!scriptName) {
      safeUnlink(uploadedFilePath)
      return res.status(400).json({ error: "Invalid output type. Only 'presentation' and 'podcast' are supported." })
    }

    const pathToPythonScript = path.join(scriptsDir, scriptName)
    if (!fs.existsSync(pathToPythonScript)) {
      safeUnlink(uploadedFilePath)
      return res.status(500).json({ error: `Script ${scriptName} not found.` })
    }

    let parsedSettings = {}
    try {
      parsedSettings = typeof settings === "string" ? JSON.parse(settings) : settings || {}
    } catch {
      parsedSettings = {}
    }

    // Sanitize and validate settings
    let scriptArgs = []
    let outputExt = ".pptx"

    if (normalizedType === "presentation") {
      const templateNum = parseInt(parsedSettings.template, 10)
      const templateNumber = Number.isInteger(templateNum) && templateNum >= 1 && templateNum <= 20 ? String(templateNum) : "1"
      const length = VALID_LENGTHS.has(parsedSettings.length) ? parsedSettings.length : "medium"
      parsedSettings = { template: templateNumber, length }
      outputExt = ".pptx"
    } else {
      const alexVoice = VALID_VOICES.has(parsedSettings.AlexVoice) ? parsedSettings.AlexVoice : "Kore"
      const averyVoice = VALID_VOICES.has(parsedSettings.AveryVoice) ? parsedSettings.AveryVoice : "Puck"
      const quality = VALID_QUALITIES.has(parsedSettings.quality) ? parsedSettings.quality : "low"
      parsedSettings = { AlexVoice: alexVoice, AveryVoice: averyVoice, quality }
      outputExt = quality === "high" ? ".wav" : ".mp3"
    }

    // Upload original PDF to Supabase Storage
    const safeOriginalName = path.basename(req.file.originalname).replace(/[^a-zA-Z0-9._-]/g, "_")
    const originalFileName = `${userId}/${Date.now()}_${safeOriginalName}`
    const originalFileUrl = await uploadToSupabaseStorage(uploadedFilePath, originalFileName, "uploads")

    // Create initial generation record
    const initialData = {
      type: normalizedType,
      title: req.file.originalname.replace(/\.pdf$/i, ""),
      original_file_name: req.file.originalname,
      original_file_url: originalFileUrl,
      status: "processing",
      settings: parsedSettings,
    }

    const generationRecord = await saveGenerationRecord(userId, initialData)
    generationId = generationRecord.id

    const timestamp = Date.now()
    const outputFileName = `${userId}/${normalizedType}_${timestamp}${outputExt}`
    const localOutputPath = path.join(outputDir, path.basename(outputFileName))
    const conversationSidecarPath = localOutputPath.replace(/\.[^.]+$/, ".conversation.json")

    if (normalizedType === "presentation") {
      scriptArgs = [uploadedFilePath, localOutputPath, parsedSettings.template, parsedSettings.length]
    } else {
      scriptArgs = [
        uploadedFilePath,
        localOutputPath,
        parsedSettings.AlexVoice,
        parsedSettings.AveryVoice,
        parsedSettings.quality,
      ]
    }

    // Execute Python script asynchronously in background
    runPythonScript(pathToPythonScript, scriptArgs)
      .then(async ({ code, stdout, stderr, timedOut }) => {
        try {
          if (timedOut) {
            await updateGenerationStatus(generationId, "failed", {
              error: "Generation timed out",
              script_output: stderr || stdout,
            })
            return
          }

          const hasActualError = code !== 0 || isActualError(stderr)
          if (hasActualError) {
            console.error("Script error:", stderr || `Exit code ${code}`)
            await updateGenerationStatus(generationId, "failed", {
              error: "Error running generation script",
              script_output: stderr || stdout || `Exit code ${code}`,
            })
            return
          }

          if (!fs.existsSync(localOutputPath)) {
            await updateGenerationStatus(generationId, "failed", {
              error: "Output file was not generated",
              script_output: `${stdout}\n${stderr}`.trim(),
            })
            return
          }

          const processedFileUrl = await uploadToSupabaseStorage(localOutputPath, outputFileName, "processed-files")
          const stats = fs.statSync(localOutputPath)

          const updateData = {
            download_url: processedFileUrl,
            file_size: stats.size,
            script_output: stdout,
          }

          if (normalizedType === "podcast") {
            updateData.duration = parsedSettings.quality === "high" ? "Studio WAV" : "Standard MP3"
          } else {
            updateData.slides = parsedSettings.length === "short" ? 8 : parsedSettings.length === "medium" ? 15 : 25
          }

          await updateGenerationStatus(generationId, "completed", updateData)
        } catch (processError) {
          console.error("Error in post-processing:", processError)
          await updateGenerationStatus(generationId, "failed", {
            error: "Error in post-processing",
            script_output: processError.message,
          }).catch(() => {})
        } finally {
          safeUnlink(uploadedFilePath)
          safeUnlink(localOutputPath)
          safeUnlink(conversationSidecarPath)
        }
      })
      .catch((err) => {
        console.error("Unexpected background runner error:", err)
        safeUnlink(uploadedFilePath)
      })

    res.json({
      message: `${normalizedType} generation started`,
      generationId,
      status: "processing",
    })
  } catch (error) {
    console.error("Error in upload endpoint:", error)
    safeUnlink(uploadedFilePath)

    if (generationId) {
      await updateGenerationStatus(generationId, "failed", {
        error: "Server error",
        script_output: error.message,
      }).catch(() => {})
    }

    res.status(500).json({
      error: "Internal server error",
      details: error.message,
    })
  }
})

// Get generation status endpoint
app.get("/api/generation/:id", async (req, res) => {
  try {
    const { id } = req.params
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: "Invalid generation ID format" })
    }

    const { data, error } = await supabase.from("generations").select("*").eq("id", id).single()

    if (error || !data) {
      return res.status(404).json({ error: "Generation not found" })
    }

    res.json(data)
  } catch (error) {
    console.error("Error fetching generation:", error)
    res.status(500).json({ error: "Internal server error" })
  }
})

// Get user generations endpoint
app.get("/api/user/:userId/generations", async (req, res) => {
  try {
    const { userId } = req.params
    if (!UUID_REGEX.test(userId)) {
      return res.status(400).json({ error: "Invalid user ID format" })
    }

    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100)
    const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0)

    const { data, error } = await supabase
      .from("generations")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1)

    if (error) throw error
    res.json(data || [])
  } catch (error) {
    console.error("Error fetching user generations:", error)
    res.status(500).json({ error: "Internal server error" })
  }
})

// Delete generation endpoint
app.delete("/api/generation/:id", async (req, res) => {
  try {
    const { id } = req.params
    const { userId } = req.body || {}

    if (!UUID_REGEX.test(id) || !userId || !UUID_REGEX.test(userId)) {
      return res.status(400).json({ error: "Invalid generation ID or user ID" })
    }

    const { data: generation, error: fetchError } = await supabase
      .from("generations")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .single()

    if (fetchError || !generation) {
      return res.status(404).json({ error: "Generation not found or access denied" })
    }

    try {
      if (generation.original_file_url) {
        const originalPath = generation.original_file_url.split("public/uploads/")[1]
        if (originalPath) {
          await supabase.storage.from("uploads").remove([decodeURIComponent(originalPath)])
        }
      }

      if (generation.download_url) {
        const processedPath = generation.download_url.split("public/processed-files/")[1]
        if (processedPath) {
          await supabase.storage.from("processed-files").remove([decodeURIComponent(processedPath)])
        }
      }
    } catch (storageError) {
      console.warn("Could not delete files from storage:", storageError)
    }

    const { error: deleteError } = await supabase.from("generations").delete().eq("id", id).eq("user_id", userId)
    if (deleteError) throw deleteError

    res.json({ message: "Generation deleted successfully" })
  } catch (error) {
    console.error("Error deleting generation:", error)
    res.status(500).json({ error: "Internal server error" })
  }
})

// Health check endpoint
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    supabase: !!supabaseUrl,
  })
})

// Multer & general error handler
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "File size must be less than 50MB." })
    }
    return res.status(400).json({ error: err.message })
  }
  if (err && err.message === "Only PDF files are allowed") {
    return res.status(400).json({ error: err.message })
  }
  if (err && err.message === "Not allowed by CORS") {
    return res.status(403).json({ error: "Origin not allowed" })
  }
  console.error("Unhandled error:", err)
  res.status(500).json({ error: "Internal server error" })
})

const PORT = process.env.PORT || 5000
const backendUrl = process.env.RENDER_EXTERNAL_HOSTNAME
  ? `https://${process.env.RENDER_EXTERNAL_HOSTNAME}`
  : `http://localhost:${PORT}`

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Backend server running on ${backendUrl} (python: ${PYTHON_BIN})`)
})

// Self-ping only when deployed on Render
if (process.env.RENDER_EXTERNAL_HOSTNAME) {
  const PING_INTERVAL = 40 * 1000
  setInterval(() => {
    fetch(`${backendUrl}/api/health`, { signal: AbortSignal.timeout(5000) })
      .then((res) => res.json())
      .then((data) => console.log(`Self-ping: ${data.status} at ${new Date().toISOString()}`))
      .catch((err) => console.error(`Self-ping failed: ${err.message}`))
  }, PING_INTERVAL)
}
