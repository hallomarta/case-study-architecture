import express, { Request, Response } from "express";
import request from "supertest";
import { loginLimiter, registerLimiter } from "../rate-limiters";

describe("Rate limiters", () => {
  let app: express.Express;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    // Temporarily set NODE_ENV to something other than 'test' so rate limiting applies
    process.env.NODE_ENV = "test-rate-limit";

    // Dummy login endpoint
    app.post("/login", loginLimiter, (_req: Request, res: Response) => {
      res.status(200).send({ message: "ok" });
    });

    // Dummy register endpoint
    app.post("/register", registerLimiter, (_req: Request, res: Response) => {
      res.status(201).send({ message: "created" });
    });
  });

  it("should allow requests under the limit", async () => {
    const res = await request(app)
      .post("/login")
      .send({ email: "a", password: "b" });
    expect(res.status).toBe(200);
  });

  it("should block requests exceeding login limit", async () => {
    // Send 6 requests (limit is 5 in loginLimiter)
    for (let i = 0; i < 5; i++) {
      await request(app).post("/login").send({ email: "a", password: "b" });
    }
    const res = await request(app)
      .post("/login")
      .send({ email: "a", password: "b" });
    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      error: "Too many login attempts, please try again later.",
    });
  });

  it("should block requests exceeding register limit", async () => {
    // Send 5 requests (limit is 5 in registerLimiter)
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post("/register")
        .send({ email: `user${i}@test.com`, password: "pass" });
    }
    const res = await request(app)
      .post("/register")
      .send({ email: "user6@test.com", password: "pass" });
    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      error: "Too many accounts created from this IP, try again later.",
    });
  });
});
