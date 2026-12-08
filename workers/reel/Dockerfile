# The reel worker as a Cloud Run job image: Node plus a static ffmpeg build,
# no app code and no keys. Build from this folder: docker build -t reel-worker .
FROM mwader/static-ffmpeg:7.1 AS ffmpeg

FROM node:22-bookworm-slim
COPY --from=ffmpeg /ffmpeg /ffprobe /usr/local/bin/
WORKDIR /worker
COPY render.mjs .
USER node
ENTRYPOINT ["node", "render.mjs"]
