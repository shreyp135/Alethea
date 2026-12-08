import "dotenv/config";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import logsRouter from "./routers/logsRouter.js";
import incidentsRouter from "./routers/incidentRouter.js";
import chatbotRouter from "./routers/chatRouter.js";
import memoryRouter from "./routers/memoryRouter.js";
import prRouter from "./routers/prRouter.js";
import checkRouter from "./routers/checkRouter.js";
import authRouter from "./routers/authRouter.js";

const app = express();

app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// GitHub webhooks need the raw bytes for signature checks and can exceed the default size limit.
app.use("/api/pr/webhook", express.json({
  limit: "2mb",
  verify: (req, _res, buf) => {
    (req as express.Request).rawBody = buf;
  },
}));
app.use(express.json());

app.use("/api/logs", logsRouter);
app.use("/api/incidents", incidentsRouter);
app.use("/api/chatbot", chatbotRouter);
app.use("/api/memory", memoryRouter);
app.use("/api/pr", prRouter);
app.use("/api/auth", authRouter);
app.use("/api/health", checkRouter);

const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err?.status >= 400 && err?.status < 500 ? err.status : 500;
  console.error("Request failed:", err?.message ?? err);
  res.status(status).json({
    error: status === 413 ? "Request is too large" : status < 500 ? "Bad request" : "Internal server error",
  });
};
app.use(errorHandler);

// Vercel runs the exported app itself; a port is only opened for local development.
if (!process.env.VERCEL) {
  const port = process.env.PORT || 8080;
  app.listen(port, () => console.log(`API Server running on port ${port}`));
}

export default app;
