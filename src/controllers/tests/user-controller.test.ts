import type { Application } from "express";
import request from "supertest";

import { createTestApp } from "../../create-test-app";
import { setupTestDB, teardownTestDB } from "../../../jest.setup";

describe("UserController", () => {
  let app: Application;

  beforeAll(async () => {
    app = await createTestApp();
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  const user = {
    email: "test@example.com",
    password: "Password123",
    firstName: "Test",
    lastName: "User",
  };

  let accessToken: string;
  let refreshToken: string;

  it("registers a user", async () => {
    const res = await request(app)
      .post("/partner-app/api/users/register")
      .send(user);

    expect(res.status).toBe(201);
    expect(res.body.email).toBe(user.email);
    expect(res.body.password).toBeUndefined();
  });

  it("logs in a user", async () => {
    const res = await request(app).post("/partner-app/api/users/login").send({
      email: user.email,
      password: user.password,
    });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.refreshToken).toBeDefined();

    accessToken = res.body.accessToken;
    refreshToken = res.body.refreshToken;
  });

  it("gets profile (auth required)", async () => {
    const res = await request(app)
      .get("/partner-app/api/users/profile")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.email).toBe(user.email);
    expect(res.body.password).toBeUndefined();
  });

  it("updates profile", async () => {
    const res = await request(app)
      .put("/partner-app/api/users/profile")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ firstName: "Updated", lastName: "Name" });

    expect(res.status).toBe(200);
    expect(res.body.firstName).toBe("Updated");
  });

  it("rejects unauthenticated profile access", async () => {
    const res = await request(app).get("/partner-app/api/users/profile");
    expect(res.status).toBe(401);
  });

  it("refreshes access token using refresh token", async () => {
    const res = await request(app)
      .post("/partner-app/api/users/refresh")
      .send({ refreshToken });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
  });

  it("rejects refresh with invalid token", async () => {
    const res = await request(app)
      .post("/partner-app/api/users/refresh")
      .send({ refreshToken: "totally-invalid-token" });

    expect(res.status).toBe(401);
  });

  it("rejects refresh after logout", async () => {
    await request(app)
      .post("/partner-app/api/users/logout")
      .send({ refreshToken });

    const res = await request(app)
      .post("/partner-app/api/users/refresh")
      .send({ refreshToken });

    expect(res.status).toBe(401);
  });
});
