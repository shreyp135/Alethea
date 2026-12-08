import express from "express";
import passport from "passport";
import { initPassport } from "../auth/passport.js";
import { signAccessToken } from "../auth/jwt.js";
import { createLocalUser, verifyLocalUser, findUserById } from "../auth/users.js";
import { requireUser } from "../utils/middlewares.js";

initPassport();

const router = express.Router();

// --- Google OAuth
router.get("/google", passport.authenticate("google", { scope: ["profile", "email"] }));

router.get("/google/callback", passport.authenticate("google", { session: false }), async (req: any, res) => {
  // user is in req.user
  const user = req.user;
  const access = signAccessToken({ sub: user._id });
  res.redirect(`${process.env.FRONTEND_URL}/oauth-callback?access=${access}`);
});

// --- GitHub OAuth
router.get("/github", passport.authenticate("github", {     session: false,
    scope: ["repo", "write:repo_hook", "read:user", "user:email" ,"admin:repo_hook"],
 }));
router.get("/github/callback", passport.authenticate("github", {
     session: false, 
     prompt: "consent",
      scope: ["repo", "write:repo_hook", "admin:repo_hook", "user:email", "read:user"],
}), async (req: any, res) => {
  const user = req.user;
  const github = user.oauth.github.id;
  const access = signAccessToken({ sub: user._id });
  res.redirect(`${process.env.FRONTEND_URL}/oauth-callback?access=${access}&github=${github}`);
});

// --- Local signup
router.post("/signup", async (req, res) => {
  try {
    const { email, password, first_name } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }
    const name = typeof first_name === "string" ? first_name : null;
    const user = await createLocalUser({ email, password, name });
    const access = signAccessToken({ sub: user._id });
    res.json({ user: { _id: user._id, email: user.email, name: user.name }, access });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// --- Local login
router.post("/signin", async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ error: "Email and password are required" });
    }
    const user = await verifyLocalUser({ email, password });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    const access = signAccessToken({ sub: user._id });
    res.json({ user: { _id: user._id, email: user.email, name: user.name }, access });
  } catch (err: any) {
    res.status(500).json({ error: "Login failed" });
  }
});


// --- Get current user
router.get("/me", requireUser, async (req, res) => {
  const user = await findUserById(req.userId!);
  if (!user) return res.status(404).json({ error: "User not found" });

  // Only non-secret OAuth fields may leave the server (never provider access tokens).
  const { github, google } = user.oauth ?? {};
  const oauth = {
    ...(github && { github: { id: github.id, githubUsername: github.githubUsername } }),
    ...(google && { google: { id: google.id } }),
  };
  res.json({ user: { _id: user._id, email: user.email, name: user.name, avatar: user.avatar, oauth } });
});

export default router;
