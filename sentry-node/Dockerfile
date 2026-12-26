# Built from the repository root: see docker-compose.yml
FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400

WORKDIR /app
COPY package.json ./
COPY acpar ./acpar
COPY sentry-node ./sentry-node
COPY guard ./guard
RUN mkdir /data && chown node:node /data

ENV PORT=8788 HOST=0.0.0.0 DATA_DIR=/data
VOLUME ["/data"]
EXPOSE 8788
USER node

CMD ["node", "sentry-node/server.js"]
