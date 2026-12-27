FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends python3 ca-certificates && update-ca-certificates && rm -rf /var/lib/apt/lists/*

# urllib/ssl uses the OS trust store to validate ESPN's HTTPS certificate chain.
ENV SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt

WORKDIR /app
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install --no-audit --no-fund; fi

COPY . .
RUN npm run build

EXPOSE 3000
ENV NODE_ENV=production
ENV PORT=3000

CMD ["npm", "start"]
