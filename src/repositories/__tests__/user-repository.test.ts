import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { UserRepositoryImpl } from '../user-repository';
import { User } from '../../entities/user';
import { CreateUserDto, UpdateUserDto } from '../user-repository';

describe('UserRepository', () => {
    let userRepository: UserRepositoryImpl;
    let mockDataSource: jest.Mocked<DataSource>;
    let mockRepository: jest.Mocked<Repository<User>>;

    const mockUser: User = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        password: 'hashedPassword123',
        firstName: 'John',
        lastName: 'Doe',
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-01'),
    };

    beforeEach(() => {
        // Create mock repository
        mockRepository = {
            findOne: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
        } as unknown as jest.Mocked<Repository<User>>;

        // Create mock data source
        mockDataSource = {
            getRepository: jest.fn().mockReturnValue(mockRepository),
        } as unknown as jest.Mocked<DataSource>;

        // Create repository instance with mocked data source
        userRepository = new UserRepositoryImpl(mockDataSource);
    });

    describe('findByEmail', () => {
        it('should return a user when found by email', async () => {
            mockRepository.findOne.mockResolvedValue(mockUser);

            const result = await userRepository.findByEmail('test@example.com');

            expect(result).toEqual(mockUser);
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { email: 'test@example.com' },
            });
        });

        it('should return null when user is not found', async () => {
            mockRepository.findOne.mockResolvedValue(null);

            const result = await userRepository.findByEmail('notfound@example.com');

            expect(result).toBeNull();
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { email: 'notfound@example.com' },
            });
        });

        it('should handle database errors', async () => {
            const dbError = new Error('Database connection failed');
            mockRepository.findOne.mockRejectedValue(dbError);

            await expect(
                userRepository.findByEmail('test@example.com')
            ).rejects.toThrow('Database connection failed');
        });
    });

    describe('findById', () => {
        it('should return a user when found by id', async () => {
            mockRepository.findOne.mockResolvedValue(mockUser);

            const result = await userRepository.findById(mockUser.id);

            expect(result).toEqual(mockUser);
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { id: mockUser.id },
            });
        });

        it('should return null when user is not found', async () => {
            mockRepository.findOne.mockResolvedValue(null);

            const result = await userRepository.findById('non-existent-id');

            expect(result).toBeNull();
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { id: 'non-existent-id' },
            });
        });

        it('should handle database errors', async () => {
            const dbError = new Error('Database connection failed');
            mockRepository.findOne.mockRejectedValue(dbError);

            await expect(
                userRepository.findById(mockUser.id)
            ).rejects.toThrow('Database connection failed');
        });
    });

    describe('create', () => {
        const createUserDto: CreateUserDto = {
            email: 'newuser@example.com',
            password: 'hashedPassword123',
            firstName: 'Jane',
            lastName: 'Smith',
        };

        it('should create and return a new user', async () => {
            const createdUser: User = {
                ...mockUser,
                ...createUserDto,
            };
            mockRepository.create.mockReturnValue(createdUser);
            mockRepository.save.mockResolvedValue(createdUser);

            const result = await userRepository.create(createUserDto);

            expect(result).toEqual(createdUser);
            expect(mockRepository.create).toHaveBeenCalledWith(createUserDto);
            expect(mockRepository.save).toHaveBeenCalledWith(createdUser);
        });

        it('should throw an error when email already exists', async () => {
            const uniqueError = new QueryFailedError('', [], {
                code: '23505',
                detail: 'Key (email)=(newuser@example.com) already exists.',
            } as any);

            mockRepository.create.mockReturnValue(mockUser);
            mockRepository.save.mockRejectedValue(uniqueError);

            await expect(userRepository.create(createUserDto)).rejects.toThrow(
                `User with email ${createUserDto.email} already exists`
            );
        });

        it('should rethrow non-unique constraint errors', async () => {
            const dbError = new Error('Database connection failed');
            mockRepository.create.mockReturnValue(mockUser);
            mockRepository.save.mockRejectedValue(dbError);

            await expect(userRepository.create(createUserDto)).rejects.toThrow(
                'Database connection failed'
            );
        });

        it('should handle QueryFailedError without code property', async () => {
            const queryError = new QueryFailedError('', [], {
                detail: 'Some other error',
            } as any);

            mockRepository.create.mockReturnValue(mockUser);
            mockRepository.save.mockRejectedValue(queryError);

            await expect(userRepository.create(createUserDto)).rejects.toThrow(
                QueryFailedError
            );
        });
    });

    describe('update', () => {
        const updateUserDto: UpdateUserDto = {
            firstName: 'UpdatedFirstName',
            lastName: 'UpdatedLastName',
        };

        it('should update and return the updated user', async () => {
            const updatedUser: User = {
                ...mockUser,
                ...updateUserDto,
                updatedAt: new Date('2024-01-02'),
            };

            mockRepository.findOne.mockResolvedValue(mockUser);
            mockRepository.save.mockResolvedValue(updatedUser);

            const result = await userRepository.update(mockUser.id, updateUserDto);

            expect(result).toEqual(updatedUser);
            expect(mockRepository.findOne).toHaveBeenCalledWith({
                where: { id: mockUser.id },
            });
            expect(mockRepository.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    ...mockUser,
                    ...updateUserDto,
                })
            );
        });

        it('should update only firstName when only firstName is provided', async () => {
            const partialUpdate: UpdateUserDto = {
                firstName: 'NewFirstName',
            };
            const updatedUser: User = {
                ...mockUser,
                firstName: 'NewFirstName',
            };

            mockRepository.findOne.mockResolvedValue(mockUser);
            mockRepository.save.mockResolvedValue(updatedUser);

            const result = await userRepository.update(mockUser.id, partialUpdate);

            expect(result.firstName).toBe('NewFirstName');
            expect(result.lastName).toBe(mockUser.lastName);
        });

        it('should update only lastName when only lastName is provided', async () => {
            const partialUpdate: UpdateUserDto = {
                lastName: 'NewLastName',
            };
            const updatedUser: User = {
                ...mockUser,
                lastName: 'NewLastName',
            };

            mockRepository.findOne.mockResolvedValue(mockUser);
            mockRepository.save.mockResolvedValue(updatedUser);

            const result = await userRepository.update(mockUser.id, partialUpdate);

            expect(result.firstName).toBe(mockUser.firstName);
            expect(result.lastName).toBe('NewLastName');
        });

        it('should throw an error when user is not found', async () => {
            mockRepository.findOne.mockResolvedValue(null);

            await expect(
                userRepository.update('non-existent-id', updateUserDto)
            ).rejects.toThrow('User with id non-existent-id not found');

            expect(mockRepository.save).not.toHaveBeenCalled();
        });

        it('should handle database errors during findById', async () => {
            const dbError = new Error('Database connection failed');
            mockRepository.findOne.mockRejectedValue(dbError);

            await expect(
                userRepository.update(mockUser.id, updateUserDto)
            ).rejects.toThrow('Database connection failed');
        });

        it('should handle database errors during save', async () => {
            const dbError = new Error('Database save failed');
            mockRepository.findOne.mockResolvedValue(mockUser);
            mockRepository.save.mockRejectedValue(dbError);

            await expect(
                userRepository.update(mockUser.id, updateUserDto)
            ).rejects.toThrow('Database save failed');
        });

        it('should handle empty update DTO', async () => {
            const emptyUpdate: UpdateUserDto = {};
            mockRepository.findOne.mockResolvedValue(mockUser);
            mockRepository.save.mockResolvedValue(mockUser);

            const result = await userRepository.update(mockUser.id, emptyUpdate);

            expect(result).toEqual(mockUser);
            expect(mockRepository.save).toHaveBeenCalledWith(mockUser);
        });
    });
});
