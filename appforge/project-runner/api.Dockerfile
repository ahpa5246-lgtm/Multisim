FROM node:24-bookworm-slim
WORKDIR /opt/runner
COPY api-runner.mjs /opt/runner/api-runner.mjs
USER 65532:65532
ENV HOME=/tmp
ENTRYPOINT ["node","/opt/runner/api-runner.mjs"]
