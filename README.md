# AgroNuvia

Agricultural investment platform with a React/Vite homepage and an Express/Prisma backend foundation.

## Run the frontend

```bash
cd client
npm install
npm run dev
```

The frontend runs at `http://localhost:5174`.

## Run the backend

```bash
cd server
npm install
npm start
```

The API runs at `http://localhost:4010`. Its health endpoint is `GET /api/health`.

The API loads variables from the root `.env` file. Registration and login are available at `/api/auth/register` and `/api/auth/login`. Default investment plans are inserted when the API starts on a new database.

## Database migrations

The connected database was empty when initialized. To apply future schema changes:

```bash
cd server
npm run prisma:migrate -- --name describe_change
```

## Bitcoin payments and admin setup

Set `BITCOIN_RECEIVING_ADDRESS` to the company's public Bitcoin receiving address in the root `.env`. Never configure private keys in the application. The payment flow uses the public mempool.space API to quote BTC/USD and verify transaction outputs; investments activate only after a confirmed on-chain payment.

On startup, the API seeds the administrator from `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_NAME`. If those variables are not configured, register an account and grant it administrator access from the server directory:

```bash
npm run admin:promote -- owner@example.com
```

Admins can update the receiving address using `PUT /api/admin/bitcoin-address` with a bearer token. Address changes are audit logged.

## Database setup

Create a PostgreSQL database, copy `.env.example` to `.env`, set `DATABASE_URL` and `JWT_SECRET`, then generate the Prisma client:

```bash
cd server
npx prisma generate --schema ../prisma/schema.prisma
npx prisma migrate dev --schema ../prisma/schema.prisma
```
