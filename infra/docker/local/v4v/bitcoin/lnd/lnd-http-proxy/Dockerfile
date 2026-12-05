FROM node:26-slim

WORKDIR /app

COPY package.json ./
COPY proxy.js ./

EXPOSE 8181

CMD ["node", "proxy.js"]
