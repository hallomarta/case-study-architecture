import { Container } from "inversify";
import "reflect-metadata";
import { DataSource } from "typeorm";
import { UserRepository } from "../user-repository";
import { createTestDataSource } from "../../tests/test-data-source";
import { TYPES } from "../../lib/types";
import { CreateUserDto } from "../../lib/dtos";

describe("UserRepository (SQLite Tests)", () => {
    let testDataSource: DataSource;
    let container: Container;
    let repo: UserRepository;

    beforeAll(async () => {
        testDataSource = createTestDataSource();
        await testDataSource.initialize();
    });

    beforeEach(() => {
        container = new Container();
        container.bind(TYPES.DataSource).toConstantValue(testDataSource);
        container.bind(UserRepository).toSelf();
        repo = container.get(UserRepository);
    });

    afterEach(async () => {
        await testDataSource.dropDatabase();
        await testDataSource.synchronize(true);
    });

    afterAll(async () => {
        await testDataSource.destroy();
    });

    it("save creates user and findByEmail retrieves it", async () => {
        const createUserDto = new CreateUserDto();
        createUserDto.email = "repo_test@example.com";
        createUserDto.hashed_password = "someHashedPassword";
        createUserDto.firstName = "Repo";
        createUserDto.lastName = "Tester";

        await repo.create(createUserDto);

        const found = await repo.findByEmailWithPassword("repo_test@example.com");
        expect(found).toBeDefined();
        expect(found!.email).toBe("repo_test@example.com");
        expect(found!.firstName).toBe("Repo");
        expect(found!.lastName).toBe("Tester");
        expect(found!.hashed_password).toBeDefined();
    });
});
