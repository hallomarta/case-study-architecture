here is my submission for the case study.

I implemented the required authentication service using the provided boilerplate, focusing on clean architecture, code quality, and testability.

**Features:**
- User registration with email uniqueness and password validation
- Secure password hashing using scrypt
- Login with JWT token generation
- Protected profile endpoints (get and update)
- JWT authentication middleware

**Architecture:**
- Clear separation between controllers, services, and repositories
- Dependency injection via Inversify
- Proper error handling and validation

**Testing:**
- Integration tests for API endpoints (Jest + Supertest)
- Service behavior covered through API tests
- Unit tests for the repository layer using an in-memory database

**Challenges:**
- Node version was not pinned in the project (only mentioned in the README as 18.18.0), which caused some runtime issues initially.
- First time using Inversify; debugging container and data source setup for app vs. test environments was a bit tricky.

I focused on the core requirements within the given timebox, so I did not implement the last optional task (Task 6).  
If needed, I can extend the solution.

## Package.json & Yarn Improvements

- Added Jest configuration and test scripts.
- Added `lint` and `lint:fix` scripts.
- Added Prettier as a formatting shortcut.

- Goal: simplify testing, linting, and formatting through consistent Yarn commands.


