const User = require("../models/User");
const { generateToken } = require("../utils/token");
const { validatePassword } = require("../utils/password");

// ── POST /api/v1/auth/signup ─────────────────
const signup = async (req, res) => {
  const { name, email, password } = req.body || {};

  // ── Manual validation ────────────────────
  const trimmedEmail = typeof email === "string" ? email.trim() : "";
  const errors = [];
  if (typeof name !== "string" || name.trim().length < 2)
    errors.push("Name must be at least 2 characters.");
  if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(trimmedEmail))
    errors.push("Provide a valid email.");
  if (!password) {
    errors.push("Password is required.");
  } else {
    errors.push(...validatePassword(password));
  }
  if (errors.length) {
    return res.status(400).json({ success: false, message: errors[0], errors });
  }

  // ── Check duplicate email ────────────────
  const exists = await User.findOne({ email: trimmedEmail.toLowerCase() });
  if (exists) {
    return res.status(400).json({
      success: false,
      message: "An account with this email already exists.",
    });
  }

  // ── Create user (password hashed in pre-save hook) ──
  const user = await User.create({ name: name.trim(), email: trimmedEmail, password });
  const token = generateToken(user._id);

  res.status(201).json({ success: true, token, user });
};

// ── POST /api/v1/auth/login ──────────────────
const login = async (req, res) => {
  const { email, password } = req.body || {};

  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return res.status(400).json({
      success: false,
      message: "Email and password are required.",
    });
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password.",
    });
  }

  const token = generateToken(user._id);
  res.json({ success: true, token, user });
};

// ── POST /api/v1/auth/logout ─────────────────
// Stateless JWT — logout is handled client-side (token deletion).
// This endpoint exists so the frontend has a clean call.
const logout = async (req, res) => {
  res.json({ success: true, message: "Logged out successfully." });
};

module.exports = { signup, login, logout };
