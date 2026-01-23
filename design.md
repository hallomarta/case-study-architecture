# System Design Documentation

## 1. Overview
This project implements a secure user authentication and management system using a **Clean Architecture** approach. The system is built with **Node.js**, **TypeScript**, and **InversifyJS** to ensure high maintainability, testability, and scalability.

---

## 2. Key Design Decisions

### Dependency Injection (DI) with InversifyJS
* **Decision**: Utilize `InversifyJS` to manage class dependencies and lifecycle.
* **Rationale**: Decouples the creation of objects from their usage, allowing for easier unit testing and the ability to swap implementations (e.g., mock services) without modifying business logic.
* **Implementation**: Standardized on **Class-based identifiers** for `DataSource` and `UserController` to avoid naming collisions.



### Asynchronous Initialization Pattern
* **Decision**: Encapsulate dependency setup within an `async initDependencies()` function.
* **Rationale**: Essential components like **AWS SSM** (for secrets) and **TypeORM’s DataSource** require asynchronous connections that must be established before the server handles traffic.
* **Benefit**: Guarantees that the database is fully connected and configuration is loaded before the Express server starts listening.

### Environment-Aware Configuration
* **Decision**: Implement a conditional configuration strategy based on `NODE_ENV === "local"`.
* **Rationale**: 
    * **Production/K8s**: Fetches sensitive database credentials securely from **AWS SSM**.
    * **Local**: Falls back to local `.env` variables and a **Dockerized PostgreSQL** instance to simplify developer onboarding.

### Data Persistence (Repository Pattern)
* **Decision**: Use TypeORM Repositories to handle data persistence.
* **Rationale**: Separates database concerns from business logic. The `UserRepository` encapsulates all SQL-related operations, keeping the `UserService` focused on logic like password hashing and JWT issuance.

---

## 3. Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Runtime** | Node.js (v24+) |
| **Language** | TypeScript (Target ES2022) |
| **Framework** | Inversify Express Utils |
| **ORM** | TypeORM |
| **Database** | PostgreSQL (Docker for Local / RDS for Cloud) |
| **Testing** | Jest & Supertest |

---

## 4. Known Constraints & Fixes
* **TypeScript Metadata**: Enabled `emitDecoratorMetadata` to support Inversify's runtime reflection.
* **Singleton Container Management**: To avoid "Ambiguous match" errors in integration tests, the container is managed to prevent duplicate service bindings.
* **Local DB Setup**: Local development requires **Docker Desktop** to be running to host the PostgreSQL container.