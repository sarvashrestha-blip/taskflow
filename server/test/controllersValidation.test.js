const test = require("node:test");
const assert = require("node:assert/strict");
const Task = require("../src/models/Task");
const User = require("../src/models/User");
const { signup, login } = require("../src/controllers/authController");
const { updateProfile } = require("../src/controllers/profileController");
const { createTask, updateTask } = require("../src/controllers/taskController");

const response = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("signup and login return 400 on null body or non-string fields", async () => {
  for (const body of [null, { name: 123, email: "a@b.com", password: "StrongPassword1!" }, { name: "Ada", email: {}, password: "StrongPassword1!" }]) {
    const res = response();
    await signup({ body }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
  }

  for (const body of [null, { email: 123, password: "abc" }, { email: "a@b.com", password: {} }]) {
    const res = response();
    await login({ body }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
  }
});

test("updateProfile returns 400 on non-string name, bio, or avatar", async () => {
  const user = { _id: "670c5b369a421ef8841a0101", name: "Ada", bio: "", avatar: "" };
  for (const body of [{ name: 42 }, { bio: {} }, { avatar: ["bad"] }]) {
    const res = response();
    await updateProfile({ user, body }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
  }
});

test("createTask and updateTask return 400 on null body or non-string title/description", async (t) => {
  const user = { _id: "670c5b369a421ef8841a0101" };
  const create = t.mock.method(Task, "create", async (doc) => doc);

  for (const body of [null, { title: 123 }, { title: "Valid", description: 456 }]) {
    const res = response();
    await createTask({ user, body }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
  }
  assert.equal(create.mock.callCount(), 0);

  t.mock.method(Task, "findOne", async () => ({ save: async () => {} }));
  const id = "670c5c189a421ef8841a0105";
  for (const body of [{ title: 123 }, { description: { bad: true } }]) {
    const res = response();
    await updateTask({ user, params: { id }, body }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
  }
});

test("createTask returns 400 on invalid priority or status", async (t) => {
  const user = { _id: "670c5b369a421ef8841a0101" };
  const create = t.mock.method(Task, "create", async (doc) => doc);

  for (const body of [
    { title: "Valid", priority: "urgent" },
    { title: "Valid", priority: "" },
    { title: "Valid", status: "archived" },
    { title: "Valid", status: 123 },
  ]) {
    const res = response();
    await createTask({ user, body }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
  }
  assert.equal(create.mock.callCount(), 0);
});

test("signup trims email before validation and login rejects whitespace-only email", async (t) => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || "test_jwt_secret";
  t.mock.method(User, "findOne", async () => null);
  const create = t.mock.method(User, "create", async (doc) => ({ _id: "670c5b369a421ef8841a0101", ...doc }));

  const signupRes = response();
  await signup({ body: { name: " Ada ", email: " ada@example.com ", password: "StrongPassword1!" } }, signupRes);
  assert.equal(signupRes.statusCode, 201);
  assert.equal(create.mock.calls[0].arguments[0].email, "ada@example.com");

  const loginRes = response();
  await login({ body: { email: "   ", password: "StrongPassword1!" } }, loginRes);
  assert.equal(loginRes.statusCode, 400);
  assert.equal(loginRes.body.success, false);
});

test("updateProfile returns 400 when newPassword is not a string", async () => {
  const user = {
    _id: "670c5b369a421ef8841a0101",
    name: "Ada",
    bio: "",
    avatar: "",
    comparePassword: async () => {
      throw new Error("comparePassword should not run for non-string newPassword");
    },
  };
  const res = response();
  await updateProfile({ user, body: { currentPassword: "StrongPassword1!", newPassword: 12345 } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});
