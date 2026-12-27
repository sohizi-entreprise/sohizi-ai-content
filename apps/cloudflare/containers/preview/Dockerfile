# Draws HyperFrames compositions for the agents' previewTimeline tool.
# Layers stay small: a push that outlasts the registry login starts over, and
# a new container has to fetch them before it can answer.
FROM node:22-bookworm-slim AS vendor

WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund --ignore-scripts

FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
  ca-certificates \
  fonts-liberation \
  fonts-noto-cjk \
  fonts-noto-color-emoji \
  && rm -rf /var/lib/apt/lists/*

# Chromium's libraries. Mesa's drivers and their compiler are removed because
# Chromium draws with its own SwiftShader.
RUN apt-get update && apt-get install -y --no-install-recommends \
  libavcodec59 \
  libavformat59 \
  libgbm1 \
  libgtk-3-0 \
  && rm -rf /var/lib/apt/lists/* /usr/share/icons /usr/lib/*-linux-gnu/dri \
  /usr/lib/*-linux-gnu/libLLVM-15.so.1 /usr/lib/*-linux-gnu/libz3.so.4

# Debian's Chromium decodes H.264, which Chrome Headless Shell builds may not.
RUN apt-get update && apt-get install -y --no-install-recommends chromium \
  && rm -rf /var/lib/apt/lists/* /usr/share/icons /usr/lib/*-linux-gnu/dri \
  /usr/lib/*-linux-gnu/libLLVM-15.so.1 /usr/lib/*-linux-gnu/libz3.so.4 \
  /usr/lib/chromium/libVkLayer_khronos_validation.so

# Takes the frames of the videos; its libraries came with Chromium.
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/* /usr/share/icons /usr/lib/*-linux-gnu/dri \
  /usr/lib/*-linux-gnu/libLLVM-15.so.1 /usr/lib/*-linux-gnu/libz3.so.4

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

# The browser scripts are read as files, so their packages are not installed.
COPY --from=vendor /app/node_modules/gsap/dist/gsap.min.js node_modules/gsap/dist/
COPY --from=vendor /app/node_modules/three/build/three.min.js node_modules/three/build/
COPY --from=vendor /app/node_modules/@hyperframes/core/dist/hyperframe.runtime.iife.js node_modules/@hyperframes/core/dist/
COPY --from=vendor /app/node_modules/hyperframes/dist/commands/*-audit.browser.js node_modules/hyperframes/dist/commands/
COPY *.mjs *.browser.js ./

ENV NODE_ENV=production
ENV PORT=8080
ENV CHROMIUM_PATH=/usr/bin/chromium
EXPOSE 8080

CMD ["node", "server.mjs"]
