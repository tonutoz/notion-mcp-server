FROM node:20-slim

# Create app directory
WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy source
COPY . .

# Build TypeScript
RUN npm run build

# Create volume for user data
VOLUME ["/app/users.json"]

# Run the server
CMD ["node", "dist/index.js"]
