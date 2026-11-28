FROM node:24-bookworm-slim
WORKDIR /opt/toolchain
RUN npm install --ignore-scripts --no-audit --no-fund vite@7.3.8 react@19.2.0 react-dom@19.2.0 typescript@5.9.3
COPY web-build.mjs /opt/toolchain/web-build.mjs
USER 65532:65532
ENV HOME=/tmp
ENTRYPOINT ["node","/opt/toolchain/web-build.mjs"]
