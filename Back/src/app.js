require("dotenv").config();

const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./config/swagger");
const express = require("express");
const path = require("path");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const multer = require("multer");
const sequelize = require("./config/database");

const app = express();

/* =====================================================
   CORS
===================================================== */

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://web-project-senaparking-g6bccugpf8bagmgc.spaincentral-01.azurewebsites.net",
  "https://api-project-senaparking-crhgfvaaaxhgesbp.spaincentral-01.azurewebsites.net"
];

const corsOptions = {
  origin: (origin, callback) => {
    // Permitir solicitudes sin Origin (apps móviles, Swagger, Postman)
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    console.warn("Origen bloqueado por CORS:", origin);
    return callback(new Error("Origen no permitido por CORS"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
};

app.use(cors(corsOptions));

/* =====================================================
   MODELOS
===================================================== */

require("./models");

/* =====================================================
   SWAGGER
===================================================== */

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

/* =====================================================
   COOKIES
===================================================== */

app.use(cookieParser());

/* =====================================================
   BODY PARSER
===================================================== */

const MAX_BODY_SIZE = "2mb";

app.use(express.json({
  limit: MAX_BODY_SIZE
}));

app.use(express.urlencoded({
  extended: true,
  limit: MAX_BODY_SIZE,
  parameterLimit: 1000
}));

/* =====================================================
   ARCHIVOS ESTÁTICOS
===================================================== */

app.use(
  "/uploads",
  express.static(path.resolve(__dirname, "../uploads"))
);

/* =====================================================
   RUTA PRINCIPAL
===================================================== */

app.get("/", (req, res) => {
  res.status(200).json({
    mensaje: "SENAPARKING API funcionando correctamente",
    estado: "Activo",
    documentacion: "/api-docs"
  });
});

/* =====================================================
   RUTAS
===================================================== */

app.use("/auth", require("./routers/authRouter"));

app.use("/api", require("./routers/tipoDocumentoRouter"));
app.use("/api", require("./routers/entradaSalidaAprendizRouter"));
app.use("/api", require("./routers/centroFormacionRouter"));
app.use("/api", require("./routers/notificacionRouter"));
app.use("/api", require("./routers/soporteRouter"));

app.use("/api/carnet", require("./routers/carnetRouter"));
app.use("/api/vehiculos", require("./routers/vehiculoRouter"));

app.use("/api", require("./routers/aprendiz/solicitudCarnetRouter"));
app.use("/api", require("./routers/aprendiz/solicitudActualizacionRouter"));
app.use("/api", require("./routers/aprendiz/reportesRouter"));
app.use("/api", require("./routers/reportesRouter"));

/* =====================================================
   MANEJADOR DE ERRORES
   Devuelve el mensaje real (Multer, CORS, etc.) en lugar
   de un error genérico, para que la app lo muestre.
===================================================== */

app.use((err, req, res, next) => {
  if (!err) {
    return next();
  }

  console.error("ERROR EN PETICIÓN:", err.message);

  if (err instanceof multer.MulterError) {
    const mensajes = {
      LIMIT_FILE_SIZE: "El archivo supera el máximo permitido de 8 MB",
      LIMIT_FILE_COUNT: "Se enviaron demasiados archivos",
      LIMIT_UNEXPECTED_FILE: `Campo de archivo no esperado: ${err.field}`,
      LIMIT_PART_COUNT: "La petición tiene demasiadas partes",
      LIMIT_FIELD_COUNT: "La petición tiene demasiados campos"
    };

    return res.status(400).json({
      message: mensajes[err.code] || err.message
    });
  }

  return res.status(err.status || 400).json({
    message: err.message || "Error procesando la petición"
  });
});

/* =====================================================
   INICIAR SERVIDOR
===================================================== */

const PORT = process.env.PORT || 3000;

sequelize.authenticate()
  .then(() => {
    console.log("Conexión a MySQL establecida correctamente.");

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Servidor ejecutándose en el puerto ${PORT}`);
      console.log("Documentación Swagger: /api-docs");
    });
  })
  .catch((error) => {
    console.error("Error al conectar con MySQL:", error);
    process.exit(1);
  });

module.exports = app;