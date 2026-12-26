# Built from the repository root: see docker-compose.yml
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33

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
