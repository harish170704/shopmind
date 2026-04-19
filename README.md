# ShopMind Backend

This is a Node.js/Express backend for the ShopMind ecommerce application, implementing group cart functionality.

## Features

- MongoDB via Mongoose
- JWT authentication (register, login, protected routes)
- Bcrypt password hashing
- Group cart sessions with approval workflow
- REST APIs for user authentication and cart management

## Folder Structure

```
backend/
  config/
    db.js
  controllers/
    authController.js
    sessionController.js
    productController.js
  middleware/
    authMiddleware.js
    roleMiddleware.js
  models/
    User.js
    Product.js
    CartSession.js
  routes/
    authRoutes.js
    sessionRoutes.js
    productRoutes.js
  server.js
  package.json
  .env.example
```

## Setup

1. Install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Copy `.env.example` to `.env` and configure `MONGO_URI`, `JWT_SECRET`, etc.
3. Start MongoDB locally or configure a cloud URI.
4. Run the server:
   ```bash
   npm run dev
   ```

## API Endpoints

### Auth

- `POST /api/auth/register` `{ name, email, password }`
- `POST /api/auth/login` `{ email, password }`

### Products

- `GET /api/products` (public)
- `POST /api/products` (protected)

### Cart Sessions

- `POST /api/sessions` (protected) create session
- `POST /api/sessions/join` (protected) join by `{ sessionCode }`
- `POST /api/sessions/:sessionId/approve/:userId` (protected) parent approves
- `POST /api/sessions/:sessionId/item` (protected) add item
- `GET /api/sessions/:sessionId` (protected) get details
- `POST /api/sessions/:sessionId/checkout` (protected) checkout

Feel free to expand with additional routes for orders, etc.
