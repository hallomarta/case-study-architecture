import request from "supertest";
import { createApp } from "../index";

const BASE_URL = "/partner-app/api/users";

let server: any;

describe("Auth Flow Integration", () => {
  const newUser = {
    email: "integration@marta.com",
    password: "Password123",
    firstName: "Test",
    lastName: "User",
  };

  beforeAll(async () => {
    server = await createApp();
  });

  it("POST /users/register - should create not a user (week password) and return 400", async () => {
    const res = await request(server)
      .post(`${BASE_URL}/register`)
      .send({
        ...newUser,
        email: "weekpasswordintegration@marta.com",
        password: "weekpassword",
      });

    expect(res.status).toBe(400);
  });

  it("POST /users/register - should create a user and return 201", async () => {
    const res = await request(server)
      .post(`${BASE_URL}/register`)
      .send(newUser);

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("id");
    expect(res.body.email).toBe(newUser.email);
  });

  it("POST /users/login - should return a JWT token", async () => {
    const res = await request(server).post(`${BASE_URL}/login`).send({
      email: newUser.email,
      password: newUser.password,
    });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("token");
  });

  it("POST /users/register – should return 400 if email already exists", async () => {
    const duplicateUser = {
      email: "integration@marta.com",
      password: "Password123",
      firstName: "Test",
      lastName: "User",
    };

    await request(server).post(`${BASE_URL}/register`).send(duplicateUser);

    const res = await request(server)
      .post(`${BASE_URL}/register`)
      .send(duplicateUser);

    expect(res.status).toBe(400);
  });

  it("POST /users/login – should return 401 for invalid password", async () => {
    const credentials = {
      email: "integration@marta.com",
      password: "WrongPassword",
    };

    const res = await request(server)
      .post(`${BASE_URL}/login`)
      .send(credentials);

    expect(res.status).toBe(401);
    expect(res.body).not.toHaveProperty("token");
  });

  it("GET /users/profile – should return user data when a valid token is provided", async () => {
    const loginRes = await request(server)
      .post(`${BASE_URL}/login`)
      .send({ email: "integration@marta.com", password: "Password123" });

    const token = loginRes.body.token;

    const res = await request(server)
      .get(`${BASE_URL}/profile`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.email).toBe("integration@marta.com");
  });

  it("GET /users/profile – should return 401 when no token is provided", async () => {
    const res = await request(server).get(`${BASE_URL}/profile`);
    expect(res.status).toBe(401);
  });

  describe("PUT /profile - Update User Profile", () => {
    const validUser = {
      email: "update@marta.com",
      password: "Password123",
      firstName: "Original",
      lastName: "Name",
    };

    let token: string;

    beforeEach(async () => {
      await request(server).post(`${BASE_URL}/register`).send(validUser);
      const loginRes = await request(server)
        .post(`${BASE_URL}/login`)
        .send({ email: validUser.email, password: validUser.password });
      token = loginRes.body.token;
    });

    it("should update firstName and lastName successfully", async () => {
      const updateData = {
        firstName: "Updated",
        lastName: "User",
      };

      const res = await request(server)
        .put(`${BASE_URL}/profile`)
        .set("Authorization", `Bearer ${token}`)
        .send(updateData);

      expect(res.status).toBe(204);
    });

    it("should return 400 if updating password to a weak one", async () => {
      const updateData = {
        password: "123",
      };

      const res = await request(server)
        .put(`${BASE_URL}/profile`)
        .set("Authorization", `Bearer ${token}`)
        .send(updateData);

      expect(res.status).toBe(400);
    });

    it("should return 401 if no token is provided", async () => {
      const res = await request(server)
        .put(`${BASE_URL}/profile`)
        .send({ firstName: "Hack" });

      expect(res.status).toBe(401);
    });

    it("should allow changing the password and logging in with the new one", async () => {
      const newPassword = "NewPassword123!";

      await request(server)
        .put(`${BASE_URL}/profile`)
        .set("Authorization", `Bearer ${token}`)
        .send({ password: newPassword });

      const oldLogin = await request(server)
        .post(`${BASE_URL}/login`)
        .send({ email: validUser.email, password: validUser.password });
      expect(oldLogin.status).toBe(401);

      const newLogin = await request(server)
        .post(`${BASE_URL}/login`)
        .send({ email: validUser.email, password: newPassword });
      expect(newLogin.status).toBe(200);
    });
  });
});
