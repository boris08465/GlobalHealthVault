FROM node:20-alpine AS runtime
WORKDIR /app
COPY package*.json ./
RUN if [ -f package.json ]; then npm install --omit=dev; fi
COPY . .
EXPOSE 8091
CMD ["npm","start"]
