# apps/api: NestJS Modular Monolith Architecture Guidelines

`apps/api` is the backend service of WorkSphere, implemented as a **Modular Monolith** using **NestJS 12+**, **TypeScript**, and native **ESM (`NodeNext`)**.

---

## 1. Modular Monolith Architecture

WorkSphere's backend is intentionally organized as a **Modular Monolith**. It runs as a single deployable NestJS process while enforcing strict domain isolation.

### Core Architectural Rules:
1. **Strictly No Microservices**: Do not introduce microservices, gRPC transports, or separate HTTP microservice runtimes. All modules run in-process within `apps/api`.
2. **Feature Isolation**: Every business capability must reside in its own isolated module under `src/modules/<feature-name>/`.
3. **Module Encapsulation**: A module must only expose capabilities through its `exports` array in `@Module()`. Never import internal files, private providers, or implementation details of another module.
4. **Thin Controllers**:
   - Controllers must ONLY handle transport concerns: route mapping, HTTP status codes, parameter/body extraction, and response formatting.
   - **Zero business logic** and **zero database queries** in controllers.
   - Delegate immediately to domain services.
5. **Rich Domain Services**:
   - All business logic, workflow orchestration, validation of domain rules, and transaction control must live inside `@Injectable()` services.
6. **Dependency Injection**:
   - Always rely on NestJS constructor dependency injection.
   - Avoid creating manual instances of services or repositories with `new`.
7. **Avoid Circular Dependencies**:
   - Circular imports between modules or services are strictly prohibited.
   - Do NOT use `forwardRef()` as a quick fix. If two modules depend on each other, refactor shared responsibilities into an intermediary module or decouple using an event emitter (`@nestjs/event-emitter`) or background queues (BullMQ).

---

## 2. Directory & Module Structure

All domain features are organized into `src/modules/`:

```text
apps/api/src/
├── app.controller.ts            # Health/root endpoint only
├── app.module.ts                # Root module importing all feature modules & core providers
├── app.service.ts               # Root service
├── main.ts                      # Application bootstrap (ESM top-level await)
├── common/                      # Shared filters, interceptors, guards, decorators, middleware
│   ├── decorators/
│   ├── filters/                 # Global exception filters
│   ├── guards/                  # Authentication & authorization guards
│   ├── interceptors/            # Logging, transform, and tracing interceptors
│   └── pipes/                   # Custom validation & transformation pipes
├── database/                    # Database connection providers & repositories
│   ├── prisma.service.ts        # Prisma client lifecycle management
│   └── database.module.ts       # Global or exported database module
└── modules/                     # Domain modules (Modular Monolith features)
    └── <feature-name>/
        ├── <feature-name>.module.ts       # NestJS module definition
        ├── <feature-name>.controller.ts   # Thin HTTP controller
        ├── <feature-name>.service.ts      # Core business logic
        ├── <feature-name>.service.spec.ts # Unit tests (Vitest)
        ├── dto/                           # Data Transfer Objects with validation schemas
        │   ├── create-<feature>.dto.ts
        │   └── update-<feature>.dto.ts
        ├── entities/                      # Domain models / Prisma type re-exports
        └── repositories/                  # Optional feature-specific data access layer
```

---

## 3. Rules for Adding a New NestJS Module

When introducing a new domain module:

1. **Create the Feature Folder**:
   - Place in `src/modules/<feature-name>/` using `kebab-case`.
2. **Define DTOs with Validation**:
   - Define input and output DTOs under `src/modules/<feature-name>/dto/`.
   - Prefer Standard Schema libraries (Zod, Valibot, ArkType) with `StandardSchemaValidationPipe` or `class-validator` decorators with `ValidationPipe`.
3. **Implement Thin Controller**:
   - Apply decorators (`@Controller('<route>')`, `@Get()`, `@Post()`, `@Body()`, `@Param()`, `@Query()`).
   - Call the corresponding service method and return the result.
4. **Implement Domain Service**:
   - Mark as `@Injectable()`.
   - Inject necessary repositories, `PrismaService`, event emitters, or other exported services.
   - Implement business logic and error handling (throwing standard NestJS HTTP exceptions such as `NotFoundException`, `BadRequestException`, `ConflictException`).
5. **Define `<feature-name>.module.ts`**:
   - Register the controller in `controllers: [...]`.
   - Register services/providers in `providers: [...]`.
   - Explicitly export any service needed by other modules in `exports: [FeatureService]`.
6. **Register in `app.module.ts`**:
   - Import `FeatureModule` into the `imports` array of `AppModule`.

---

## 4. Database Integration & Separation of Concerns

WorkSphere utilizes a dual database strategy orchestrated via **Prisma**:
- **PostgreSQL**: Primary transactional database for relational models, user accounts, organizations, permissions, workspaces, and financial records.
- **MongoDB**: Document-oriented database for unstructured data, audit trails, event logs, and dynamic document schemas.

### Database Architecture Rules:
1. **Decouple Business Logic from Database Operations**:
   - Do NOT execute raw SQL queries or direct Prisma queries inside controllers.
   - Encapsulate data access within a dedicated `PrismaService` or explicit repository classes.
   - Services consume repositories or `PrismaService` via dependency injection.
2. **Connection Lifecycle**:
   - Ensure `PrismaService` extends `PrismaClient` and implements `OnModuleInit` and `OnModuleDestroy` to manage connection lifecycles cleanly.
3. **Transaction Management**:
   - When multiple database operations must be atomic, use Prisma interactive transactions (`prisma.$transaction(async (tx) => { ... })`) inside domain services.
4. **Environment Variables**:
   - PostgreSQL connection string: `DATABASE_URL`
   - MongoDB connection string: `MONGODB_URI`
   - Never commit credentials to git. Use `.env` with fallback to local Docker compose defaults during development.

---

## 5. Infrastructure & Real-Time Processing

1. **Redis & BullMQ (Asynchronous Job Queues)**:
   - Use Redis (`REDIS_URL`) and BullMQ (`@nestjs/bullmq`) for asynchronous, background, and deferred processing (e.g. email sending, heavy reports, data synchronizations).
   - Define dedicated queues and worker processors under `src/modules/<feature-name>/queues/` or `processors/`.
   - Producers inject the queue (`@InjectQueue('name')`) and enqueue jobs. Workers implement `@Processor('name')` and handle job execution with retries.
2. **Socket.IO & Server-Sent Events (Real-Time Communication)**:
   - For bidirectional messaging (collaborative editing, instant chat): Use NestJS WebSockets with Socket.IO (`@nestjs/websockets`, `@nestjs/platform-socket.io`).
   - For unidirectional server-to-client streaming (notifications, job progress updates): Use NestJS Server-Sent Events (`@Sse()`).

---

## 6. ESM & NodeNext Mandate

`apps/api` runs on native ECMAScript Modules (`"type": "module"`) with `"moduleResolution": "nodenext"`.

### Crucial ESM Rules:
1. **Mandatory `.js` extension on relative imports**:
   ```typescript
   // CORRECT
   import { UserService } from './user.service.js';
   import { CreateUserDto } from './dto/create-user.dto.js';
   import { AppModule } from './app.module.js';

   // WRONG - will cause runtime ERR_MODULE_NOT_FOUND
   import { UserService } from './user.service';
   import { CreateUserDto } from './dto/create-user';
   ```
2. **No `__dirname` or `__filename`**:
   - Use `import.meta.dirname` and `import.meta.filename` for directory or file path resolution.
3. **Vitest for Testing**:
   - Unit and integration tests run on Vitest.
   - Use `vi.fn()`, `vi.spyOn()`, `describe`, `it`, `expect` from Vitest. Do NOT import `jest`.
4. **Top-Level Await**:
   - Supported natively (e.g., in `main.ts` using `await bootstrap();`).

---

## 7. NestJS Standards & Ecosystem

This app's version of NestJS is 12+. Key documentation is available at https://docs.nestjs.com/llms.txt.

Prefer official NestJS packages where available:
- **Databases**: [`@nestjs/typeorm`](https://docs.nestjs.com/data/typeorm.md), [`@nestjs/drizzle`](https://docs.nestjs.com/data/drizzle.md), [`@nestjs/mongoose`](https://docs.nestjs.com/data/mongodb.md).
- **OpenAPI**: [`@nestjs/swagger`](https://docs.nestjs.com/openapi/introduction.md).
- **WebSockets**: [`@nestjs/websockets`](https://docs.nestjs.com/websockets/gateways.md).
- **Queues**: [`@nestjs/bullmq`](https://docs.nestjs.com/application/queues.md).
- **Configuration**: [`@nestjs/config`](https://docs.nestjs.com/application/configuration.md).
- **Caching**: [`@nestjs/cache-manager`](https://docs.nestjs.com/data/caching.md).
- **Health checks**: [`@nestjs/terminus`](https://docs.nestjs.com/reliability/terminus.md).
- **Events**: [`@nestjs/event-emitter`](https://docs.nestjs.com/application/events.md).
- **HTTP Adapter**: `NodeAdapter` from `@nestjs/platform-node` is available for maximum performance.

### Production Observability: NestJS Observe
This app reports its traces, errors, logs, and metrics to [NestJS Observe](https://observe.nestjs.com) through `ObserveModule` in `src/app.module.ts`.
- The key pair is configured via `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in `.env`.
- Keep the `ObserveInstrument` instrumentation attached to `NestFactory.create(AppModule, { instrument: ObserveInstrument })`.
- When diagnosing production errors or performance bottlenecks, consult NestJS Observe telemetry.

---

## 8. Naming & Coding Conventions

- **Files**: `kebab-case.ts` with explicit type identifiers (`<name>.service.ts`, `<name>.controller.ts`, `<name>.module.ts`, `<name>.guard.ts`, `<name>.filter.ts`).
- **Classes**: `PascalCase` matching file name (`AuthService`, `UsersController`, `RolesGuard`).
- **Methods**: `camelCase` starting with action verbs (`findById`, `createUser`, `validateToken`).
- **Variables & Properties**: `camelCase`.
- **Environment Access**: Use `@nestjs/config` `ConfigService.getOrThrow()` or type-safe environment schemas rather than direct unchecked `process.env` calls inside domain logic.
