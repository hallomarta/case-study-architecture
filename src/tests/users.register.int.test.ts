import request from "supertest";
import { InversifyExpressServer } from "inversify-express-utils";
import * as bodyParser from "body-parser";
import "reflect-metadata";

import "../controllers";
import { diContainer } from "../../inversify.config";
import { TYPES } from "../lib/types";
import { DataSource } from "typeorm";
import { createTestDataSource } from "./test-data-source";
import { UserRepository } from "../repositories/user-repository";

function expectValidationErrors(responseBody: any): string[] {
    expect(responseBody).toBeDefined();
    expect(responseBody.errors).toBeDefined();
    expect(Array.isArray(responseBody.errors)).toBe(true);
    return responseBody.errors.map((error: any) => error.msg);
}

function createUniqueEmailAddress(): string {
    return `email_${Date.now()}_${Math.random()
        .toString(16)
        .slice(2)}@example.com`;
}

describe("User API integration tests", () => {
    let apiClient: request.SuperTest<request.Test>;
    let testDataSource: DataSource;
    let userRepository: UserRepository;

    beforeAll(async () => {
        process.env.JWT_SECRET = process.env.JWT_SECRET ?? "test-jwt-secret";
        testDataSource = createTestDataSource();
        await testDataSource.initialize();

        diContainer.snapshot();

        if (diContainer.isBound(TYPES.DataSource)) {
            diContainer
                .rebind<DataSource>(TYPES.DataSource)
                .toConstantValue(testDataSource);
        } else {
            diContainer
                .bind<DataSource>(TYPES.DataSource)
                .toConstantValue(testDataSource);
        }

        userRepository = diContainer.get<UserRepository>(TYPES.UserRepository);

        const server = new InversifyExpressServer(diContainer);
        server.setConfig((app) => {
            app.use(bodyParser.json());
            app.use(bodyParser.urlencoded({ extended: true }));
        });

        apiClient = request(server.build());
    });

    afterEach(async () => {
        await testDataSource.dropDatabase();
        await testDataSource.synchronize(true);
    });

    afterAll(async () => {
        await testDataSource.destroy();
        diContainer.restore();
    });

    describe("POST /users/register", () => {
        it("returns missing field errors for empty payload", async () => {
            const response = await apiClient.post("/users/register").send({});

            expect(response.status).toBe(400);

            const messages = expectValidationErrors(response.body);

            expect(messages).toEqual(
                expect.arrayContaining([
                    expect.stringContaining("Missing required field: email"),
                    expect.stringContaining("Missing required field: password"),
                    expect.stringContaining("Missing required field: firstName"),
                    expect.stringContaining("Missing required field: lastName"),
                ])
            );
        });

        it("returns validation errors for invalid password", async () => {
            const response = await apiClient.post("/users/register").send({
                email: "good_email@example.com",
                password: "X",
                firstName: "Max",
                lastName: "Mustermann",
            });

            expect(response.status).toBe(400);

            const messages = expectValidationErrors(response.body);

            expect(messages).toContainEqual(
                expect.stringMatching(
                    /password must be longer than or equal to 8 characters/i
                )
            );
            expect(messages).toContainEqual(
                expect.stringMatching(/at least one lowercase letter/i)
            );
        });

        it("stores valid user in the db and returns public profile", async () => {
            const uniqueEmail = createUniqueEmailAddress();

            const validUserRequest = {
                email: uniqueEmail,
                password: "StrongPass1",
                firstName: "Test",
                lastName: "User",
            };

            const response = await apiClient
                .post("/users/register")
                .send(validUserRequest);

            expect(response.status).toBe(201);
            expect(response.body).toBeDefined();
            expect(response.body.user).toBeDefined();
            expect(response.body.user).toMatchObject({
                email: uniqueEmail.toLowerCase(), // because register() normalizes email
                firstName: "Test",
                lastName: "User",
            });
            expect(response.body.user.id).toBeDefined();

            const foundUser = await userRepository.findByEmail(
                uniqueEmail.toLowerCase()
            );

            expect(foundUser).not.toBeNull();
            expect(foundUser).toMatchObject({
                email: uniqueEmail.toLowerCase(),
                firstName: validUserRequest.firstName,
                lastName: validUserRequest.lastName,
            });
        });

        it("returns 409 if email already exists", async () => {
            const email = createUniqueEmailAddress();

            await apiClient.post("/users/register").send({
                email,
                password: "StrongPass1",
                firstName: "A",
                lastName: "B",
            });

            const secondResponse = await apiClient.post("/users/register").send({
                email,
                password: "StrongPass1",
                firstName: "A",
                lastName: "B",
            });

            expect(secondResponse.status).toBe(409);
            const messages = expectValidationErrors(secondResponse.body);
            expect(messages).toContainEqual(
                expect.stringMatching(/email is already registered/i)
            );
        });
    });

    describe("POST /users/login", () => {
        it("returns 401 for invalid credentials", async () => {
            const response = await apiClient.post("/users/login").send({
                email: "doesnotexist@example.com",
                password: "StrongPass1",
            });

            expect(response.status).toBe(401);
            const messages = expectValidationErrors(response.body);
            expect(messages).toContainEqual(
                expect.stringMatching(/invalid email or password/i)
            );
        });

        it("returns a token for valid credentials", async () => {
            const email = createUniqueEmailAddress();
            const password = "StrongPass1";

            await apiClient.post("/users/register").send({
                email,
                password,
                firstName: "Auth",
                lastName: "User",
            });

            const response = await apiClient.post("/users/login").send({
                email,
                password,
            });

            expect(response.status).toBe(200);
            expect(response.body).toBeDefined();
            expect(response.body.token).toBeDefined();
            expect(typeof response.body.token).toBe("string");
            expect(response.body.token.length).toBeGreaterThan(10);
        });
    });

    describe("GET /users/:userId", () => {
        it("returns 404 if user does not exist", async () => {
            const definitelyMissingButValidUserId =
        "11111111-1111-1111-1111-111111111111";

            const response = await apiClient
                .put(`/users/${definitelyMissingButValidUserId}`)
                .send({ firstName: "X" });

            expect(response.status).toBe(404);

            const messages = expectValidationErrors(response.body);
            expect(messages).toContainEqual(expect.stringMatching(/user not found/i));
        });

        it("returns public user profile", async () => {
            const email = createUniqueEmailAddress();

            const registerResponse = await apiClient.post("/users/register").send({
                email,
                password: "StrongPass1",
                firstName: "Profile",
                lastName: "User",
            });

            expect(registerResponse.status).toBe(201);

            const userId = registerResponse.body.user.id as string;

            const response = await apiClient.get(`/users/${userId}`);

            expect(response.status).toBe(200);
            expect(response.body.user).toBeDefined();
            expect(response.body.user).toMatchObject({
                id: userId,
                email: email.toLowerCase(),
                firstName: "Profile",
                lastName: "User",
            });
        });
    });

    describe("PUT /users/:userId", () => {
        it("returns 404 if user does not exist", async () => {
            const nonExistingUserId = "11111111-1111-1111-1111-111111111111";
            const response = await apiClient
                .put(`/users/${nonExistingUserId}`)
                .send({ firstName: "NameToUpdate" });

            expect(response.status).toBe(404);
            const messages = expectValidationErrors(response.body);
            expect(messages).toContainEqual(expect.stringMatching(/user not found/i));
        });

        it("updates profile fields and returns updated public profile", async () => {
            const email = createUniqueEmailAddress();

            const registerResponse = await apiClient.post("/users/register").send({
                email,
                password: "StrongPass1",
                firstName: "Old",
                lastName: "Name",
            });

            expect(registerResponse.status).toBe(201);

            const userId = registerResponse.body.user.id as string;

            const response = await apiClient.put(`/users/${userId}`).send({
                firstName: "NewFirst",
                lastName: "NewLast",
            });

            expect(response.status).toBe(200);
            expect(response.body.user).toMatchObject({
                id: userId,
                email: email.toLowerCase(),
                firstName: "NewFirst",
                lastName: "NewLast",
            });

            const foundUser = await userRepository.findById(userId);
            expect(foundUser).not.toBeNull();
            expect(foundUser).toMatchObject({
                id: userId,
                firstName: "NewFirst",
                lastName: "NewLast",
            });
        });
    });
});
