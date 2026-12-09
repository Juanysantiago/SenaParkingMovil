const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

// =================================================
// CREAR CARPETA DE CARGA SI NO EXISTE
// =================================================
const rutaCarga = path.join(process.cwd(), "uploads");

if (!fs.existsSync(rutaCarga)) {
  fs.mkdirSync(rutaCarga, { recursive: true });
}

// =================================================
// CONFIGURACIÓN DEL ALMACENAMIENTO
// =================================================
const storage = multer.diskStorage({
  destination: (req, archivo, cb) => {
    cb(null, rutaCarga);
  },

  filename: (req, archivo, cb) => {
    const extension = path.extname(archivo.originalname).toLowerCase();

    const nombreArchivo = `${Date.now()}-${crypto.randomUUID()}${extension}`;

    cb(null, nombreArchivo);
  },
});

// =================================================
// TIPOS DE ARCHIVO PERMITIDOS
// =================================================
const tiposPermitidos = [
  // Imágenes
  "image/jpeg",
  "image/jpg",
  "image/pjpeg", // .jfif en algunos dispositivos
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",

  // PDF
  "application/pdf",

  // Word
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",

  // Excel
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",

  // Texto
  "text/plain",
];

// Extensiones aceptadas cuando el mimetype llega vacío o como octet-stream
const extensionesPermitidas = [
  ".jpg",
  ".jpeg",
  ".jfif",
  ".png",
  ".webp",
  ".heic",
  ".heif",
  ".pdf",
  ".doc",
  ".docx",
];

// =================================================
// VALIDACIÓN DEL TIPO DE ARCHIVO
// =================================================
const fileFilter = (req, archivo, cb) => {
  const extension = path.extname(archivo.originalname).toLowerCase();

  const mimeValido = tiposPermitidos.includes(archivo.mimetype);

  const mimeGenerico =
    !archivo.mimetype || archivo.mimetype === "application/octet-stream";

  const extensionValida = extensionesPermitidas.includes(extension);

  // Se acepta si el mimetype es válido,
  // o si el mimetype es genérico pero la extensión es válida.
  if (mimeValido || (mimeGenerico && extensionValida)) {
    return cb(null, true);
  }

  return cb(
    new Error(
      `Tipo de archivo no permitido: ${archivo.mimetype} (${extension || "sin extensión"})`
    )
  );
};

// =================================================
// CONFIGURACIÓN DE MULTER
// =================================================
const MAX_FILE_SIZE = 8 * 1024 * 1024; // 8 MB por archivo
const MAX_FILES = 20;

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES,
    fields: 20,
    parts: 40,
  },
});

module.exports = upload;