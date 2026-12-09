const multer = require("multer");
const path = require("path");
const fs = require("fs");

// =================================================
// CARPETAS DE DESTINO
// IMPORTANTE: multer NO crea carpetas cuando el destino
// se define con una función. "uploads/documentos" no
// existía y por eso fallaban los anexos de actualización.
// =================================================
const base = path.join(process.cwd(), "uploads");
const carpetaFotos = path.join(base, "solicitudes");
const carpetaDocumentos = path.join(base, "documentos");

[base, carpetaFotos, carpetaDocumentos].forEach((carpeta) => {
  if (!fs.existsSync(carpeta)) {
    fs.mkdirSync(carpeta, { recursive: true });
  }
});

const storage = multer.diskStorage({
  destination(req, file, cb) {
    if (file.fieldname === "fotoNueva") {
      cb(null, carpetaFotos);
    } else {
      cb(null, carpetaDocumentos);
    }
  },

  filename(req, file, cb) {
    cb(
      null,
      Date.now() +
        "-" +
        Math.round(Math.random() * 1000000) +
        path.extname(file.originalname).toLowerCase()
    );
  },
});

const extensionesPermitidas = [
  ".jpg", ".jpeg", ".jfif", ".png", ".webp",
  ".heic", ".heif", ".pdf", ".doc", ".docx",
];

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();

  if (extensionesPermitidas.includes(ext)) {
    return cb(null, true);
  }

  return cb(new Error(`Tipo de archivo no permitido: ${ext || "sin extensión"}`));
};

module.exports = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 8 * 1024 * 1024, // 8 MB
    files: 11,
  },
});